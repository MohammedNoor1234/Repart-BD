import { createAdminSupabaseClient } from '@/lib/supabase/admin';
import { isServiceRoleConfigured } from '@/lib/supabase/config';

export interface UserNotificationEntry {
  userId: string | null | undefined;
  title: string;
  body: string;
  eventType: string;
  entityType: string;
  entityId: string;
  /** Suppresses identical duplicate alerts within this window (seconds). Set 0 to disable. */
  dedupeWindowSeconds?: number;
}

const DEFAULT_DEDUPE_WINDOW_SECONDS = 300;

/**
 * Writes an in-app notification row to `public.notifications` on a best-effort
 * basis using the server-only service-role client. Silently skips when no userId
 * is present or service-role configuration is absent; suppresses identical
 * duplicates inside the dedupe window; errors are logged and never thrown.
 */
export async function writeUserNotification(entry: UserNotificationEntry): Promise<void> {
  if (!entry.userId || !isServiceRoleConfigured()) return;
  try {
    const admin = createAdminSupabaseClient();
    const windowSeconds = entry.dedupeWindowSeconds ?? DEFAULT_DEDUPE_WINDOW_SECONDS;

    if (windowSeconds > 0) {
      const sinceIso = new Date(Date.now() - windowSeconds * 1000).toISOString();
      const { data: existing, error: dedupeError } = await admin
        .from('notifications')
        .select('id')
        .eq('user_id', entry.userId)
        .eq('event_type', entry.eventType)
        .eq('entity_type', entry.entityType)
        .eq('entity_id', entry.entityId)
        .eq('title', entry.title)
        .gte('created_at', sinceIso)
        .limit(1);

      if (!dedupeError && Array.isArray(existing) && existing.length > 0) {
        return;
      }
    }

    const { error } = await admin.from('notifications').insert({
      user_id: entry.userId,
      title: entry.title,
      body: entry.body,
      event_type: entry.eventType,
      entity_type: entry.entityType,
      entity_id: entry.entityId,
    });
    if (error) {
      console.error('Notification insert failed:', error);
    }
  } catch (err) {
    console.error('Notification insert failed:', err);
  }
}
