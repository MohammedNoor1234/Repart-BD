'use server';

import crypto from 'node:crypto';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { getVerifiedStaffContext } from '@/lib/auth/staff';
import { bdPhoneRegex } from '@/lib/domain/validation';
import { canTransitionRepairStatus, REPAIR_STATUSES } from '@/lib/repairs/validation';
import { writeAuditLog } from '@/lib/server/audit';
import { createAdminSupabaseClient } from '@/lib/supabase/admin';
import { isServiceRoleConfigured } from '@/lib/supabase/config';
import { createServerSupabaseClient } from '@/lib/supabase/server';

export interface RepairActionState {
  status: 'idle' | 'error' | 'success';
  message?: string;
}

const createRepairJobSchema = z.object({
  deviceSummary: z.string().trim().min(3).max(160),
  issueDescription: z.string().trim().min(5).max(1000),
  contactName: z.string().trim().min(2).max(80),
  contactPhone: z.string().trim().regex(bdPhoneRegex, 'Enter a valid Bangladeshi phone number.'),
  estimatedCostBdt: z.number().finite().min(0).max(500000).nullable().optional(),
  partnerApplicationId: z.string().uuid().optional().or(z.literal('')),
});

const updateRepairJobSchema = z.object({
  jobId: z.string().uuid(),
  status: z.enum(REPAIR_STATUSES),
  partnerApplicationId: z.string().uuid().optional().or(z.literal('')),
  finalCostBdt: z.number().finite().min(0).max(500000).nullable().optional(),
  diagnosisNotes: z.string().trim().max(1000).optional().or(z.literal('')),
});

function generateRepairCode(): string {
  const now = new Date();
  const yy = String(now.getUTCFullYear()).slice(-2);
  const mm = String(now.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(now.getUTCDate()).padStart(2, '0');
  const suffix = crypto.randomBytes(2).toString('hex').toUpperCase();
  return `RPR-${yy}${mm}${dd}-${suffix}`;
}

export async function createRepairJobAction(
  _prevState: RepairActionState,
  formData: FormData
): Promise<RepairActionState> {
  const staff = await getVerifiedStaffContext();
  if (!staff || !staff.isAdmin) {
    return { status: 'error', message: 'Unauthorized: admin privileges required to create repair jobs.' };
  }

  const rawEst = String(formData.get('estimatedCostBdt') ?? '').trim();
  const parsed = createRepairJobSchema.safeParse({
    deviceSummary: formData.get('deviceSummary'),
    issueDescription: formData.get('issueDescription'),
    contactName: formData.get('contactName'),
    contactPhone: formData.get('contactPhone'),
    estimatedCostBdt: rawEst === '' ? null : Number(rawEst),
    partnerApplicationId: String(formData.get('partnerApplicationId') ?? ''),
  });

  if (!parsed.success) {
    return {
      status: 'error',
      message: parsed.error.issues[0]?.message || 'Please review the repair job fields.',
    };
  }

  const refCode = generateRepairCode();
  // Use service_role after server-verified admin auth because migration 0012 restricts
  // internal/staff columns (assigned_technician_id, partner_application_id, diagnosis_notes)
  // from authenticated JWT clients.
  const db = isServiceRoleConfigured()
    ? createAdminSupabaseClient()
    : await createServerSupabaseClient();
  const { data: created, error } = await db
    .from('repair_jobs')
    .insert({
      reference_code: refCode,
      device_summary: parsed.data.deviceSummary,
      issue_description: parsed.data.issueDescription,
      contact_name: parsed.data.contactName,
      contact_phone: parsed.data.contactPhone,
      estimated_cost_bdt: parsed.data.estimatedCostBdt ?? null,
      partner_application_id: parsed.data.partnerApplicationId || null,
      assigned_technician_id: staff.userId,
      status: parsed.data.partnerApplicationId ? 'assigned_partner' : 'intake',
    })
    .select('id')
    .single();

  if (error) {
    return {
      status: 'error',
      message:
        error.code === '42P01' || error.code === 'PGRST205'
          ? 'Apply migration 0009_phase12_13_extensions.sql to enable repair job persistence.'
          : error.message,
    };
  }

  await writeAuditLog({
    actorId: staff.userId,
    action: 'repair_job_created',
    entityType: 'repair_job',
    entityId: created.id,
    newValues: {
      reference_code: refCode,
      has_partner: Boolean(parsed.data.partnerApplicationId),
    },
  });

  revalidatePath('/admin/buybacks/intelligence');
  return { status: 'success', message: `Repair job ${refCode} logged.` };
}

export async function updateRepairJobAction(
  _prevState: RepairActionState,
  formData: FormData
): Promise<RepairActionState> {
  const staff = await getVerifiedStaffContext();
  if (!staff) return { status: 'error', message: 'Unauthorized: staff privileges required.' };

  const rawFinal = String(formData.get('finalCostBdt') ?? '').trim();
  const parsed = updateRepairJobSchema.safeParse({
    jobId: formData.get('jobId'),
    status: formData.get('status'),
    partnerApplicationId: String(formData.get('partnerApplicationId') ?? ''),
    finalCostBdt: rawFinal === '' ? null : Number(rawFinal),
    diagnosisNotes: String(formData.get('diagnosisNotes') ?? ''),
  });

  if (!parsed.success) {
    return { status: 'error', message: 'Invalid repair job update.' };
  }

  const db = isServiceRoleConfigured()
    ? createAdminSupabaseClient()
    : await createServerSupabaseClient();
  const { data: existing } = await db
    .from('repair_jobs')
    .select('id, status, assigned_technician_id')
    .eq('id', parsed.data.jobId)
    .maybeSingle();
  if (!existing) {
    return { status: 'error', message: 'Repair job not found.' };
  }
  if (!staff.isAdmin && existing.assigned_technician_id !== staff.userId) {
    return { status: 'error', message: 'Unauthorized: you can only update repair jobs assigned to you.' };
  }
  const transition = canTransitionRepairStatus(
    existing.status,
    parsed.data.status,
    staff.isAdmin ? 'admin' : 'technician'
  );
  if (!transition.allowed) {
    return { status: 'error', message: transition.reason ?? 'Invalid repair status transition.' };
  }

  const updates: Record<string, unknown> = {
    status: parsed.data.status,
    diagnosis_notes: parsed.data.diagnosisNotes ?? '',
  };
  if (staff.isAdmin) {
    updates.partner_application_id = parsed.data.partnerApplicationId || null;
    updates.final_cost_bdt = parsed.data.finalCostBdt ?? null;
  }

  let updateQuery = db.from('repair_jobs').update(updates).eq('id', parsed.data.jobId);
  if (!staff.isAdmin) {
    updateQuery = updateQuery.eq('assigned_technician_id', staff.userId);
  }
  const { error } = await updateQuery;

  if (error) return { status: 'error', message: error.message };

  await writeAuditLog({
    actorId: staff.userId,
    action: 'repair_job_updated',
    entityType: 'repair_job',
    entityId: parsed.data.jobId,
    oldValues: { status: existing.status },
    newValues: {
      status: parsed.data.status,
      has_partner: Boolean(staff.isAdmin && parsed.data.partnerApplicationId),
      has_diagnosis_notes: Boolean(parsed.data.diagnosisNotes?.trim()),
    },
  });

  revalidatePath('/admin/repairs');
  revalidatePath('/admin/buybacks/intelligence');
  return { status: 'success', message: `Repair job updated to "${parsed.data.status}".` };
}
