'use server';

import crypto from 'node:crypto';
import { revalidatePath } from 'next/cache';
import { validateProductImageMeta } from '@/lib/catalog/validation';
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
import { isServiceRoleConfigured, isSupabaseConfigured } from '@/lib/supabase/config';
import { createAdminSupabaseClient } from '@/lib/supabase/admin';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import {
  PART_REQUEST_STATUS_LABELS,
  submitContactMessageSchema,
  submitPartRequestSchema,
  updateContactMessageSchema,
  updatePartRequestSchema,
} from './validation';

export interface SupportActionState {
  status: 'idle' | 'error' | 'success';
  message?: string;
  fieldErrors?: Record<string, string>;
}

/**
 * Public contact inquiry submission. Always enforces status='new' and admin_notes=''
 * on the server so guests or authenticated users cannot forge internal fields.
 */
export async function submitContactMessageAction(
  _prevState: SupportActionState,
  formData: FormData
): Promise<SupportActionState> {
  if (!isSupabaseConfigured()) {
    return { status: 'error', message: 'Supabase is not configured.' };
  }

  const limit = await enforceRateLimit(RATE_LIMIT_RULES.contactSubmit);
  if (!limit.allowed) {
    return { status: 'error', message: formatRateLimitError(limit.retryAfterSeconds) };
  }
  const bot = await verifyBotToken(String(formData.get('cf-turnstile-response') ?? ''));
  if (!bot.ok) {
    return { status: 'error', message: 'Bot verification failed. Please refresh and try again.' };
  }

  const parsed = submitContactMessageSchema.safeParse({
    name: formData.get('name'),
    email: formData.get('email'),
    phone: String(formData.get('phone') ?? ''),
    subject: formData.get('subject'),
    message: formData.get('message'),
  });

  if (!parsed.success) {
    return {
      status: 'error',
      message: 'Please correct the highlighted fields.',
      fieldErrors: fieldErrorsFromZod(parsed.error.issues),
    };
  }

  const supabase = await createServerSupabaseClient();
  // Omit .select(), status, and admin_notes so public/guest inserts work cleanly
  // under migration 0008 column-level INSERT grants (PostgreSQL defaults apply: 'new', '').
  const { error } = await supabase.from('contact_messages').insert({
    name: parsed.data.name,
    email: parsed.data.email,
    phone: parsed.data.phone || null,
    subject: parsed.data.subject,
    message: parsed.data.message,
  });

  if (error) {
    return { status: 'error', message: error.message || 'Could not send message. Please try again.' };
  }

  revalidatePath('/admin');
  revalidatePath('/admin/messages');
  return {
    status: 'success',
    message: 'Your message has been received. Our Dhaka support team will review it shortly.',
  };
}

/**
 * Guest or authenticated spare-part sourcing request.
 * Always derives user_id from verified server session and forces status='submitted' / admin_notes=''.
 */
export async function submitPartRequestAction(
  _prevState: SupportActionState,
  formData: FormData
): Promise<SupportActionState> {
  if (!isSupabaseConfigured()) {
    return { status: 'error', message: 'Supabase is not configured.' };
  }

  const limit = await enforceRateLimit(RATE_LIMIT_RULES.partRequestSubmit);
  if (!limit.allowed) {
    return { status: 'error', message: formatRateLimitError(limit.retryAfterSeconds) };
  }
  const bot = await verifyBotToken(String(formData.get('cf-turnstile-response') ?? ''));
  if (!bot.ok) {
    return { status: 'error', message: 'Bot verification failed. Please refresh and try again.' };
  }

  const rawBudget = String(formData.get('maxBudgetBdt') ?? '').trim();
  const parsed = submitPartRequestSchema.safeParse({
    partName: formData.get('partName'),
    categoryName: formData.get('categoryName'),
    brandModel: formData.get('brandModel'),
    specification: String(formData.get('specification') ?? ''),
    quantity: Number(formData.get('quantity') ?? 1),
    maxBudgetBdt: rawBudget === '' ? null : Number(rawBudget),
    notes: String(formData.get('notes') ?? ''),
    contactName: formData.get('contactName'),
    contactPhone: formData.get('contactPhone'),
    contactEmail: String(formData.get('contactEmail') ?? ''),
  });

  if (!parsed.success) {
    return {
      status: 'error',
      message: 'Please correct the highlighted fields.',
      fieldErrors: fieldErrorsFromZod(parsed.error.issues),
    };
  }

  const auth = await getServerAuthContext();
  const d = parsed.data;
  const supabase = await createServerSupabaseClient();

  let referenceImagePath: string | null = null;
  const refFile = formData.get('referenceImage');
  if (auth.userId && refFile instanceof File && refFile.size > 0) {
    const meta = validateProductImageMeta({
      name: refFile.name,
      type: refFile.type,
      size: refFile.size,
    });
    if (!meta.valid) {
      return {
        status: 'error',
        message: meta.error ?? 'Reference photo must be a JPEG, PNG, or WebP under 5 MB.',
      };
    }
    const ext = refFile.type === 'image/png' ? 'png' : refFile.type === 'image/webp' ? 'webp' : 'jpg';
    const path = `${auth.userId}/part-requests/${crypto.randomUUID()}.${ext}`;
    const buffer = Buffer.from(await refFile.arrayBuffer());
    const { error: uploadErr } = await supabase.storage
      .from('buyback-photos')
      .upload(path, buffer, { contentType: refFile.type, upsert: false });
    if (uploadErr) {
      return {
        status: 'error',
        message: `Could not upload reference photo: ${uploadErr.message}`,
      };
    }
    referenceImagePath = path;
  }

  const basePayload: Record<string, unknown> = {
    user_id: auth.userId ?? null,
    part_name: d.partName,
    category_name: d.categoryName,
    brand_model: d.brandModel,
    specification: d.specification || '',
    quantity: d.quantity,
    max_budget_bdt: d.maxBudgetBdt,
    notes: d.notes || '',
    contact_name: d.contactName,
    contact_phone: d.contactPhone,
    contact_email: d.contactEmail || null,
  };

  // Omit .select(), status, and admin_notes so guest/customer inserts work cleanly
  // under migration 0008 column-level INSERT grants (PostgreSQL defaults apply: 'submitted', '').
  const insertPayload = referenceImagePath
    ? { ...basePayload, reference_image_path: referenceImagePath }
    : basePayload;
  let { error } = await supabase.from('part_requests').insert(insertPayload);

  // Graceful fallback if migration 0016 (reference_image_path) has not been applied yet
  if (
    error &&
    referenceImagePath &&
    (error.code === '42703' || /reference_image_path/i.test(error.message ?? ''))
  ) {
    await supabase.storage.from('buyback-photos').remove([referenceImagePath]);
    const retry = await supabase.from('part_requests').insert(basePayload);
    error = retry.error;
  }

  if (error) {
    if (referenceImagePath) {
      await supabase.storage.from('buyback-photos').remove([referenceImagePath]);
    }
    return {
      status: 'error',
      message: error.message || 'Could not submit part request. Please try again.',
    };
  }

  revalidatePath('/dashboard');
  revalidatePath('/admin');
  revalidatePath('/admin/part-requests');
  return {
    status: 'success',
    message: auth.userId
      ? 'Part sourcing request submitted! Track its status anytime in your Customer Dashboard.'
      : 'Part sourcing request submitted! Our Dhaka recovery team will review and reach out by phone or email.',
  };
}

export async function updateContactMessageAction(
  _prevState: SupportActionState,
  formData: FormData
): Promise<SupportActionState> {
  const staff = await getVerifiedStaffContext();
  if (!staff) {
    return { status: 'error', message: 'Unauthorized: staff privileges required.' };
  }

  const parsed = updateContactMessageSchema.safeParse({
    messageId: formData.get('messageId'),
    status: formData.get('status'),
    adminNotes: String(formData.get('adminNotes') ?? ''),
  });

  if (!parsed.success) {
    return { status: 'error', message: 'Invalid contact message update.' };
  }

  if (!isServiceRoleConfigured()) {
    return {
      status: 'error',
      message: 'Server service-role configuration is required for staff review actions.',
    };
  }

  // Staff verified above; service_role updates internal admin_notes revoked from
  // anon/authenticated in migration 0008 (matching migration 0005 partner workflow).
  const adminDb = createAdminSupabaseClient();
  const { data: existing } = await adminDb
    .from('contact_messages')
    .select('id, status')
    .eq('id', parsed.data.messageId)
    .maybeSingle();

  if (!existing) {
    return { status: 'error', message: 'Contact message not found.' };
  }

  const { error } = await adminDb
    .from('contact_messages')
    .update({
      status: parsed.data.status,
      admin_notes: parsed.data.adminNotes ?? '',
    })
    .eq('id', existing.id);

  if (error) return { status: 'error', message: error.message };

  await writeAuditLog({
    actorId: staff.userId,
    action: 'contact_message_updated',
    entityType: 'contact_message',
    entityId: existing.id,
    oldValues: { status: existing.status },
    newValues: {
      status: parsed.data.status,
      has_admin_notes: Boolean(parsed.data.adminNotes?.trim()),
    },
  });

  revalidatePath('/admin');
  revalidatePath('/admin/messages');
  return { status: 'success', message: `Message marked as "${parsed.data.status}".` };
}

export async function updatePartRequestAction(
  _prevState: SupportActionState,
  formData: FormData
): Promise<SupportActionState> {
  const staff = await getVerifiedStaffContext();
  if (!staff) {
    return { status: 'error', message: 'Unauthorized: staff privileges required.' };
  }

  const parsed = updatePartRequestSchema.safeParse({
    requestId: formData.get('requestId'),
    status: formData.get('status'),
    adminNotes: String(formData.get('adminNotes') ?? ''),
  });

  if (!parsed.success) {
    return { status: 'error', message: 'Invalid part request update.' };
  }

  if (!isServiceRoleConfigured()) {
    return {
      status: 'error',
      message: 'Server service-role configuration is required for staff review actions.',
    };
  }

  // Staff verified above; service_role updates internal admin_notes revoked from
  // anon/authenticated in migration 0008 (matching migration 0005 partner workflow).
  const adminDb = createAdminSupabaseClient();
  const { data: existing } = await adminDb
    .from('part_requests')
    .select('id, user_id, part_name, status')
    .eq('id', parsed.data.requestId)
    .maybeSingle();

  if (!existing) {
    return { status: 'error', message: 'Part request not found.' };
  }

  const { error } = await adminDb
    .from('part_requests')
    .update({
      status: parsed.data.status,
      admin_notes: parsed.data.adminNotes ?? '',
    })
    .eq('id', existing.id);

  if (error) return { status: 'error', message: error.message };

  await writeAuditLog({
    actorId: staff.userId,
    action: 'part_request_updated',
    entityType: 'part_request',
    entityId: existing.id,
    oldValues: { status: existing.status },
    newValues: {
      status: parsed.data.status,
      has_admin_notes: Boolean(parsed.data.adminNotes?.trim()),
    },
  });

  if (existing.user_id && existing.status !== parsed.data.status) {
    await writeUserNotification({
      userId: existing.user_id,
      title: `Part request update: ${PART_REQUEST_STATUS_LABELS[parsed.data.status]}`,
      body: `Your sourcing request for "${existing.part_name}" is now ${PART_REQUEST_STATUS_LABELS[parsed.data.status].toLowerCase()}.`,
      eventType: 'part_request_updated',
      entityType: 'part_request',
      entityId: existing.id,
    });
  }

  revalidatePath('/admin');
  revalidatePath('/admin/part-requests');
  revalidatePath('/dashboard');
  return {
    status: 'success',
    message: `Part request updated to "${PART_REQUEST_STATUS_LABELS[parsed.data.status]}".`,
  };
}
