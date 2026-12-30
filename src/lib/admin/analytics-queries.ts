import { unstable_noStore as noStore } from 'next/cache';
import { getVerifiedStaffContext } from '@/lib/auth/staff';
import { createAdminSupabaseClient } from '@/lib/supabase/admin';
import { isServiceRoleConfigured, isSupabaseConfigured } from '@/lib/supabase/config';
import {
  buildAdminAnalyticsSummary,
  getRangeStartIso,
  type AdminAnalyticsSummary,
  type AnalyticsRange,
} from './analytics';

const MAX_ROWS = 2000;

export interface AdminAnalyticsLoadResult {
  summary: AdminAnalyticsSummary | null;
  sectionErrors: string[];
  truncatedSections: string[];
  error: string | null;
}

/**
 * Loads non-PII aggregate source rows strictly for verified administrators.
 * Never selects customer names, phones, emails, addresses, or internal staff notes.
 * Never fabricates fallback metrics when a query fails.
 */
export async function getAdminAnalyticsData(
  range: AnalyticsRange
): Promise<AdminAnalyticsLoadResult> {
  noStore();
  if (!isSupabaseConfigured() || !isServiceRoleConfigured()) {
    return {
      summary: null,
      sectionErrors: [],
      truncatedSections: [],
      error: 'Analytics requires Supabase server configuration.',
    };
  }

  const staff = await getVerifiedStaffContext();
  if (!staff || !staff.isAdmin) {
    return {
      summary: null,
      sectionErrors: [],
      truncatedSections: [],
      error: 'Administrator privileges are required to view analytics.',
    };
  }

  const admin = createAdminSupabaseClient();
  const sinceIso = getRangeStartIso(range);

  const ordersQ = sinceIso
    ? admin.from('orders').select('id, status, total_bdt, created_at').gte('created_at', sinceIso).order('created_at', { ascending: false }).limit(MAX_ROWS)
    : admin.from('orders').select('id, status, total_bdt, created_at').order('created_at', { ascending: false }).limit(MAX_ROWS);
  const paymentsQ = sinceIso
    ? admin.from('payments').select('id, payable_type, status, amount_bdt, created_at').eq('payable_type', 'order').gte('created_at', sinceIso).order('created_at', { ascending: false }).limit(MAX_ROWS)
    : admin.from('payments').select('id, payable_type, status, amount_bdt, created_at').eq('payable_type', 'order').order('created_at', { ascending: false }).limit(MAX_ROWS);
  const buybacksQ = sinceIso
    ? admin.from('buyback_requests').select('id, status, expected_price_bdt, created_at').gte('created_at', sinceIso).order('created_at', { ascending: false }).limit(MAX_ROWS)
    : admin.from('buyback_requests').select('id, status, expected_price_bdt, created_at').order('created_at', { ascending: false }).limit(MAX_ROWS);
  const quotationsQ = sinceIso
    ? admin.from('quotations').select('id, stage, status, offered_amount_bdt, created_at').gte('created_at', sinceIso).order('created_at', { ascending: false }).limit(MAX_ROWS)
    : admin.from('quotations').select('id, stage, status, offered_amount_bdt, created_at').order('created_at', { ascending: false }).limit(MAX_ROWS);
  const repairsQ = sinceIso
    ? admin.from('repair_jobs').select('id, status, final_cost_bdt, estimated_cost_bdt, created_at').gte('created_at', sinceIso).order('created_at', { ascending: false }).limit(MAX_ROWS)
    : admin.from('repair_jobs').select('id, status, final_cost_bdt, estimated_cost_bdt, created_at').order('created_at', { ascending: false }).limit(MAX_ROWS);
  const productsQ = admin
    .from('products')
    .select('id, stock_qty, min_stock_threshold, status, price_bdt')
    .limit(MAX_ROWS);
  const movementsQ = sinceIso
    ? admin.from('inventory_movements').select('id, movement_type, quantity_delta, created_at').gte('created_at', sinceIso).order('created_at', { ascending: false }).limit(MAX_ROWS)
    : admin.from('inventory_movements').select('id, movement_type, quantity_delta, created_at').order('created_at', { ascending: false }).limit(MAX_ROWS);
  const recoveryQ = sinceIso
    ? admin.from('recovery_records').select('id, acquisition_cost_bdt, recovery_labor_cost_bdt, recovery_date').gte('recovery_date', sinceIso).order('recovery_date', { ascending: false }).limit(MAX_ROWS)
    : admin.from('recovery_records').select('id, acquisition_cost_bdt, recovery_labor_cost_bdt, recovery_date').order('recovery_date', { ascending: false }).limit(MAX_ROWS);
  const componentsQ = sinceIso
    ? admin.from('recovered_components').select('id, quantity, allocated_cost_bdt, added_to_inventory, created_at').gte('created_at', sinceIso).order('created_at', { ascending: false }).limit(MAX_ROWS)
    : admin.from('recovered_components').select('id, quantity, allocated_cost_bdt, added_to_inventory, created_at').order('created_at', { ascending: false }).limit(MAX_ROWS);

  const [
    ordersRes,
    paymentsRes,
    buybacksRes,
    quotationsRes,
    repairsRes,
    productsRes,
    movementsRes,
    recoveryRes,
    componentsRes,
  ] = await Promise.all([
    ordersQ,
    paymentsQ,
    buybacksQ,
    quotationsQ,
    repairsQ,
    productsQ,
    movementsQ,
    recoveryQ,
    componentsQ,
  ]);

  const sectionErrors: string[] = [];
  const truncatedSections: string[] = [];

  const check = (label: string, res: { data: unknown[] | null; error: { message: string } | null }) => {
    if (res.error) sectionErrors.push(`${label}: unable to load`);
    else if ((res.data?.length ?? 0) >= MAX_ROWS) truncatedSections.push(label);
  };

  check('Orders', ordersRes);
  check('Payments', paymentsRes);
  check('Buybacks', buybacksRes);
  check('Quotations', quotationsRes);
  check('Repairs', repairsRes);
  check('Inventory', productsRes);
  check('Inventory Movements', movementsRes);
  check('Recovery Records', recoveryRes);
  check('Recovered Components', componentsRes);

  const summary = buildAdminAnalyticsSummary(
    {
      orders: ordersRes.data ?? [],
      payments: paymentsRes.data ?? [],
      buybacks: buybacksRes.data ?? [],
      quotations: quotationsRes.data ?? [],
      repairs: repairsRes.data ?? [],
      products: productsRes.data ?? [],
      movements: movementsRes.data ?? [],
      recoveryRecords: recoveryRes.data ?? [],
      recoveredComponents: componentsRes.data ?? [],
    },
    range
  );

  return {
    summary,
    sectionErrors,
    truncatedSections,
    error: null,
  };
}
