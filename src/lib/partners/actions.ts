'use server';

import crypto from 'node:crypto';
import { revalidatePath } from 'next/cache';
import { isSupabaseConfigured, isServiceRoleConfigured } from '@/lib/supabase/config';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { createAdminSupabaseClient } from '@/lib/supabase/admin';
import { getServerAuthContext } from '@/lib/auth/session';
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

function fieldErrorsFromZod(issues: { path: (string | number)[]; message: string }[]) {
  const out: Record<string, string> = {};
  for (const issue of issues) {
    const k = String(issue.path[0] ?? 'form');
    if (!out[k]) out[k] = issue.message;
  }
  return out;
}

export async function submitPartnerApplicationAction(
  _prevState: PartnerActionState,
  formData: FormData
): Promise<PartnerActionState> {
  if (!isSupabaseConfigured()) {
    return { status: 'error', message: 'Supabase is not configured.' };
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
  const auth = await getServerAuthContext();
  if (!auth.userId || !auth.isStaff) {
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

  // Record audit history + notify applicant if linked to an account
  await admin.from('audit_logs').insert({
    actor_id: auth.userId,
    action: `partner_application_${parsed.data.status}`,
    entity_type: 'partner_application',
    entity_id: existing.id,
    old_values: { status: existing.status, admin_notes: existing.admin_notes },
    new_values: { status: parsed.data.status, admin_notes: parsed.data.adminNotes ?? '' },
  });

  if (existing.user_id && existing.status !== parsed.data.status) {
    await admin.from('notifications').insert({
      user_id: existing.user_id,
      title: `Partnership application: ${parsed.data.status.replace(/_/g, ' ')}`,
      body: `Your application for "${existing.business_name}" was updated to ${parsed.data.status.replace(/_/g, ' ')}.`,
      event_type: 'partner_application_updated',
      entity_type: 'partner_application',
      entity_id: existing.id,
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
