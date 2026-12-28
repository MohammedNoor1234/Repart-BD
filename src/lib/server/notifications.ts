import { createAdminSupabaseClient } from '@/lib/supabase/admin';
import { isServiceRoleConfigured } from '@/lib/supabase/config';

export interface UserNotificationEntry {
  userId: string | null | undefined;
  title: string;
  body: string;
  eventType: string;
  entityType: string;
  entityId: string;
}

/**
 * Writes an in-app notification row to `public.notifications` on a best-effort
 * basis using the server-only service-role client. Silently skips when no userId
 * is present or service-role configuration is absent; errors are logged and never thrown.
 */
export async function writeUserNotification(entry: UserNotificationEntry): Promise<void> {
  if (!entry.userId || !isServiceRoleConfigured()) return;
  try {
    const admin = createAdminSupabaseClient();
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
