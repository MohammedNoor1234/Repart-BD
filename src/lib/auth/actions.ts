'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import {
  RATE_LIMIT_RULES,
  enforceRateLimit,
  formatRateLimitError,
  verifyBotToken,
} from '@/lib/server/rate-limit';
import { fieldErrorsFromZod } from '@/lib/server/validation';
import {
  addressSchema,
  profileUpdateSchema,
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
  const supabase = await createServerSupabaseClient();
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

  revalidatePath('/', 'layout');
  redirect(nextPath);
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
  const supabase = await createServerSupabaseClient();

  // Never pass a role from the client — DB trigger handle_new_user() strictly assigns 'customer'.
  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      emailRedirectTo: `${siteUrl}/auth/callback?next=/dashboard`,
      data: {
        full_name: parsed.data.fullName,
      },
    },
  });

  if (error) {
    return {
      status: 'error',
      message: error.message || 'Could not create account.',
    };
  }

  // If phone was provided and session exists immediately, update profile phone via RLS.
  if (parsed.data.phone && data.user && data.session) {
    await supabase
      .from('profiles')
      .update({ phone: parsed.data.phone, full_name: parsed.data.fullName })
      .eq('id', data.user.id);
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
    const supabase = await createServerSupabaseClient();
    await supabase.auth.signOut();
  }
  revalidatePath('/', 'layout');
  redirect('/');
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
