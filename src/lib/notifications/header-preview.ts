import { isSupabaseConfigured } from '@/lib/supabase/config';
import { createServerSupabaseClient } from '@/lib/supabase/server';

export interface HeaderNotificationPreview {
  id: string;
  title: string;
  body: string;
  href: string;
  isRead: boolean;
  createdAt: string;
}

function resolveNotificationHref(entityType: string, entityId: string | null): string {
  if (entityType === 'order' && entityId) return `/orders/${entityId}`;
  if (entityType === 'repair_job' && entityId) return `/repairs/${entityId}`;
  if (entityType === 'buyback_request') return '/dashboard?tab=buybacks';
  if (entityType === 'part_request') return '/dashboard?tab=requests';
  return '/dashboard?tab=notifications';
}

/**
 * Loads a compact header bell preview (latest 6 notifications + exact unread count)
 * strictly for an authenticated user. Never called for guests.
 */
export async function getHeaderNotificationPreview(userId: string): Promise<{
  items: HeaderNotificationPreview[];
  unreadCount: number;
}> {
  if (!isSupabaseConfigured()) {
    return { items: [], unreadCount: 0 };
  }

  try {
    const supabase = await createServerSupabaseClient();
    const [listRes, unreadRes] = await Promise.all([
      supabase
        .from('notifications')
        .select('id, title, body, entity_type, entity_id, is_read, created_at')
        .eq('user_id', userId)
        .order('created_at', { ascending: false })
        .limit(6),
      supabase
        .from('notifications')
        .select('id', { count: 'exact', head: true })
        .eq('user_id', userId)
        .eq('is_read', false),
    ]);

    const items: HeaderNotificationPreview[] = (listRes.data ?? []).map((n) => ({
      id: String(n.id),
      title: String(n.title ?? ''),
      body: String(n.body ?? ''),
      href: resolveNotificationHref(
        String(n.entity_type ?? 'general'),
        n.entity_id ? String(n.entity_id) : null
      ),
      isRead: Boolean(n.is_read),
      createdAt: String(n.created_at),
    }));

    return {
      items,
      unreadCount: unreadRes.count ?? items.filter((i) => !i.isRead).length,
    };
  } catch {
    return { items: [], unreadCount: 0 };
  }
}
