import { unstable_noStore as noStore } from 'next/cache';
import { getVerifiedStaffContext } from '@/lib/auth/staff';
import { createAdminSupabaseClient } from '@/lib/supabase/admin';
import { isServiceRoleConfigured, isSupabaseConfigured } from '@/lib/supabase/config';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { summarizeSellerPayouts, type PayoutSummary } from './commission';
import { isMissingSellerSchemaError, type SellerStatus } from './validation';

export interface SellerApplicationSafe {
  id: string;
  userId: string;
  businessName: string;
  contactPerson: string;
  phone: string;
  businessAddress: string;
  businessType: string;
  status: SellerStatus;
  commissionRatePct: number;
  createdAt: string;
  updatedAt: string;
}

export interface AdminSellerRow extends SellerApplicationSafe {
  adminNotes: string;
  reviewedBy: string | null;
}

export interface SellerProductRow {
  id: string;
  sku: string;
  name: string;
  priceBdt: number;
  stockQty: number;
  status: string;
  approvalStatus: string;
  conditionGrade?: string;
  testStatus?: string;
  shortDescription?: string;
  createdAt: string;
}

export interface SellerPayoutRow {
  id: string;
  sellerId: string;
  orderId: string | null;
  grossAmountBdt: number;
  commissionRatePct: number;
  commissionBdt: number;
  netEarningBdt: number;
  status: 'pending' | 'approved' | 'paid' | 'held';
  referenceNote: string;
  paidAt: string | null;
  createdAt: string;
}

export interface SellerSalesPerformance {
  totalUnitsSold: number;
  grossMerchandiseBdt: number;
  deliveredUnits: number;
  pendingUnits: number;
  cancelledUnits: number;
}

export interface SellerDashboardData {
  configured: boolean;
  migrationPending: boolean;
  error: string | null;
  seller: SellerApplicationSafe | null;
  products: SellerProductRow[];
  payouts: SellerPayoutRow[];
  payoutSummary: PayoutSummary;
  salesPerformance: SellerSalesPerformance;
  categories: { id: string; name: string }[];
}

export async function getCustomerSellerDashboard(
  userId: string
): Promise<SellerDashboardData> {
  noStore();
  const emptySummary = summarizeSellerPayouts([]);
  const emptySales: SellerSalesPerformance = {
    totalUnitsSold: 0,
    grossMerchandiseBdt: 0,
    deliveredUnits: 0,
    pendingUnits: 0,
    cancelledUnits: 0,
  };
  if (!isSupabaseConfigured()) {
    return {
      configured: false,
      migrationPending: false,
      error: null,
      seller: null,
      products: [],
      payouts: [],
      payoutSummary: emptySummary,
      salesPerformance: emptySales,
      categories: [],
    };
  }

  const supabase = await createServerSupabaseClient();
  // Explicitly select only non-internal columns (admin_notes & reviewed_by stay hidden).
  const { data: sellerRow, error: sellerErr } = await supabase
    .from('seller_applications')
    .select(
      'id, user_id, business_name, contact_person, phone, business_address, business_type, status, commission_rate_pct, created_at, updated_at'
    )
    .eq('user_id', userId)
    .maybeSingle();

  if (sellerErr) {
    return {
      configured: true,
      migrationPending: isMissingSellerSchemaError(sellerErr),
      error: isMissingSellerSchemaError(sellerErr) ? null : sellerErr.message,
      seller: null,
      products: [],
      payouts: [],
      payoutSummary: emptySummary,
      salesPerformance: emptySales,
      categories: [],
    };
  }

  const { data: cats } = await supabase
    .from('product_categories')
    .select('id, name')
    .eq('is_active', true)
    .order('name', { ascending: true });

  if (!sellerRow) {
    return {
      configured: true,
      migrationPending: false,
      error: null,
      seller: null,
      products: [],
      payouts: [],
      payoutSummary: emptySummary,
      salesPerformance: emptySales,
      categories: (cats ?? []).map((c) => ({ id: String(c.id), name: String(c.name) })),
    };
  }

  const seller: SellerApplicationSafe = {
    id: String(sellerRow.id),
    userId: String(sellerRow.user_id),
    businessName: String(sellerRow.business_name ?? ''),
    contactPerson: String(sellerRow.contact_person ?? ''),
    phone: String(sellerRow.phone ?? ''),
    businessAddress: String(sellerRow.business_address ?? ''),
    businessType: String(sellerRow.business_type ?? ''),
    status: String(sellerRow.status ?? 'pending') as SellerStatus,
    commissionRatePct: Number(sellerRow.commission_rate_pct ?? 10),
    createdAt: String(sellerRow.created_at ?? ''),
    updatedAt: String(sellerRow.updated_at ?? ''),
  };

  const [prodRes, payRes] = await Promise.all([
    supabase
      .from('products')
      .select('id, sku, name, price_bdt, stock_qty, status, approval_status, condition_grade, test_status, short_description, created_at')
      .eq('seller_id', seller.id)
      .order('created_at', { ascending: false })
      .limit(100),
    supabase
      .from('seller_payouts')
      .select(
        'id, seller_id, order_id, gross_amount_bdt, commission_rate_pct, commission_bdt, net_earning_bdt, status, reference_note, paid_at, created_at'
      )
      .eq('seller_id', seller.id)
      .order('created_at', { ascending: false })
      .limit(100),
  ]);

  const payouts: SellerPayoutRow[] = (payRes.data ?? []).map((p) => ({
    id: String(p.id),
    sellerId: String(p.seller_id),
    orderId: p.order_id ? String(p.order_id) : null,
    grossAmountBdt: Number(p.gross_amount_bdt ?? 0),
    commissionRatePct: Number(p.commission_rate_pct ?? 10),
    commissionBdt: Number(p.commission_bdt ?? 0),
    netEarningBdt: Number(p.net_earning_bdt ?? 0),
    status: String(p.status ?? 'pending') as SellerPayoutRow['status'],
    referenceNote: String(p.reference_note ?? ''),
    paidAt: p.paid_at ? String(p.paid_at) : null,
    createdAt: String(p.created_at ?? ''),
  }));

  const sellerProductIds = (prodRes.data ?? []).map((p) => String(p.id));
  const salesPerformance: SellerSalesPerformance = { ...emptySales };

  // Aggregate PII-free seller sales strictly for this verified seller's own product IDs.
  if (sellerProductIds.length > 0 && isServiceRoleConfigured()) {
    const admin = createAdminSupabaseClient();
    const { data: itemsData } = await admin
      .from('order_items')
      .select('quantity, line_total_bdt, orders!inner(status)')
      .in('product_id', sellerProductIds)
      .limit(1000);

    for (const row of itemsData ?? []) {
      const ord = Array.isArray(row.orders) ? row.orders[0] : row.orders;
      const ordStatus = String(ord?.status ?? '');
      const qty = Number(row.quantity ?? 0);
      const lineTotal = Number(row.line_total_bdt ?? 0);
      if (ordStatus === 'cancelled' || ordStatus === 'refunded') {
        salesPerformance.cancelledUnits += qty;
        continue;
      }
      salesPerformance.totalUnitsSold += qty;
      salesPerformance.grossMerchandiseBdt =
        Math.round((salesPerformance.grossMerchandiseBdt + lineTotal) * 100) / 100;
      if (ordStatus === 'delivered') {
        salesPerformance.deliveredUnits += qty;
      } else {
        salesPerformance.pendingUnits += qty;
      }
    }
  }

  return {
    configured: true,
    migrationPending: false,
    error: null,
    seller,
    products: (prodRes.data ?? []).map((p) => ({
      id: String(p.id),
      sku: String(p.sku ?? ''),
      name: String(p.name ?? ''),
      priceBdt: Number(p.price_bdt ?? 0),
      stockQty: Number(p.stock_qty ?? 0),
      status: String(p.status ?? 'draft'),
      approvalStatus: String(p.approval_status ?? 'pending_review'),
      conditionGrade: p.condition_grade ? String(p.condition_grade) : 'B',
      testStatus: p.test_status ? String(p.test_status) : 'tested_working',
      shortDescription: String(p.short_description ?? ''),
      createdAt: String(p.created_at ?? ''),
    })),
    payouts,
    payoutSummary: summarizeSellerPayouts(payouts),
    salesPerformance,
    categories: (cats ?? []).map((c) => ({ id: String(c.id), name: String(c.name) })),
  };
}

export async function getAdminSellersList(filters: { status?: string }): Promise<{
  migrationPending: boolean;
  rows: AdminSellerRow[];
  error: string | null;
}> {
  noStore();
  const staff = await getVerifiedStaffContext();
  if (!staff || !staff.isAdmin || !isServiceRoleConfigured()) {
    return { migrationPending: false, rows: [], error: 'Admin access required.' };
  }

  const admin = createAdminSupabaseClient();
  let query = admin
    .from('seller_applications')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(100);
  if (filters.status) {
    query = query.eq('status', filters.status);
  }
  const { data, error } = await query;
  if (error) {
    return {
      migrationPending: isMissingSellerSchemaError(error),
      rows: [],
      error: isMissingSellerSchemaError(error) ? null : error.message,
    };
  }

  return {
    migrationPending: false,
    error: null,
    rows: (data ?? []).map((r) => ({
      id: String(r.id),
      userId: String(r.user_id),
      businessName: String(r.business_name ?? ''),
      contactPerson: String(r.contact_person ?? ''),
      phone: String(r.phone ?? ''),
      businessAddress: String(r.business_address ?? ''),
      businessType: String(r.business_type ?? ''),
      status: String(r.status ?? 'pending') as SellerStatus,
      commissionRatePct: Number(r.commission_rate_pct ?? 10),
      adminNotes: String(r.admin_notes ?? ''),
      reviewedBy: r.reviewed_by ? String(r.reviewed_by) : null,
      createdAt: String(r.created_at ?? ''),
      updatedAt: String(r.updated_at ?? ''),
    })),
  };
}

export async function getAdminSellerDetail(sellerId: string): Promise<{
  migrationPending: boolean;
  seller: AdminSellerRow | null;
  products: SellerProductRow[];
  payouts: SellerPayoutRow[];
  payoutSummary: PayoutSummary;
  error: string | null;
}> {
  noStore();
  const emptySummary = summarizeSellerPayouts([]);
  const staff = await getVerifiedStaffContext();
  if (!staff || !staff.isAdmin || !isServiceRoleConfigured() || !/^[0-9a-f-]{36}$/i.test(sellerId)) {
    return {
      migrationPending: false,
      seller: null,
      products: [],
      payouts: [],
      payoutSummary: emptySummary,
      error: null,
    };
  }

  const admin = createAdminSupabaseClient();
  const { data: r, error } = await admin
    .from('seller_applications')
    .select('*')
    .eq('id', sellerId)
    .maybeSingle();

  if (error) {
    return {
      migrationPending: isMissingSellerSchemaError(error),
      seller: null,
      products: [],
      payouts: [],
      payoutSummary: emptySummary,
      error: isMissingSellerSchemaError(error) ? null : error.message,
    };
  }
  if (!r) {
    return {
      migrationPending: false,
      seller: null,
      products: [],
      payouts: [],
      payoutSummary: emptySummary,
      error: null,
    };
  }

  const [prodRes, payRes] = await Promise.all([
    admin
      .from('products')
      .select('id, sku, name, price_bdt, stock_qty, status, approval_status, condition_grade, test_status, short_description, created_at')
      .eq('seller_id', sellerId)
      .order('created_at', { ascending: false }),
    admin
      .from('seller_payouts')
      .select('*')
      .eq('seller_id', sellerId)
      .order('created_at', { ascending: false }),
  ]);

  const payouts: SellerPayoutRow[] = (payRes.data ?? []).map((p) => ({
    id: String(p.id),
    sellerId: String(p.seller_id),
    orderId: p.order_id ? String(p.order_id) : null,
    grossAmountBdt: Number(p.gross_amount_bdt ?? 0),
    commissionRatePct: Number(p.commission_rate_pct ?? 10),
    commissionBdt: Number(p.commission_bdt ?? 0),
    netEarningBdt: Number(p.net_earning_bdt ?? 0),
    status: String(p.status ?? 'pending') as SellerPayoutRow['status'],
    referenceNote: String(p.reference_note ?? ''),
    paidAt: p.paid_at ? String(p.paid_at) : null,
    createdAt: String(p.created_at ?? ''),
  }));

  return {
    migrationPending: false,
    error: null,
    seller: {
      id: String(r.id),
      userId: String(r.user_id),
      businessName: String(r.business_name ?? ''),
      contactPerson: String(r.contact_person ?? ''),
      phone: String(r.phone ?? ''),
      businessAddress: String(r.business_address ?? ''),
      businessType: String(r.business_type ?? ''),
      status: String(r.status ?? 'pending') as SellerStatus,
      commissionRatePct: Number(r.commission_rate_pct ?? 10),
      adminNotes: String(r.admin_notes ?? ''),
      reviewedBy: r.reviewed_by ? String(r.reviewed_by) : null,
      createdAt: String(r.created_at ?? ''),
      updatedAt: String(r.updated_at ?? ''),
    },
    products: (prodRes.data ?? []).map((p) => ({
      id: String(p.id),
      sku: String(p.sku ?? ''),
      name: String(p.name ?? ''),
      priceBdt: Number(p.price_bdt ?? 0),
      stockQty: Number(p.stock_qty ?? 0),
      status: String(p.status ?? 'draft'),
      approvalStatus: String(p.approval_status ?? 'pending_review'),
      conditionGrade: p.condition_grade ? String(p.condition_grade) : 'B',
      testStatus: p.test_status ? String(p.test_status) : 'tested_working',
      shortDescription: String(p.short_description ?? ''),
      createdAt: String(p.created_at ?? ''),
    })),
    payouts,
    payoutSummary: summarizeSellerPayouts(payouts),
  };
}

/**
 * Counts active & completed repair_jobs per approved repair partner (for /admin/partners workload).
 */
export async function getPartnerRepairWorkload(): Promise<
  Record<string, { active: number; completed: number }>
> {
  noStore();
  if (!isSupabaseConfigured() || !isServiceRoleConfigured()) return {};
  const staff = await getVerifiedStaffContext();
  if (!staff) return {};

  const admin = createAdminSupabaseClient();
  const { data, error } = await admin
    .from('repair_jobs')
    .select('partner_application_id, status')
    .not('partner_application_id', 'is', null)
    .limit(500);

  if (error || !Array.isArray(data)) return {};
  const result: Record<string, { active: number; completed: number }> = {};
  for (const row of data) {
    const pid = String(row.partner_application_id ?? '');
    if (!pid) continue;
    if (!result[pid]) result[pid] = { active: 0, completed: 0 };
    if (row.status === 'completed') result[pid].completed += 1;
    else if (row.status !== 'cancelled' && row.status !== 'rejected') result[pid].active += 1;
  }
  return result;
}
