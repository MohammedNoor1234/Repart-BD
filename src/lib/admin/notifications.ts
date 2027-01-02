import { unstable_noStore as noStore } from 'next/cache';
import { getVerifiedStaffContext } from '@/lib/auth/staff';
import { createAdminRealmSupabaseClient } from '@/lib/supabase/server';

export type AdminNotificationCategory =
  | 'order'
  | 'part_request'
  | 'buyback'
  | 'repair'
  | 'message'
  | 'partner'
  | 'dispute'
  | 'seller';

export interface AdminNotificationItem {
  id: string;
  category: AdminNotificationCategory;
  title: string;
  body: string;
  href: string;
  isRead: boolean;
  createdAt: string;
}

export interface AdminNotificationCounts {
  orders: number;
  partRequests: number;
  buybacks: number;
  repairs: number;
  messages: number;
  total: number;
  source: 'admin_notifications' | 'queue_fallback';
  migrationPending: boolean;
}

export interface AdminNotificationsSnapshot {
  counts: AdminNotificationCounts;
  items: AdminNotificationItem[];
}

const EMPTY_COUNTS: AdminNotificationCounts = {
  orders: 0,
  partRequests: 0,
  buybacks: 0,
  repairs: 0,
  messages: 0,
  total: 0,
  source: 'queue_fallback',
  migrationPending: false,
};

/**
 * Loads persistent unread counts and latest items for the Admin Portal sidebar & bell.
 * Reads `public.admin_notifications` when migration 0016 is active; gracefully falls
 * back to live pending queue counts otherwise (zero fake numbers).
 */
export async function getAdminNotificationsSnapshot(): Promise<AdminNotificationsSnapshot> {
  noStore();

  const staff = await getVerifiedStaffContext();
  if (!staff) {
    return { counts: EMPTY_COUNTS, items: [] };
  }

  const supabase = await createAdminRealmSupabaseClient();

  const { data: notifRows, error: notifErr } = await supabase
    .from('admin_notifications')
    .select('id, category, title, body, href, is_read, created_at')
    .order('is_read', { ascending: true })
    .order('created_at', { ascending: false })
    .limit(40);

  if (!notifErr && Array.isArray(notifRows)) {
    const unread = notifRows.filter((r) => !r.is_read);
    const byCat = (cat: AdminNotificationCategory) =>
      unread.filter((r) => r.category === cat).length;

    const counts: AdminNotificationCounts = {
      orders: byCat('order'),
      partRequests: byCat('part_request'),
      buybacks: byCat('buyback'),
      repairs: byCat('repair'),
      messages: byCat('message'),
      total: unread.length,
      source: 'admin_notifications',
      migrationPending: false,
    };

    const items: AdminNotificationItem[] = notifRows.slice(0, 15).map((r) => ({
      id: r.id,
      category: r.category as AdminNotificationCategory,
      title: r.title,
      body: r.body ?? '',
      href: r.href,
      isRead: Boolean(r.is_read),
      createdAt: r.created_at,
    }));

    return { counts, items };
  }

  // Fallback before migration 0016 is applied: real pending queue counts only.
  const [ordersRes, buybacksRes, partReqRes, repairsRes, msgsRes] = await Promise.all([
    supabase
      .from('orders')
      .select('id', { count: 'exact', head: true })
      .eq('status', 'pending_confirmation'),
    supabase
      .from('buyback_requests')
      .select('id', { count: 'exact', head: true })
      .in('status', ['submitted', 'under_review']),
    supabase
      .from('part_requests')
      .select('id', { count: 'exact', head: true })
      .eq('status', 'submitted'),
    supabase
      .from('repair_jobs')
      .select('id', { count: 'exact', head: true })
      .in('status', ['submitted', 'under_review']),
    supabase
      .from('contact_messages')
      .select('id', { count: 'exact', head: true })
      .eq('status', 'new'),
  ]);

  const counts: AdminNotificationCounts = {
    orders: ordersRes.count ?? 0,
    buybacks: buybacksRes.count ?? 0,
    partRequests: partReqRes.count ?? 0,
    repairs: repairsRes.count ?? 0,
    messages: msgsRes.count ?? 0,
    total:
      (ordersRes.count ?? 0) +
      (buybacksRes.count ?? 0) +
      (partReqRes.count ?? 0) +
      (repairsRes.count ?? 0) +
      (msgsRes.count ?? 0),
    source: 'queue_fallback',
    migrationPending: true,
  };

  return { counts, items: [] };
}
