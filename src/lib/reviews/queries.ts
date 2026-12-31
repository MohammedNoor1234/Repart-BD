import { unstable_noStore as noStore } from 'next/cache';
import { getVerifiedStaffContext } from '@/lib/auth/staff';
import { isMissingPhase4SchemaError } from '@/lib/preferences/validation';
import { createAdminSupabaseClient } from '@/lib/supabase/admin';
import { isServiceRoleConfigured, isSupabaseConfigured } from '@/lib/supabase/config';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { computeAverageRating, type ReviewStatus } from './validation';

export interface PublicProductReview {
  id: string;
  rating: number;
  title: string;
  body: string;
  createdAt: string;
  verifiedBuyer: true;
}

export interface ProductReviewsSummary {
  migrationPending: boolean;
  averageRating: number | null;
  reviewCount: number;
  reviews: PublicProductReview[];
}

export interface EligibleReviewOrderItem {
  orderId: string;
  orderNumber: string;
  productId: string;
  alreadySubmitted: boolean;
}

export interface AdminReviewRow {
  id: string;
  productId: string;
  productName: string;
  orderId: string;
  rating: number;
  title: string;
  body: string;
  status: ReviewStatus;
  adminNotes: string;
  createdAt: string;
}

export async function getApprovedProductReviews(
  productId: string
): Promise<ProductReviewsSummary> {
  noStore();
  if (!isSupabaseConfigured() || !/^[0-9a-f-]{36}$/i.test(productId)) {
    return { migrationPending: false, averageRating: null, reviewCount: 0, reviews: [] };
  }

  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase
    .from('product_reviews')
    .select('id, rating, title, body, created_at')
    .eq('product_id', productId)
    .eq('status', 'approved')
    .order('created_at', { ascending: false })
    .limit(50);

  if (error) {
    return {
      migrationPending: isMissingPhase4SchemaError(error, 'product_reviews'),
      averageRating: null,
      reviewCount: 0,
      reviews: [],
    };
  }

  const rows = data ?? [];
  const { average, count } = computeAverageRating(rows.map((r) => Number(r.rating)));
  return {
    migrationPending: false,
    averageRating: average,
    reviewCount: count,
    reviews: rows.map((r) => ({
      id: String(r.id),
      rating: Number(r.rating),
      title: String(r.title ?? ''),
      body: String(r.body ?? ''),
      createdAt: String(r.created_at ?? ''),
      verifiedBuyer: true,
    })),
  };
}

export async function getCustomerEligibleReviewOrders(
  userId: string,
  productId: string
): Promise<EligibleReviewOrderItem[]> {
  noStore();
  if (!isSupabaseConfigured() || !userId || !/^[0-9a-f-]{36}$/i.test(productId)) return [];

  const supabase = await createServerSupabaseClient();
  const { data: orders } = await supabase
    .from('orders')
    .select('id, order_number, order_items!inner(product_id)')
    .eq('user_id', userId)
    .eq('status', 'delivered')
    .eq('order_items.product_id', productId)
    .order('created_at', { ascending: false })
    .limit(10);

  if (!orders || orders.length === 0) return [];

  const orderIds = orders.map((o) => String(o.id));
  // order_id & user_id are intentionally excluded from authenticated SELECT grants on
  // product_reviews to prevent cross-user UUID enumeration, so read strictly for this
  // verified user via server-only service_role.
  const reviewedSet = new Set<string>();
  if (isServiceRoleConfigured()) {
    const admin = createAdminSupabaseClient();
    const { data: existing, error: revErr } = await admin
      .from('product_reviews')
      .select('order_id')
      .eq('user_id', userId)
      .eq('product_id', productId)
      .in('order_id', orderIds);

    if (revErr && isMissingPhase4SchemaError(revErr, 'product_reviews')) {
      return [];
    }
    for (const r of existing ?? []) {
      reviewedSet.add(String(r.order_id));
    }
  }
  return orders.map((o) => ({
    orderId: String(o.id),
    orderNumber: String(o.order_number ?? ''),
    productId,
    alreadySubmitted: reviewedSet.has(String(o.id)),
  }));
}

export async function getAdminReviewsList(status?: string): Promise<{
  migrationPending: boolean;
  rows: AdminReviewRow[];
  error: string | null;
}> {
  noStore();
  const staff = await getVerifiedStaffContext();
  if (!staff || !staff.isAdmin || !isServiceRoleConfigured()) {
    return { migrationPending: false, rows: [], error: 'Admin access required.' };
  }

  const admin = createAdminSupabaseClient();
  let query = admin
    .from('product_reviews')
    .select(
      'id, product_id, order_id, rating, title, body, status, admin_notes, created_at, products(name)'
    )
    .order('created_at', { ascending: false })
    .limit(100);

  if (status && ['pending', 'approved', 'rejected'].includes(status)) {
    query = query.eq('status', status);
  }

  const { data, error } = await query;
  if (error) {
    return {
      migrationPending: isMissingPhase4SchemaError(error, 'product_reviews'),
      rows: [],
      error: isMissingPhase4SchemaError(error, 'product_reviews') ? null : error.message,
    };
  }

  return {
    migrationPending: false,
    error: null,
    rows: (data ?? []).map((r) => {
      const prod = Array.isArray(r.products) ? r.products[0] : r.products;
      return {
        id: String(r.id),
        productId: String(r.product_id),
        productName: prod?.name ? String(prod.name) : 'Catalog Part',
        orderId: String(r.order_id),
        rating: Number(r.rating),
        title: String(r.title ?? ''),
        body: String(r.body ?? ''),
        status: String(r.status ?? 'pending') as ReviewStatus,
        adminNotes: String(r.admin_notes ?? ''),
        createdAt: String(r.created_at ?? ''),
      };
    }),
  };
}
