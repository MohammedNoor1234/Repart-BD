'use server';

import crypto from 'node:crypto';
import { revalidatePath } from 'next/cache';
import { getServerAuthContext } from '@/lib/auth/session';
import { getVerifiedStaffContext } from '@/lib/auth/staff';
import { writeAuditLog } from '@/lib/server/audit';
import { writeUserNotification } from '@/lib/server/notifications';
import {
  enforceRateLimit,
  formatRateLimitError,
  RATE_LIMIT_RULES,
} from '@/lib/server/rate-limit';
import { fieldErrorsFromZod } from '@/lib/server/validation';
import { createAdminSupabaseClient } from '@/lib/supabase/admin';
import { isServiceRoleConfigured, isSupabaseConfigured } from '@/lib/supabase/config';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import {
  adminUpdateRepairSchema,
  canTransitionRepairStatus,
  CUSTOMER_CANCELLABLE_REPAIR_STATUSES,
  customerCancelRepairSchema,
  formatLegacyRepairIssue,
  isMissing0012RepairSchemaError,
  isMissingRepairTableError,
  REPAIR_PHOTO_MAX_COUNT,
  REPAIR_STATUS_LABELS,
  submitRepairBookingSchema,
  technicianUpdateRepairSchema,
  validateRepairPhotoMeta,
  type RepairStatus,
} from './validation';

export interface RepairBookingActionState {
  status: 'idle' | 'error' | 'success';
  message?: string;
  repairId?: string;
  referenceCode?: string;
  fieldErrors?: Record<string, string>;
}

const SUBMISSION_CACHE_TTL_MS = 5 * 60 * 1000;
const recentRepairTokens = new Map<
  string,
  { repairId: string; referenceCode: string; userId: string; expiresAt: number }
>();

function generateRepairReference(): string {
  const now = new Date();
  const yy = String(now.getUTCFullYear()).slice(-2);
  const mm = String(now.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(now.getUTCDate()).padStart(2, '0');
  const suffix = crypto.randomBytes(2).toString('hex').toUpperCase();
  return `RPR-${yy}${mm}${dd}-${suffix}`;
}

function fileExtensionForMime(mime: string): string {
  if (mime === 'image/png') return 'png';
  if (mime === 'image/webp') return 'webp';
  return 'jpg';
}

function revalidateRepairPaths(repairId?: string) {
  revalidatePath('/repairs');
  revalidatePath('/dashboard');
  revalidatePath('/admin/repairs');
  revalidatePath('/admin/buybacks/intelligence');
  if (repairId) {
    revalidatePath(`/repairs/${repairId}`);
    revalidatePath(`/admin/repairs/${repairId}`);
  }
}

async function appendRepairHistoryBestEffort(params: {
  repairJobId: string;
  fromStatus: string | null;
  toStatus: string;
  note: string;
  isCustomerVisible: boolean;
  changedBy: string;
}) {
  if (!isServiceRoleConfigured()) return;
  try {
    const admin = createAdminSupabaseClient();
    await admin.from('repair_status_history').insert({
      repair_job_id: params.repairJobId,
      from_status: params.fromStatus,
      to_status: params.toStatus,
      note: params.note.trim() || `Status updated to ${REPAIR_STATUS_LABELS[params.toStatus as RepairStatus] ?? params.toStatus}.`,
      is_customer_visible: params.isCustomerVisible,
      changed_by: params.changedBy,
    });
  } catch (err) {
    console.error('Repair history insert skipped (migration 0012 pending?):', err);
  }
}

export async function submitRepairBookingAction(
  _prevState: RepairBookingActionState,
  formData: FormData
): Promise<RepairBookingActionState> {
  if (!isSupabaseConfigured()) {
    return { status: 'error', message: 'Supabase is not configured.' };
  }

  const auth = await getServerAuthContext();
  if (!auth.userId) {
    return { status: 'error', message: 'Please sign in to submit a repair booking.' };
  }
  if (auth.profile?.accountStatus === 'suspended') {
    return { status: 'error', message: 'Your account is currently suspended.' };
  }

  const rl = await enforceRateLimit(RATE_LIMIT_RULES.repairBookingSubmit, auth.userId);
  if (!rl.allowed) {
    return { status: 'error', message: formatRateLimitError(rl.retryAfterSeconds) };
  }

  const parsed = submitRepairBookingSchema.safeParse({
    deviceCategory: formData.get('deviceCategory'),
    brandName: formData.get('brandName'),
    modelName: formData.get('modelName'),
    deviceDetails: String(formData.get('deviceDetails') ?? ''),
    issueDescription: formData.get('issueDescription'),
    contactName: formData.get('contactName'),
    contactPhone: formData.get('contactPhone'),
    contactWhatsapp: String(formData.get('contactWhatsapp') ?? ''),
    serviceMethod: formData.get('serviceMethod'),
    preferredDate: String(formData.get('preferredDate') ?? ''),
    customerNotes: String(formData.get('customerNotes') ?? ''),
    submissionToken: String(formData.get('submissionToken') ?? ''),
  });

  if (!parsed.success) {
    return {
      status: 'error',
      message: 'Please fix the highlighted booking fields.',
      fieldErrors: fieldErrorsFromZod(parsed.error.issues),
    };
  }

  const d = parsed.data;
  const now = Date.now();
  for (const [k, v] of recentRepairTokens) {
    if (v.expiresAt <= now) recentRepairTokens.delete(k);
  }
  if (d.submissionToken) {
    const existing = recentRepairTokens.get(d.submissionToken);
    if (existing && existing.userId === auth.userId) {
      return {
        status: 'success',
        repairId: existing.repairId,
        referenceCode: existing.referenceCode,
        message: `Repair booking ${existing.referenceCode} was already submitted.`,
      };
    }
  }

  // Validate optional photo uploads before creating the database record.
  const photoFiles = formData
    .getAll('photos')
    .filter((f): f is File => f instanceof File && f.size > 0);
  if (photoFiles.length > REPAIR_PHOTO_MAX_COUNT) {
    return {
      status: 'error',
      message: `Please upload at most ${REPAIR_PHOTO_MAX_COUNT} device photos.`,
    };
  }
  for (const file of photoFiles) {
    const check = validateRepairPhotoMeta({
      name: file.name,
      type: file.type,
      size: file.size,
    });
    if (!check.valid) {
      return { status: 'error', message: check.error ?? 'Invalid repair photo.' };
    }
  }

  const deviceSummary = [d.brandName, d.modelName, d.deviceDetails]
    .filter((part) => part && part.trim().length > 0)
    .join(' ')
    .slice(0, 160);
  const referenceCode = generateRepairReference();

  // Attempt migration 0012 submit_repair_booking RPC first via the user's session client.
  const supabase = await createServerSupabaseClient();
  let createdId: string | null = null;
  let usedEnhancedRpc = false;

  const { data: rpcId, error: rpcErr } = await supabase.rpc('submit_repair_booking', {
    p_reference_code: referenceCode,
    p_device_category: d.deviceCategory,
    p_brand_name: d.brandName,
    p_model_name: d.modelName,
    p_device_summary: deviceSummary,
    p_issue_description: d.issueDescription,
    p_contact_name: d.contactName,
    p_contact_phone: d.contactPhone,
    p_contact_whatsapp: d.contactWhatsapp || null,
    p_service_method: d.serviceMethod,
    p_preferred_date: d.preferredDate || null,
    p_customer_notes: d.customerNotes || '',
  });

  if (!rpcErr && rpcId) {
    createdId = String(rpcId);
    usedEnhancedRpc = true;
  } else if (rpcErr && isMissing0012RepairSchemaError(rpcErr)) {
    // Graceful fallback against live 0009 schema: strictly server-verified insert.
    // Never trusts client user_id, status, assigned_technician_id, or price fields.
    if (!isServiceRoleConfigured()) {
      return {
        status: 'error',
        message: 'Repair booking submission requires server configuration or migration 0012.',
      };
    }

    const admin = createAdminSupabaseClient();
    const legacyIssue = formatLegacyRepairIssue({
      deviceCategory: d.deviceCategory,
      brandName: d.brandName,
      modelName: d.modelName,
      serviceMethod: d.serviceMethod,
      preferredDate: d.preferredDate || undefined,
      contactWhatsapp: d.contactWhatsapp || undefined,
      issueDescription: d.issueDescription,
    });

    const { data: legacyCreated, error: legacyErr } = await admin
      .from('repair_jobs')
      .insert({
        reference_code: referenceCode,
        user_id: auth.userId,
        device_summary: deviceSummary,
        issue_description: legacyIssue,
        contact_name: d.contactName,
        contact_phone: d.contactPhone,
        estimated_cost_bdt: null,
        final_cost_bdt: null,
        assigned_technician_id: null,
        partner_application_id: null,
        status: 'intake',
        diagnosis_notes: '',
        customer_notes: d.customerNotes || '',
      })
      .select('id')
      .single();

    if (legacyErr || !legacyCreated) {
      return {
        status: 'error',
        message: isMissingRepairTableError(legacyErr)
          ? 'Apply migration 0009_phase12_13_extensions.sql to activate repair bookings.'
          : legacyErr?.message ?? 'Could not submit repair booking.',
      };
    }
    createdId = String(legacyCreated.id);
  } else if (rpcErr) {
    return { status: 'error', message: rpcErr.message };
  }

  if (!createdId) {
    return { status: 'error', message: 'Repair booking could not be saved.' };
  }

  if (d.submissionToken) {
    recentRepairTokens.set(d.submissionToken, {
      repairId: createdId,
      referenceCode,
      userId: auth.userId,
      expiresAt: now + SUBMISSION_CACHE_TTL_MS,
    });
  }

  let photoWarning: string | null = null;
  if (photoFiles.length > 0 && isServiceRoleConfigured()) {
    const admin = createAdminSupabaseClient();
    let uploadedCount = 0;
    for (const file of photoFiles) {
      const storagePath = `${auth.userId}/${createdId}/${crypto.randomUUID()}.${fileExtensionForMime(file.type)}`;
      const buffer = Buffer.from(await file.arrayBuffer());
      const { error: uploadErr } = await admin.storage
        .from('repair-photos')
        .upload(storagePath, buffer, { contentType: file.type, upsert: false });

      if (uploadErr) {
        photoWarning =
          'Booking saved, but device photos could not be stored until migration 0012 creates the private repair-photos bucket.';
        break;
      }
      const { error: metaErr } = await admin.from('repair_photos').insert({
        repair_job_id: createdId,
        storage_path: storagePath,
        uploaded_by: auth.userId,
      });
      if (metaErr) {
        await admin.storage.from('repair-photos').remove([storagePath]);
        photoWarning = 'Booking saved, but photo metadata could not be linked yet.';
        break;
      }
      uploadedCount += 1;
    }
    if (uploadedCount === 0 && !photoWarning) {
      photoWarning = 'No photos were attached.';
    }
  }

  await Promise.all([
    writeAuditLog({
      actorId: auth.userId,
      action: 'repair_booking_submitted',
      entityType: 'repair_job',
      entityId: createdId,
      newValues: {
        reference_code: referenceCode,
        device_category: d.deviceCategory,
        service_method: d.serviceMethod,
        enhanced_rpc: usedEnhancedRpc,
        photo_count: photoFiles.length,
      },
    }),
    writeUserNotification({
      userId: auth.userId,
      title: `Repair booking ${referenceCode} received`,
      body: `We logged your ${d.brandName} ${d.modelName} repair booking. Track live progress on your dashboard.`,
      eventType: 'repair_submitted',
      entityType: 'repair_job',
      entityId: createdId,
    }),
  ]);

  revalidateRepairPaths(createdId);
  return {
    status: 'success',
    repairId: createdId,
    referenceCode,
    message: photoWarning
      ? `Repair booking ${referenceCode} submitted. ${photoWarning}`
      : `Repair booking ${referenceCode} submitted successfully.`,
  };
}

export async function customerCancelRepairAction(
  _prevState: RepairBookingActionState,
  formData: FormData
): Promise<RepairBookingActionState> {
  if (!isSupabaseConfigured()) return { status: 'error', message: 'Supabase not configured.' };
  const auth = await getServerAuthContext();
  if (!auth.userId) return { status: 'error', message: 'Please sign in first.' };

  const parsed = customerCancelRepairSchema.safeParse({
    repairId: formData.get('repairId'),
    reason: formData.get('reason'),
  });
  if (!parsed.success) {
    return { status: 'error', message: parsed.error.issues[0]?.message ?? 'Invalid request.' };
  }

  if (!isServiceRoleConfigured()) {
    return { status: 'error', message: 'Server cancellation handler is not configured.' };
  }

  const admin = createAdminSupabaseClient();
  const { data: existing } = await admin
    .from('repair_jobs')
    .select('id, user_id, reference_code, status')
    .eq('id', parsed.data.repairId)
    .maybeSingle();

  if (!existing || existing.user_id !== auth.userId) {
    return { status: 'error', message: 'Repair booking not found or unauthorized.' };
  }

  if (!CUSTOMER_CANCELLABLE_REPAIR_STATUSES.has(existing.status)) {
    return {
      status: 'error',
      message: 'This booking can no longer be cancelled online because review or repair has started.',
    };
  }

  const { data: updated, error } = await admin
    .from('repair_jobs')
    .update({ status: 'cancelled' })
    .eq('id', existing.id)
    .eq('user_id', auth.userId)
    .eq('status', existing.status)
    .select('id')
    .maybeSingle();

  if (error || !updated) {
    return {
      status: 'error',
      message: error?.message ?? 'Booking status changed before cancellation could complete.',
    };
  }

  await appendRepairHistoryBestEffort({
    repairJobId: existing.id,
    fromStatus: existing.status,
    toStatus: 'cancelled',
    note: `Cancelled by customer: ${parsed.data.reason}`,
    isCustomerVisible: true,
    changedBy: auth.userId,
  });

  await writeAuditLog({
    actorId: auth.userId,
    action: 'repair_booking_cancelled_by_customer',
    entityType: 'repair_job',
    entityId: existing.id,
    oldValues: { status: existing.status },
    newValues: { status: 'cancelled' },
  });

  revalidateRepairPaths(existing.id);
  return { status: 'success', message: `Repair booking ${existing.reference_code} cancelled.` };
}

export async function adminUpdateRepairBookingAction(
  _prevState: RepairBookingActionState,
  formData: FormData
): Promise<RepairBookingActionState> {
  const staff = await getVerifiedStaffContext();
  if (!staff || !staff.isAdmin) {
    return {
      status: 'error',
      message: 'Unauthorized: administrator privileges required for this action.',
    };
  }

  const rawEst = String(formData.get('estimatedCostBdt') ?? '').trim();
  const rawFinal = String(formData.get('finalCostBdt') ?? '').trim();
  const parsed = adminUpdateRepairSchema.safeParse({
    repairId: formData.get('repairId'),
    status: formData.get('status'),
    assignedTechnicianId: String(formData.get('assignedTechnicianId') ?? ''),
    partnerApplicationId: String(formData.get('partnerApplicationId') ?? ''),
    estimatedCostBdt: rawEst === '' ? null : Number(rawEst),
    finalCostBdt: rawFinal === '' ? null : Number(rawFinal),
    diagnosisNotes: String(formData.get('diagnosisNotes') ?? ''),
    customerNotes: String(formData.get('customerNotes') ?? ''),
    workPerformed: String(formData.get('workPerformed') ?? ''),
    partsUsed: String(formData.get('partsUsed') ?? ''),
    historyNote: String(formData.get('historyNote') ?? ''),
  });

  if (!parsed.success) {
    return {
      status: 'error',
      message: parsed.error.issues[0]?.message ?? 'Invalid repair update fields.',
    };
  }

  const d = parsed.data;
  const db = isServiceRoleConfigured()
    ? createAdminSupabaseClient()
    : await createServerSupabaseClient();

  const { data: existing } = await db
    .from('repair_jobs')
    .select('id, user_id, reference_code, status, assigned_technician_id')
    .eq('id', d.repairId)
    .maybeSingle();

  if (!existing) {
    return { status: 'error', message: 'Repair booking not found.' };
  }

  const transition = canTransitionRepairStatus(existing.status, d.status, 'admin');
  if (!transition.allowed) {
    return { status: 'error', message: transition.reason ?? 'Invalid repair status transition.' };
  }

  // Verify assigned technician actually holds a staff role in user_roles.
  if (d.assignedTechnicianId && isServiceRoleConfigured()) {
    const admin = createAdminSupabaseClient();
    const { data: techRole } = await admin
      .from('user_roles')
      .select('role')
      .eq('user_id', d.assignedTechnicianId)
      .in('role', ['technician', 'admin'])
      .limit(1);
    if (!techRole || techRole.length === 0) {
      return {
        status: 'error',
        message: 'Selected user does not hold an authorized technician or admin role.',
      };
    }
  }

  const baseUpdates: Record<string, unknown> = {
    status: d.status,
    assigned_technician_id: d.assignedTechnicianId || null,
    partner_application_id: d.partnerApplicationId || null,
    estimated_cost_bdt: d.estimatedCostBdt ?? null,
    final_cost_bdt: d.finalCostBdt ?? null,
    diagnosis_notes: d.diagnosisNotes ?? '',
    customer_notes: d.customerNotes ?? '',
  };

  let { error } = await db
    .from('repair_jobs')
    .update({
      ...baseUpdates,
      work_performed: d.workPerformed ?? '',
      parts_used: d.partsUsed ?? '',
    })
    .eq('id', d.repairId);

  if (error && isMissing0012RepairSchemaError(error)) {
    const fallback = await db.from('repair_jobs').update(baseUpdates).eq('id', d.repairId);
    error = fallback.error;
  }

  if (error) {
    return {
      status: 'error',
      message: /repair_jobs_status_check/i.test(error.message)
        ? 'That status value requires applying draft migration 0012_repair_booking_enhancements.sql first. Existing 0009 statuses remain active.'
        : error.message,
    };
  }

  const statusChanged = existing.status !== d.status;
  if (statusChanged || d.historyNote?.trim()) {
    await appendRepairHistoryBestEffort({
      repairJobId: d.repairId,
      fromStatus: existing.status,
      toStatus: d.status,
      note:
        d.historyNote?.trim() ||
        `Updated to ${REPAIR_STATUS_LABELS[d.status] ?? d.status} by admin.`,
      isCustomerVisible: true,
      changedBy: staff.userId,
    });
  }

  await writeAuditLog({
    actorId: staff.userId,
    action: 'repair_job_admin_updated',
    entityType: 'repair_job',
    entityId: d.repairId,
    oldValues: { status: existing.status, assigned_technician_id: existing.assigned_technician_id },
    newValues: {
      status: d.status,
      assigned_technician_id: d.assignedTechnicianId || null,
      has_partner: Boolean(d.partnerApplicationId),
      has_diagnosis_notes: Boolean(d.diagnosisNotes?.trim()),
      has_customer_notes: Boolean(d.customerNotes?.trim()),
      estimated_cost_bdt: d.estimatedCostBdt ?? null,
      final_cost_bdt: d.finalCostBdt ?? null,
    },
  });

  if (statusChanged && existing.user_id) {
    await writeUserNotification({
      userId: existing.user_id,
      title: `Repair ${existing.reference_code}: ${REPAIR_STATUS_LABELS[d.status] ?? d.status}`,
      body: d.customerNotes?.trim() || `Your repair booking status is now ${REPAIR_STATUS_LABELS[d.status] ?? d.status}.`,
      eventType: 'repair_status_updated',
      entityType: 'repair_job',
      entityId: existing.id,
    });
  }

  revalidateRepairPaths(d.repairId);
  return {
    status: 'success',
    message: `Repair booking updated to "${REPAIR_STATUS_LABELS[d.status] ?? d.status}".`,
  };
}

export async function technicianUpdateRepairAction(
  _prevState: RepairBookingActionState,
  formData: FormData
): Promise<RepairBookingActionState> {
  const staff = await getVerifiedStaffContext();
  if (!staff) {
    return { status: 'error', message: 'Unauthorized: staff privileges required.' };
  }

  const parsed = technicianUpdateRepairSchema.safeParse({
    repairId: formData.get('repairId'),
    status: formData.get('status'),
    diagnosisNotes: String(formData.get('diagnosisNotes') ?? ''),
    customerNotes: String(formData.get('customerNotes') ?? ''),
    workPerformed: String(formData.get('workPerformed') ?? ''),
    partsUsed: String(formData.get('partsUsed') ?? ''),
    historyNote: String(formData.get('historyNote') ?? ''),
  });

  if (!parsed.success) {
    return {
      status: 'error',
      message: parsed.error.issues[0]?.message ?? 'Invalid technician update fields.',
    };
  }

  const d = parsed.data;
  const db = isServiceRoleConfigured()
    ? createAdminSupabaseClient()
    : await createServerSupabaseClient();

  const { data: existing } = await db
    .from('repair_jobs')
    .select('id, user_id, reference_code, status, assigned_technician_id')
    .eq('id', d.repairId)
    .maybeSingle();

  if (!existing) {
    return { status: 'error', message: 'Repair booking not found.' };
  }

  // Critical RBAC: non-admin technicians can update ONLY bookings assigned to them.
  if (!staff.isAdmin && existing.assigned_technician_id !== staff.userId) {
    return {
      status: 'error',
      message: 'Unauthorized: you can only update repair bookings assigned to you.',
    };
  }

  const transition = canTransitionRepairStatus(
    existing.status,
    d.status,
    staff.isAdmin ? 'admin' : 'technician'
  );
  if (!transition.allowed) {
    return { status: 'error', message: transition.reason ?? 'Invalid status transition.' };
  }

  const baseUpdates: Record<string, unknown> = {
    status: d.status,
    diagnosis_notes: d.diagnosisNotes ?? '',
    customer_notes: d.customerNotes ?? '',
  };

  let updateQuery = db
    .from('repair_jobs')
    .update({
      ...baseUpdates,
      work_performed: d.workPerformed ?? '',
      parts_used: d.partsUsed ?? '',
    })
    .eq('id', d.repairId);
  if (!staff.isAdmin) {
    updateQuery = updateQuery.eq('assigned_technician_id', staff.userId);
  }
  let { error } = await updateQuery;

  if (error && isMissing0012RepairSchemaError(error)) {
    let fallbackQuery = db.from('repair_jobs').update(baseUpdates).eq('id', d.repairId);
    if (!staff.isAdmin) {
      fallbackQuery = fallbackQuery.eq('assigned_technician_id', staff.userId);
    }
    const fallback = await fallbackQuery;
    error = fallback.error;
  }

  if (error) {
    return {
      status: 'error',
      message: /repair_jobs_status_check/i.test(error.message)
        ? 'That status value requires applying draft migration 0012_repair_booking_enhancements.sql first.'
        : error.message,
    };
  }

  const statusChanged = existing.status !== d.status;
  if (statusChanged || d.historyNote?.trim()) {
    await appendRepairHistoryBestEffort({
      repairJobId: d.repairId,
      fromStatus: existing.status,
      toStatus: d.status,
      note:
        d.historyNote?.trim() ||
        `Progress updated to ${REPAIR_STATUS_LABELS[d.status] ?? d.status} by technician.`,
      isCustomerVisible: true,
      changedBy: staff.userId,
    });
  }

  await writeAuditLog({
    actorId: staff.userId,
    action: 'repair_job_technician_updated',
    entityType: 'repair_job',
    entityId: d.repairId,
    oldValues: { status: existing.status },
    newValues: {
      status: d.status,
      has_diagnosis_notes: Boolean(d.diagnosisNotes?.trim()),
      has_work_performed: Boolean(d.workPerformed?.trim()),
      has_parts_used: Boolean(d.partsUsed?.trim()),
    },
  });

  if (statusChanged && existing.user_id) {
    await writeUserNotification({
      userId: existing.user_id,
      title: `Repair ${existing.reference_code}: ${REPAIR_STATUS_LABELS[d.status] ?? d.status}`,
      body: `Technician updated your repair booking status to ${REPAIR_STATUS_LABELS[d.status] ?? d.status}.`,
      eventType: 'repair_status_updated',
      entityType: 'repair_job',
      entityId: existing.id,
    });
  }

  revalidateRepairPaths(d.repairId);
  return {
    status: 'success',
    message: `Progress saved (${REPAIR_STATUS_LABELS[d.status] ?? d.status}).`,
  };
}
