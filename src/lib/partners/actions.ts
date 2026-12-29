'use server';

import crypto from 'node:crypto';
import { revalidatePath } from 'next/cache';
import { isSupabaseConfigured, isServiceRoleConfigured } from '@/lib/supabase/config';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { createAdminSupabaseClient } from '@/lib/supabase/admin';
import { getServerAuthContext } from '@/lib/auth/session';
import { getVerifiedStaffContext } from '@/lib/auth/staff';
import { writeAuditLog } from '@/lib/server/audit';
import { writeUserNotification } from '@/lib/server/notifications';
import {
  RATE_LIMIT_RULES,
  enforceRateLimit,
  formatRateLimitError,
  verifyBotToken,
} from '@/lib/server/rate-limit';
import { fieldErrorsFromZod } from '@/lib/server/validation';
import {
  submitPartnerApplicationSchema,
  updatePartnerApplicationSchema,
} from './validation';

export interface PartnerActionState {
  status: 'idle' | 'error' | 'success';
  message?: string;
  applicationId?: string;
  fieldErrors?: Record<string, string>;
}

export async function submitPartnerApplicationAction(
  _prevState: PartnerActionState,
  formData: FormData
): Promise<PartnerActionState> {
  if (!isSupabaseConfigured()) {
    return { status: 'error', message: 'Supabase is not configured.' };
  }

  const limit = await enforceRateLimit(RATE_LIMIT_RULES.partnerApply);
  if (!limit.allowed) {
    return { status: 'error', message: formatRateLimitError(limit.retryAfterSeconds) };
  }
  const bot = await verifyBotToken(String(formData.get('cf-turnstile-response') ?? ''));
  if (!bot.ok) {
    return { status: 'error', message: 'Bot verification failed. Please refresh and try again.' };
  }

  const rawCategories = formData
    .getAll('repairCategories')
    .map((v) => String(v).trim())
    .filter(Boolean);

  const parsed = submitPartnerApplicationSchema.safeParse({
    businessName: formData.get('businessName'),
    contactPerson: formData.get('contactPerson'),
    phone: formData.get('phone'),
    email: String(formData.get('email') ?? ''),
    location: formData.get('location'),
    businessType: String(formData.get('businessType') ?? ''),
    repairCategories: rawCategories,
    estimatedMonthlyDemand: String(formData.get('estimatedMonthlyDemand') ?? ''),
    additionalInfo: String(formData.get('additionalInfo') ?? ''),
    contactConsent: formData.get('contactConsent') === 'on',
  });

  if (!parsed.success) {
    return {
      status: 'error',
      message: 'Please correct the highlighted fields.',
      fieldErrors: fieldErrorsFromZod(parsed.error.issues),
    };
  }

  const auth = await getServerAuthContext();
  const data = parsed.data;
  const combinedAdditional = data.businessType
    ? `Business type: ${data.businessType}${data.additionalInfo ? ` | ${data.additionalInfo}` : ''}`.slice(0, 1400)
    : data.additionalInfo || '';

  const applicationId = crypto.randomUUID();
  const supabase = await createServerSupabaseClient();
  // Generate UUID server-side and omit .select() so guest inserts (user_id IS NULL)
  // pass strict least-privilege RLS without needing public SELECT permission.
  const { error } = await supabase.from('partner_applications').insert({
    id: applicationId,
    user_id: auth.userId ?? null, // Never trust client-supplied user_id
    business_name: data.businessName,
    contact_person: data.contactPerson,
    phone: data.phone,
    email: data.email || null,
    location: data.location,
    repair_categories: data.repairCategories,
    estimated_monthly_demand: data.estimatedMonthlyDemand || '',
    additional_info: combinedAdditional,
    contact_consent: true,
    status: 'pending', // Enforced server-side
  });

  if (error) {
    return {
      status: 'error',
      message: error.message ?? 'Could not submit application. Please try again.',
    };
  }

  revalidatePath('/admin');
  revalidatePath('/admin/partners');

  return {
    status: 'success',
    applicationId,
    message:
      'Your repair-shop partnership application has been submitted and is pending manual review by our team.',
  };
}

export async function updatePartnerApplicationAction(
  _prevState: PartnerActionState,
  formData: FormData
): Promise<PartnerActionState> {
  const auth = await getVerifiedStaffContext();
  if (!auth) {
    return { status: 'error', message: 'Unauthorized: staff privileges required.' };
  }

  const parsed = updatePartnerApplicationSchema.safeParse({
    applicationId: formData.get('applicationId'),
    status: formData.get('status'),
    adminNotes: String(formData.get('adminNotes') ?? ''),
  });
  if (!parsed.success) {
    return { status: 'error', message: 'Invalid status update input.' };
  }

  if (!isServiceRoleConfigured()) {
    return {
      status: 'error',
      message: 'Server service-role configuration is required for staff review actions.',
    };
  }

  // Staff verified above; service_role handles internal columns (admin_notes, reviewed_by)
  // that are revoked from anon/authenticated in migration 0005.
  const admin = createAdminSupabaseClient();
  const { data: existing } = await admin
    .from('partner_applications')
    .select('id, user_id, business_name, status, admin_notes')
    .eq('id', parsed.data.applicationId)
    .maybeSingle();

  if (!existing) {
    return { status: 'error', message: 'Partner application not found.' };
  }

  const { error } = await admin
    .from('partner_applications')
    .update({
      status: parsed.data.status,
      admin_notes: parsed.data.adminNotes ?? '',
      reviewed_by: auth.userId,
    })
    .eq('id', existing.id);

  if (error) {
    return { status: 'error', message: error.message };
  }

  // Record audit history + notify applicant if linked to an account (best-effort).
  // Omit private internal admin_notes text; store boolean flag only.
  await writeAuditLog({
    actorId: auth.userId,
    action: `partner_application_${parsed.data.status}`,
    entityType: 'partner_application',
    entityId: existing.id,
    oldValues: {
      status: existing.status,
      has_admin_notes: Boolean(existing.admin_notes?.trim()),
    },
    newValues: {
      status: parsed.data.status,
      has_admin_notes: Boolean(parsed.data.adminNotes?.trim()),
    },
  });

  if (existing.user_id && existing.status !== parsed.data.status) {
    await writeUserNotification({
      userId: existing.user_id,
      title: `Partnership application: ${parsed.data.status.replace(/_/g, ' ')}`,
      body: `Your application for "${existing.business_name}" was updated to ${parsed.data.status.replace(/_/g, ' ')}.`,
      eventType: 'partner_application_updated',
      entityType: 'partner_application',
      entityId: existing.id,
    });
  }

  revalidatePath('/admin/partners');
  revalidatePath(`/admin/partners/${existing.id}`);
  revalidatePath('/admin');

  return {
    status: 'success',
    message: `Application updated to "${parsed.data.status.replace(/_/g, ' ')}" and recorded in audit logs.`,
  };
}
