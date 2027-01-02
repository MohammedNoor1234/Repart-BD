'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import {
  createAdminRealmSupabaseClient,
  createCustomerSupabaseClient,
  createServerSupabaseClient,
} from '@/lib/supabase/server';
import {
  RATE_LIMIT_RULES,
  enforceRateLimit,
  formatRateLimitError,
  verifyBotToken,
} from '@/lib/server/rate-limit';
import { fieldErrorsFromZod } from '@/lib/server/validation';
import {
  addressSchema,
  adminSignInSchema,
  changePasswordSchema,
  forgotPasswordSchema,
  profileUpdateSchema,
  resetPasswordSchema,
  signInSchema,
  signUpSchema,
} from '@/lib/domain/auth-validation';
import { sanitizeNextPath } from './redirects';

export interface AuthActionState {
  status: 'idle' | 'error' | 'success';
  message?: string;
  fieldErrors?: Record<string, string>;
}

export async function signInAction(
  _prevState: AuthActionState,
  formData: FormData
): Promise<AuthActionState> {
  if (!isSupabaseConfigured()) {
    return {
      status: 'error',
      message: 'Supabase environment variables (.env.local) are not configured yet.',
    };
  }

  const parsed = signInSchema.safeParse({
    email: formData.get('email'),
    password: formData.get('password'),
  });

  if (!parsed.success) {
    return {
      status: 'error',
      message: 'Please correct the highlighted fields.',
      fieldErrors: fieldErrorsFromZod(parsed.error.issues),
    };
  }

  const limit = await enforceRateLimit(RATE_LIMIT_RULES.authLogin, parsed.data.email);
  if (!limit.allowed) {
    return { status: 'error', message: formatRateLimitError(limit.retryAfterSeconds) };
  }

  const nextPath = sanitizeNextPath(String(formData.get('next') ?? '/dashboard'));
  const supabase = await createCustomerSupabaseClient();
  const { error } = await supabase.auth.signInWithPassword({
    email: parsed.data.email,
    password: parsed.data.password,
  });

  if (error) {
    return {
      status: 'error',
      message: error.message || 'Invalid email or password.',
    };
  }

  // Keep customer and admin realms completely decoupled: never redirect storefront
  // logins into /admin/dashboard, and never overwrite the sb-repart-admin-auth cookie.
  revalidatePath('/', 'layout');
  redirect(nextPath);
}

/**
 * Staff/Admin sign-in portal action for /admin/login.
 * Supports verified staff email OR a server-side username alias mapped strictly via
 * protected env vars (ADMIN_BOOTSTRAP_USERNAME -> ADMIN_BOOTSTRAP_EMAIL).
 * Never hardcodes credentials and always verifies passwords + RBAC through Supabase Auth.
 */
export async function adminSignInAction(
  _prevState: AuthActionState,
  formData: FormData
): Promise<AuthActionState> {
  if (!isSupabaseConfigured()) {
    return {
      status: 'error',
      message: 'Supabase environment variables (.env.local) are not configured yet.',
    };
  }

  const parsed = adminSignInSchema.safeParse({
    identifier: formData.get('identifier') ?? formData.get('email') ?? '',
    password: formData.get('password'),
  });

  if (!parsed.success) {
    return {
      status: 'error',
      message: 'Please correct the highlighted fields.',
      fieldErrors: fieldErrorsFromZod(parsed.error.issues),
    };
  }

  const rawIdentifier = parsed.data.identifier.trim();
  const limit = await enforceRateLimit(RATE_LIMIT_RULES.authLogin, rawIdentifier.toLowerCase());
  if (!limit.allowed) {
    return { status: 'error', message: formatRateLimitError(limit.retryAfterSeconds) };
  }

  let resolvedEmail = rawIdentifier;
  if (!rawIdentifier.includes('@')) {
    const configuredUsername = (process.env.ADMIN_BOOTSTRAP_USERNAME ?? '').trim().toLowerCase();
    const configuredEmail = (process.env.ADMIN_BOOTSTRAP_EMAIL ?? '').trim();
    if (!configuredUsername || !configuredEmail || rawIdentifier.toLowerCase() !== configuredUsername) {
      return {
        status: 'error',
        message: 'Invalid username or password.',
      };
    }
    resolvedEmail = configuredEmail;
  }

  const nextCandidate = sanitizeNextPath(
    String(formData.get('next') ?? '/admin/dashboard'),
    '/admin/dashboard'
  );
  const nextPath =
    nextCandidate === '/admin/dashboard' ||
    (nextCandidate.startsWith('/admin/') && nextCandidate !== '/admin/login')
      ? nextCandidate
      : '/admin/dashboard';

  const supabase = await createAdminRealmSupabaseClient();
  const { data, error } = await supabase.auth.signInWithPassword({
    email: resolvedEmail,
    password: parsed.data.password,
  });

  if (error || !data.user) {
    return {
      status: 'error',
      message: error?.message || 'Invalid username or password.',
    };
  }

  const { data: roleRows } = await supabase
    .from('user_roles')
    .select('role')
    .eq('user_id', data.user.id);

  const roles = (roleRows ?? []).map((r) => String(r.role));
  const allowed = roles.includes('admin') || roles.includes('technician');

  if (!allowed) {
    await supabase.auth.signOut();
    return {
      status: 'error',
      message: 'This account does not have administrator or technician access.',
    };
  }

  revalidatePath('/admin', 'layout');
  const target =
    data.user.user_metadata?.must_change_password === true
      ? '/admin/settings?passwordChangeRequired=1'
      : nextPath;
  redirect(target);
}

export async function signUpAction(
  _prevState: AuthActionState,
  formData: FormData
): Promise<AuthActionState> {
  if (!isSupabaseConfigured()) {
    return {
      status: 'error',
      message: 'Supabase environment variables (.env.local) are not configured yet.',
    };
  }

  const parsed = signUpSchema.safeParse({
    fullName: formData.get('fullName'),
    email: formData.get('email'),
    phone: formData.get('phone') ?? '',
    whatsappNumber: formData.get('whatsappNumber') ?? '',
    password: formData.get('password'),
    confirmPassword: formData.get('confirmPassword'),
  });

  if (!parsed.success) {
    return {
      status: 'error',
      message: 'Please review the registration details.',
      fieldErrors: fieldErrorsFromZod(parsed.error.issues),
    };
  }

  const limit = await enforceRateLimit(RATE_LIMIT_RULES.authSignup);
  if (!limit.allowed) {
    return { status: 'error', message: formatRateLimitError(limit.retryAfterSeconds) };
  }
  const bot = await verifyBotToken(String(formData.get('cf-turnstile-response') ?? ''));
  if (!bot.ok) {
    return { status: 'error', message: 'Bot verification failed. Please refresh and try again.' };
  }

  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000').replace(/\/$/, '');
  const supabase = await createCustomerSupabaseClient();

  // Never pass a role from the client — DB trigger handle_new_user() strictly assigns 'customer'.
  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      emailRedirectTo: `${siteUrl}/auth/callback?next=/dashboard`,
      data: {
        full_name: parsed.data.fullName,
        ...(parsed.data.phone ? { phone: parsed.data.phone } : {}),
        ...(parsed.data.whatsappNumber ? { whatsapp_number: parsed.data.whatsappNumber } : {}),
      },
    },
  });

  if (error) {
    return {
      status: 'error',
      message: error.message || 'Could not create account.',
    };
  }

  // Persist phone & optional whatsapp_number when session exists immediately;
  // gracefully handle pre-0016 DB schemas without whatsapp_number column.
  if (data.user && data.session) {
    const profilePatch: Record<string, string> = {
      full_name: parsed.data.fullName,
    };
    if (parsed.data.phone) profilePatch.phone = parsed.data.phone;
    if (parsed.data.whatsappNumber) profilePatch.whatsapp_number = parsed.data.whatsappNumber;

    const { error: updateErr } = await supabase
      .from('profiles')
      .update(profilePatch)
      .eq('id', data.user.id);

    if (updateErr && parsed.data.whatsappNumber) {
      delete profilePatch.whatsapp_number;
      await supabase.from('profiles').update(profilePatch).eq('id', data.user.id);
    }
  }

  if (data.session) {
    revalidatePath('/', 'layout');
    redirect('/dashboard');
  }

  return {
    status: 'success',
    message:
      'Account created. Please check your email inbox to confirm your address before signing in.',
  };
}

export async function signOutAction(): Promise<void> {
  if (isSupabaseConfigured()) {
    const supabase = await createCustomerSupabaseClient();
    await supabase.auth.signOut();
  }
  revalidatePath('/', 'layout');
  redirect('/');
}

/**
 * Dedicated Admin Portal logout action — clears ONLY `sb-repart-admin-auth` and returns
 * administrators to `/admin/login` without affecting any active customer storefront session.
 */
export async function adminSignOutAction(): Promise<void> {
  if (isSupabaseConfigured()) {
    const supabase = await createAdminRealmSupabaseClient();
    await supabase.auth.signOut();
  }
  revalidatePath('/admin', 'layout');
  redirect('/admin/login');
}

export async function resendConfirmationAction(
  _prevState: AuthActionState,
  formData: FormData
): Promise<AuthActionState> {
  if (!isSupabaseConfigured()) {
    return { status: 'error', message: 'Supabase is not configured.' };
  }

  const email = String(formData.get('email') ?? '').trim().toLowerCase();
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { status: 'error', message: 'Enter the email address you registered with.' };
  }

  const limit = await enforceRateLimit(RATE_LIMIT_RULES.authResendConfirmation, email);
  if (!limit.allowed) {
    return { status: 'error', message: formatRateLimitError(limit.retryAfterSeconds) };
  }

  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000').replace(/\/$/, '');
  const supabase = await createServerSupabaseClient();
  const { error } = await supabase.auth.resend({
    type: 'signup',
    email,
    options: {
      emailRedirectTo: `${siteUrl}/auth/callback?next=/dashboard`,
    },
  });

  if (error) {
    return { status: 'error', message: error.message || 'Could not resend verification email.' };
  }

  return {
    status: 'success',
    message:
      'If that address is registered and awaiting verification, a new confirmation link has been sent. Open it in the same browser you used to sign up.',
  };
}

export async function updateProfileAction(
  _prevState: AuthActionState,
  formData: FormData
): Promise<AuthActionState> {
  if (!isSupabaseConfigured()) {
    return { status: 'error', message: 'Supabase is not configured.' };
  }

  const parsed = profileUpdateSchema.safeParse({
    fullName: formData.get('fullName'),
    phone: formData.get('phone') ?? '',
    preferredLocale: formData.get('preferredLocale') ?? 'en',
  });

  if (!parsed.success) {
    return {
      status: 'error',
      message: 'Please fix the validation errors.',
      fieldErrors: fieldErrorsFromZod(parsed.error.issues),
    };
  }

  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { status: 'error', message: 'You must be signed in to update your profile.' };
  }

  const { error } = await supabase
    .from('profiles')
    .update({
      full_name: parsed.data.fullName,
      phone: parsed.data.phone || null,
      preferred_locale: parsed.data.preferredLocale,
    })
    .eq('id', user.id);

  if (error) {
    return { status: 'error', message: error.message };
  }

  revalidatePath('/dashboard');
  return { status: 'success', message: 'Profile updated successfully.' };
}

export async function createAddressAction(
  _prevState: AuthActionState,
  formData: FormData
): Promise<AuthActionState> {
  if (!isSupabaseConfigured()) {
    return { status: 'error', message: 'Supabase is not configured.' };
  }

  const parsed = addressSchema.safeParse({
    label: formData.get('label'),
    recipientName: formData.get('recipientName'),
    phone: formData.get('phone'),
    division: formData.get('division'),
    district: formData.get('district'),
    area: formData.get('area'),
    streetAddress: formData.get('streetAddress'),
    postalCode: formData.get('postalCode') ?? '',
    isDefault: formData.get('isDefault') === 'on',
  });

  if (!parsed.success) {
    return {
      status: 'error',
      message: 'Please review the address fields.',
      fieldErrors: fieldErrorsFromZod(parsed.error.issues),
    };
  }

  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { status: 'error', message: 'Authentication required.' };
  }

  if (parsed.data.isDefault) {
    await supabase
      .from('addresses')
      .update({ is_default: false })
      .eq('user_id', user.id)
      .eq('is_default', true);
  }

  const { error } = await supabase.from('addresses').insert({
    user_id: user.id,
    label: parsed.data.label,
    recipient_name: parsed.data.recipientName,
    phone: parsed.data.phone,
    division: parsed.data.division,
    district: parsed.data.district,
    area: parsed.data.area,
    street_address: parsed.data.streetAddress,
    postal_code: parsed.data.postalCode || null,
    is_default: Boolean(parsed.data.isDefault),
  });

  if (error) {
    return { status: 'error', message: error.message };
  }

  revalidatePath('/dashboard');
  return { status: 'success', message: 'Address saved.' };
}

export async function deleteAddressAction(addressId: string): Promise<AuthActionState> {
  if (!isSupabaseConfigured()) {
    return { status: 'error', message: 'Supabase is not configured.' };
  }
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return { status: 'error', message: 'Authentication required.' };
  }

  const { error } = await supabase
    .from('addresses')
    .delete()
    .eq('id', addressId)
    .eq('user_id', user.id);

  if (error) {
    return { status: 'error', message: error.message };
  }

  revalidatePath('/dashboard');
  return { status: 'success', message: 'Address removed.' };
}

export async function setDefaultAddressAction(addressId: string): Promise<AuthActionState> {
  if (!isSupabaseConfigured()) {
    return { status: 'error', message: 'Supabase is not configured.' };
  }
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return { status: 'error', message: 'Authentication required.' };
  }

  await supabase
    .from('addresses')
    .update({ is_default: false })
    .eq('user_id', user.id)
    .eq('is_default', true);

  const { error } = await supabase
    .from('addresses')
    .update({ is_default: true })
    .eq('id', addressId)
    .eq('user_id', user.id);

  if (error) {
    return { status: 'error', message: error.message };
  }

  revalidatePath('/dashboard');
  return { status: 'success', message: 'Default address updated.' };
}

/**
 * Initiates Supabase password recovery via email.
 * Always returns a generic success message to prevent email enumeration.
 */
export async function requestPasswordResetAction(
  _prevState: AuthActionState,
  formData: FormData
): Promise<AuthActionState> {
  if (!isSupabaseConfigured()) {
    return { status: 'error', message: 'Supabase is not configured.' };
  }

  const parsed = forgotPasswordSchema.safeParse({
    email: formData.get('email'),
  });
  if (!parsed.success) {
    return {
      status: 'error',
      message: 'Please enter a valid email address.',
      fieldErrors: fieldErrorsFromZod(parsed.error.issues),
    };
  }

  const limit = await enforceRateLimit(
    RATE_LIMIT_RULES.authResendConfirmation,
    parsed.data.email.toLowerCase()
  );
  if (!limit.allowed) {
    return { status: 'error', message: formatRateLimitError(limit.retryAfterSeconds) };
  }

  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000').replace(/\/$/, '');
  const supabase = await createServerSupabaseClient();
  const { error } = await supabase.auth.resetPasswordForEmail(parsed.data.email, {
    redirectTo: `${siteUrl}/auth/callback?next=/auth/reset-password`,
  });

  if (error && /rate limit/i.test(error.message)) {
    return {
      status: 'error',
      message: 'Too many recovery emails requested. Please wait a few minutes and try again.',
    };
  }

  return {
    status: 'success',
    message:
      'If an account exists for that email address, we have sent a password recovery link. Open it in the same browser you requested it from.',
  };
}

/**
 * Completes password reset using ONLY the verified Supabase recovery session cookie.
 * Never accepts a user ID or email from the client.
 */
export async function resetPasswordAction(
  _prevState: AuthActionState,
  formData: FormData
): Promise<AuthActionState> {
  if (!isSupabaseConfigured()) {
    return { status: 'error', message: 'Supabase is not configured.' };
  }

  const parsed = resetPasswordSchema.safeParse({
    password: formData.get('password'),
    confirmPassword: formData.get('confirmPassword'),
  });
  if (!parsed.success) {
    return {
      status: 'error',
      message: 'Please review your new password.',
      fieldErrors: fieldErrorsFromZod(parsed.error.issues),
    };
  }

  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return {
      status: 'error',
      message:
        'Your recovery session has expired or is invalid. Please request a new password reset link.',
    };
  }

  const { error } = await supabase.auth.updateUser({
    password: parsed.data.password,
    data: { must_change_password: false },
  });

  if (error) {
    return {
      status: 'error',
      message: error.message || 'Could not update your password. Please try again.',
    };
  }

  revalidatePath('/', 'layout');
  return {
    status: 'success',
    message: 'Your password has been updated successfully. You can now continue to your dashboard.',
  };
}

/**
 * Updates password from Account Settings after verifying the user's current password.
 * Never logs or persists password values in application tables.
 */
export async function changePasswordAction(
  _prevState: AuthActionState,
  formData: FormData
): Promise<AuthActionState> {
  if (!isSupabaseConfigured()) {
    return { status: 'error', message: 'Supabase is not configured.' };
  }

  const parsed = changePasswordSchema.safeParse({
    currentPassword: formData.get('currentPassword'),
    newPassword: formData.get('newPassword'),
    confirmNewPassword: formData.get('confirmNewPassword'),
  });
  if (!parsed.success) {
    return {
      status: 'error',
      message: 'Please correct the password fields.',
      fieldErrors: fieldErrorsFromZod(parsed.error.issues),
    };
  }

  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user || !user.email) {
    return { status: 'error', message: 'You must be signed in to change your password.' };
  }

  const limit = await enforceRateLimit(RATE_LIMIT_RULES.authLogin, user.email.toLowerCase());
  if (!limit.allowed) {
    return { status: 'error', message: formatRateLimitError(limit.retryAfterSeconds) };
  }

  // Verify the caller knows their current password before allowing rotation.
  const { error: verifyErr } = await supabase.auth.signInWithPassword({
    email: user.email,
    password: parsed.data.currentPassword,
  });

  if (verifyErr) {
    return {
      status: 'error',
      message: 'Current password is incorrect.',
      fieldErrors: { currentPassword: 'Incorrect current password.' },
    };
  }

  const { error: updateErr } = await supabase.auth.updateUser({
    password: parsed.data.newPassword,
    data: { must_change_password: false },
  });

  if (updateErr) {
    return {
      status: 'error',
      message: updateErr.message || 'Could not update your password.',
    };
  }

  return {
    status: 'success',
    message: 'Password updated successfully.',
  };
}
