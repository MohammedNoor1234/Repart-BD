import { getActivePublicAnnouncements } from '@/lib/cms/queries';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { buildPublicStorageUrl } from '@/lib/supabase/storage';
import type { ConditionGrade, ProductCategory, TestStatus } from '@/types/domain';
import {
  buildUnifiedMemberFeed,
  type MemberContinueItem,
  type MemberFreshPart,
  type MemberGuideLink,
  type MemberHomeData,
  type MemberNotificationItem,
} from './member-feed-helpers';

export * from './member-feed-helpers';

function formatDhakaDate(now: Date = new Date()): string {
  try {
    return new Intl.DateTimeFormat('en-BD', {
      weekday: 'long',
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      timeZone: 'Asia/Dhaka',
    }).format(now);
  } catch {
    return now.toDateString();
  }
}

interface RawFreshProductRow {
  id: string;
  sku: string;
  slug: string;
  name: string;
  price_bdt: number | string;
  stock_qty: number;
  condition_grade: ConditionGrade;
  test_status: TestStatus;
  created_at: string;
  product_categories: { name: string; slug: string } | { name: string; slug: string }[] | null;
  brands: { name: string } | { name: string }[] | null;
  product_images?: { storage_path: string; is_primary: boolean }[] | null;
}

export async function getMemberHomeData(params: {
  userId: string;
  fullName: string;
}): Promise<MemberHomeData> {
  const firstName =
    params.fullName.trim().split(/\s+/)[0]?.slice(0, 32) || 'there';
  const dateLabel = formatDhakaDate();

  const empty: MemberHomeData = {
    firstName,
    dateLabel,
    pulse: { unreadNotifications: 0, activeOrders: 0, openBuybacks: 0, activeRepairs: 0 },
    announcements: [],
    freshParts: [],
    notifications: [],
    continueItems: [],
    categories: [],
    guides: [],
    feed: [],
  };

  if (!isSupabaseConfigured()) return empty;

  try {
    const supabase = await createServerSupabaseClient();
    const [
      announcements,
      freshRes,
      catRes,
      pagesRes,
      notifRes,
      unreadRes,
      ordersRes,
      buybacksRes,
      repairsRes,
    ] = await Promise.all([
      getActivePublicAnnouncements(),
      supabase
        .from('products')
        .select(
          `id, sku, slug, name, price_bdt, stock_qty, condition_grade, test_status, created_at,
           product_categories ( name, slug ),
           brands ( name ),
           product_images ( storage_path, is_primary )`
        )
        .eq('status', 'published')
        .order('created_at', { ascending: false })
        .limit(8),
      supabase
        .from('product_categories')
        .select('id, name, slug, description, sort_order, is_featured')
        .eq('is_active', true)
        .order('sort_order', { ascending: true })
        .limit(8),
      supabase
        .from('content_pages')
        .select('slug, title, subtitle, updated_at')
        .eq('is_published', true)
        .order('updated_at', { ascending: false })
        .limit(4),
      supabase
        .from('notifications')
        .select('id, title, body, entity_type, entity_id, is_read, created_at')
        .eq('user_id', params.userId)
        .order('created_at', { ascending: false })
        .limit(8),
      supabase
        .from('notifications')
        .select('id', { count: 'exact', head: true })
        .eq('user_id', params.userId)
        .eq('is_read', false),
      supabase
        .from('orders')
        .select('id, order_number, status, total_bdt, updated_at', { count: 'exact' })
        .eq('user_id', params.userId)
        .not('status', 'in', '(delivered,cancelled,refunded)')
        .order('updated_at', { ascending: false })
        .limit(3),
      supabase
        .from('buyback_requests')
        .select('id, reference_code, brand_name, model_name, status, updated_at', {
          count: 'exact',
        })
        .eq('user_id', params.userId)
        .not('status', 'in', '(paid,rejected,returned,cancelled)')
        .order('updated_at', { ascending: false })
        .limit(3),
      supabase
        .from('repair_jobs')
        .select('id, reference_code, brand_name, model_name, status, updated_at', {
          count: 'exact',
        })
        .eq('customer_id', params.userId)
        .not('status', 'in', '(completed,rejected,cancelled)')
        .order('updated_at', { ascending: false })
        .limit(3),
    ]);

    const freshParts: MemberFreshPart[] = ((freshRes.data as RawFreshProductRow[] | null) ?? []).map(
      (row) => {
        const cat = Array.isArray(row.product_categories)
          ? row.product_categories[0]
          : row.product_categories;
        const brand = Array.isArray(row.brands) ? row.brands[0] : row.brands;
        const imgs = row.product_images ?? [];
        const primary = imgs.find((i) => i.is_primary) ?? imgs[0];
        return {
          id: String(row.id),
          slug: String(row.slug),
          name: String(row.name),
          sku: String(row.sku),
          categoryName: cat?.name ?? 'Spare Parts',
          categorySlug: cat?.slug ?? 'parts',
          brandName: brand?.name ?? null,
          priceBdt: Number(row.price_bdt ?? 0),
          stockQty: Number(row.stock_qty ?? 0),
          conditionGrade: row.condition_grade,
          testStatus: row.test_status,
          primaryImageUrl: primary
            ? buildPublicStorageUrl('product-images', primary.storage_path)
            : null,
          createdAt: String(row.created_at),
        };
      }
    );

    const notifications: MemberNotificationItem[] = (notifRes.data ?? []).map((n) => ({
      id: String(n.id),
      title: String(n.title ?? ''),
      body: String(n.body ?? ''),
      entityType: String(n.entity_type ?? 'general'),
      entityId: n.entity_id ? String(n.entity_id) : null,
      isRead: Boolean(n.is_read),
      createdAt: String(n.created_at),
    }));

    const continueItems: MemberContinueItem[] = [
      ...(ordersRes.data ?? []).map((o) => ({
        kind: 'order' as const,
        refCode: String(o.order_number),
        title: `Order ${String(o.order_number)}`,
        status: String(o.status ?? 'pending'),
        href: `/orders/${String(o.id)}`,
        updatedAt: String(o.updated_at),
      })),
      ...(buybacksRes.data ?? []).map((b) => ({
        kind: 'buyback' as const,
        refCode: String(b.reference_code),
        title: `${String(b.brand_name ?? '')} ${String(b.model_name ?? '')}`.trim() || 'Buyback',
        status: String(b.status ?? 'submitted'),
        href: `/track-request?ref=${encodeURIComponent(String(b.reference_code))}`,
        updatedAt: String(b.updated_at),
      })),
      ...(repairsRes.data ?? []).map((r) => ({
        kind: 'repair' as const,
        refCode: String(r.reference_code),
        title: `${String(r.brand_name ?? '')} ${String(r.model_name ?? '')}`.trim() || 'Repair Job',
        status: String(r.status ?? 'intake'),
        href: `/repairs/${String(r.id)}`,
        updatedAt: String(r.updated_at),
      })),
    ]
      .sort((a, b) => (Date.parse(b.updatedAt) || 0) - (Date.parse(a.updatedAt) || 0))
      .slice(0, 4);

    const categories: ProductCategory[] = (catRes.data ?? []).map((c) => ({
      id: String(c.id),
      name: String(c.name),
      slug: String(c.slug),
      description: String(c.description ?? ''),
      sortOrder: Number(c.sort_order ?? 0),
      isFeatured: Boolean(c.is_featured),
    }));

    const guides: MemberGuideLink[] = (pagesRes.data ?? []).map((p) => ({
      slug: String(p.slug),
      title: String(p.title),
      subtitle: String(p.subtitle ?? ''),
      updatedAt: String(p.updated_at ?? ''),
    }));

    const feed = buildUnifiedMemberFeed({ announcements, freshParts, notifications });

    return {
      firstName,
      dateLabel,
      pulse: {
        unreadNotifications: unreadRes.count ?? notifications.filter((n) => !n.isRead).length,
        activeOrders: ordersRes.count ?? ordersRes.data?.length ?? 0,
        openBuybacks: buybacksRes.count ?? buybacksRes.data?.length ?? 0,
        activeRepairs: repairsRes.count ?? repairsRes.data?.length ?? 0,
      },
      announcements,
      freshParts,
      notifications,
      continueItems,
      categories,
      guides,
      feed,
    };
  } catch (err) {
    console.error('Failed to load member home feed:', err);
    return empty;
  }
}
