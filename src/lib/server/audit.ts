import { createAdminSupabaseClient } from '@/lib/supabase/admin';
import { isServiceRoleConfigured } from '@/lib/supabase/config';

export interface AuditLogEntry {
  actorId: string;
  action: string;
  entityType: string;
  entityId: string;
  oldValues?: Record<string, unknown> | null;
  newValues?: Record<string, unknown> | null;
}

/**
 * Writes an entry to `public.audit_logs` on a best-effort basis using the
 * server-only service-role client. Failures are logged and never thrown so an
 * already-completed business transaction is not masked or rolled back.
 */
export async function writeAuditLog(entry: AuditLogEntry): Promise<void> {
  if (!isServiceRoleConfigured()) return;
  try {
    const admin = createAdminSupabaseClient();
    const { error } = await admin.from('audit_logs').insert({
      actor_id: entry.actorId,
      action: entry.action,
      entity_type: entry.entityType,
      entity_id: entry.entityId,
      old_values: entry.oldValues ?? null,
      new_values: entry.newValues ?? null,
    });
    if (error) {
      console.error('Audit log insert failed:', error);
    }
  } catch (err) {
    console.error('Audit log insert failed:', err);
  }
}
