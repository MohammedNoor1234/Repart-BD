'use server';

import { revalidatePath } from 'next/cache';
import { getServerAuthContext } from '@/lib/auth/session';
import { getVerifiedStaffContext } from '@/lib/auth/staff';
import { isMissingPhase4SchemaError } from '@/lib/preferences/validation';
import { writeAuditLog } from '@/lib/server/audit';
import { writeUserNotification } from '@/lib/server/notifications';
import {
  enforceRateLimit,
  formatRateLimitError,
  RATE_LIMIT_RULES,
} from '@/lib/server/rate-limit';
import { createAdminSupabaseClient } from '@/lib/supabase/admin';
import { isServiceRoleConfigured, isSupabaseConfigured } from '@/lib/supabase/config';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { adminUpdateDisputeSchema, submitDisputeSchema } from './validation';

export interface DisputeActionState {
  status: 'idle' | 'error' | 'success';
  message?: string;
}

export async function submitDisputeAction(
  _prevState: DisputeActionState,
  formData: FormData
): Promise<DisputeActionState> {
  if (!isSupabaseConfigured()) return { status: 'error', message: 'Supabase not configured.' };
  const auth = await getServerAuthContext();
  if (!auth.userId) return { status: 'error', message: 'Please sign in to report an issue.' };

  const rl = await enforceRateLimit(RATE_LIMIT_RULES.disputeSubmit, auth.userId);
  if (!rl.allowed) {
    return { status: 'error', message: formatRateLimitError(rl.retryAfterSeconds) };
  }

  const parsed = submitDisputeSchema.safeParse({
    entityType: formData.get('entityType'),
    entityId: formData.get('entityId'),
    category: formData.get('category'),
    summary: formData.get('summary'),
  });
  if (!parsed.success) {
    return { status: 'error', message: parsed.error.issues[0]?.message ?? 'Invalid dispute input.' };
  }

  const supabase = await createServerSupabaseClient();
  const { data: disputeId, error } = await supabase.rpc('submit_operational_dispute', {
    p_entity_type: parsed.data.entityType,
    p_entity_id: parsed.data.entityId,
    p_category: parsed.data.category,
    p_summary: parsed.data.summary,
  });

  if (error) {
    if (isMissingPhase4SchemaError(error, 'submit_operational_dispute')) {
      return {
        status: 'error',
        message: 'Dispute escalation unlocks after applying draft migration 0014.',
      };
    }
    return { status: 'error', message: error.message };
  }

  await writeAuditLog({
    actorId: auth.userId,
    action: 'operational_dispute_opened',
    entityType: 'operational_dispute',
    entityId: String(disputeId),
    newValues: { entity_type: parsed.data.entityType, category: parsed.data.category },
  });

  revalidatePath('/admin/disputes');
  return { status: 'success', message: 'Issue escalated to our Dhaka operations team.' };
}

export async function adminUpdateDisputeAction(
  _prevState: DisputeActionState,
  formData: FormData
): Promise<DisputeActionState> {
  const staff = await getVerifiedStaffContext();
  if (!staff || !staff.isAdmin || !isServiceRoleConfigured()) {
    return { status: 'error', message: 'Unauthorized: admin privileges required.' };
  }

  const parsed = adminUpdateDisputeSchema.safeParse({
    disputeId: formData.get('disputeId'),
    status: formData.get('status'),
    priority: formData.get('priority'),
    resolutionNote: String(formData.get('resolutionNote') ?? ''),
    adminNotes: String(formData.get('adminNotes') ?? ''),
  });
  if (!parsed.success) {
    return { status: 'error', message: parsed.error.issues[0]?.message ?? 'Invalid update input.' };
  }

  const admin = createAdminSupabaseClient();
  const { data: existing } = await admin
    .from('operational_disputes')
    .select('id, opened_by, reference_code, status')
    .eq('id', parsed.data.disputeId)
    .maybeSingle();

  if (!existing) return { status: 'error', message: 'Dispute record not found.' };

  const isClosing = parsed.data.status === 'resolved' || parsed.data.status === 'dismissed';
  const { error } = await admin
    .from('operational_disputes')
    .update({
      status: parsed.data.status,
      priority: parsed.data.priority,
      resolution_note: parsed.data.resolutionNote ?? '',
      admin_notes: parsed.data.adminNotes ?? '',
      resolved_by: isClosing ? staff.userId : null,
      resolved_at: isClosing ? new Date().toISOString() : null,
    })
    .eq('id', existing.id);

  if (error) return { status: 'error', message: error.message };

  await writeAuditLog({
    actorId: staff.userId,
    action: `dispute_${parsed.data.status}`,
    entityType: 'operational_dispute',
    entityId: existing.id,
    oldValues: { status: existing.status },
    newValues: {
      status: parsed.data.status,
      priority: parsed.data.priority,
      has_admin_notes: Boolean(parsed.data.adminNotes?.trim()),
      has_resolution_note: Boolean(parsed.data.resolutionNote?.trim()),
    },
  });

  if (existing.status !== parsed.data.status && existing.opened_by) {
    await writeUserNotification({
      userId: existing.opened_by,
      title: `Dispute update (${existing.reference_code || 'Case'})`,
      body:
        parsed.data.resolutionNote?.trim() ||
        `Your escalated case status is now ${parsed.data.status}.`,
      eventType: 'account_dispute_updated',
      entityType: 'account',
      entityId: existing.id,
    });
  }

  revalidatePath('/admin/disputes');
  return { status: 'success', message: `Dispute updated to ${parsed.data.status}.` };
}
