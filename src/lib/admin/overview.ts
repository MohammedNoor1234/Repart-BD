import { unstable_noStore as noStore } from 'next/cache';
import { getVerifiedStaffContext } from '@/lib/auth/staff';
import { createAdminSupabaseClient } from '@/lib/supabase/admin';
import { isServiceRoleConfigured } from '@/lib/supabase/config';
import { createServerSupabaseClient } from '@/lib/supabase/server';

export interface OverviewPairStat {
  total: number | null;
  pending: number | null;
  error: string | null;
}

export interface OverviewCountStat {
  total: number | null;
  error: string | null;
}

export interface AdminOverviewStats {
  buybacks: OverviewPairStat;
  orders: OverviewPairStat;
  partners: OverviewPairStat;
  refunds: OverviewPairStat;
  products: OverviewCountStat;
  partRequests: OverviewCountStat;
  contactMessages: OverviewCountStat;
  errors: string[];
}

type StatusRow = { id?: string; status?: string | null };
type QueryResult = {
  data: StatusRow[] | null;
  count: number | null;
  error: { message?: string } | null;
};

function resolvePairStat(
  label: string,
  res: QueryResult,
  pendingStatuses: ReadonlySet<string>,
  errors: string[]
): OverviewPairStat {
  if (res.error || !Array.isArray(res.data)) {
    const msg = res.error?.message || `Unexpected empty response while reading ${label}.`;
    console.error(`Admin overview query failed for ${label}:`, msg);
    errors.push(`${label}: ${msg}`);
    return { total: null, pending: null, error: msg };
  }

  const total = typeof res.count === 'number' && Number.isFinite(res.count)
    ? res.count
    : res.data.length;
  const pending = res.data.filter(
    (row) => typeof row.status === 'string' && pendingStatuses.has(row.status)
  ).length;

  return { total, pending, error: null };
}

function resolveCountStat(
  label: string,
  res: QueryResult,
  errors: string[]
): OverviewCountStat {
  if (res.error || !Array.isArray(res.data)) {
    const msg = res.error?.message || `Unexpected empty response while reading ${label}.`;
    console.error(`Admin overview query failed for ${label}:`, msg);
    errors.push(`${label}: ${msg}`);
    return { total: null, error: msg };
  }

  const total = typeof res.count === 'number' && Number.isFinite(res.count)
    ? res.count
    : res.data.length;

  return { total, error: null };
}

const PENDING_BUYBACK_STATUSES = new Set(['submitted', 'under_review']);
const PENDING_ORDER_STATUSES = new Set(['pending_confirmation']);
const PENDING_PARTNER_STATUSES = new Set(['pending', 'under_review']);
const PENDING_REFUND_STATUSES = new Set(['requested', 'under_review']);

function failedAllStats(message: string): AdminOverviewStats {
  const pair: OverviewPairStat = { total: null, pending: null, error: message };
  const single: OverviewCountStat = { total: null, error: message };
  return {
    buybacks: pair,
    orders: pair,
    partners: pair,
    refunds: pair,
    products: single,
    partRequests: single,
    contactMessages: single,
    errors: [message],
  };
}

/**
 * Loads live KPI counts for `/admin` using standard HTTP GET row queries
 * (never `head: true`), matching how individual admin sections read data so a
 * missing `Content-Range` header or partial query failure can never be
 * silently converted into false zeros.
 */
export async function getAdminOverviewStats(): Promise<AdminOverviewStats> {
  noStore();

  const staff = await getVerifiedStaffContext();
  if (!staff) {
    return failedAllStats('Unauthorized: staff privileges required to view overview metrics.');
  }

  const supabase = await createServerSupabaseClient();
  // Match getAdminPartnerApplications(): migration 0005 restricts direct column SELECT
  // on partner_applications; read via service_role strictly after server-side staff check.
  const partnerClient = isServiceRoleConfigured() ? createAdminSupabaseClient() : supabase;

  const [
    buybacksRes,
    ordersRes,
    partnersRes,
    refundsRes,
    productsBaseRes,
    partRequestsRes,
    contactMessagesRes,
  ] = await Promise.all([
    supabase.from('buyback_requests').select('id, status', { count: 'exact' }),
    supabase.from('orders').select('id, status', { count: 'exact' }),
    partnerClient.from('partner_applications').select('id, status', { count: 'exact' }),
    supabase.from('refunds').select('id, status', { count: 'exact' }),
    supabase.from('products').select('id', { count: 'exact' }).is('deleted_at', null),
    supabase.from('part_requests').select('id', { count: 'exact' }),
    supabase.from('contact_messages').select('id', { count: 'exact' }),
  ]);

  let productsRes: QueryResult = productsBaseRes;
  if (
    productsBaseRes.error &&
    (productsBaseRes.error.code === '42703' ||
      /deleted_at/i.test(productsBaseRes.error.message ?? ''))
  ) {
    productsRes = await supabase.from('products').select('id', { count: 'exact' });
  }

  const errors: string[] = [];

  return {
    buybacks: resolvePairStat('Buyback Requests', buybacksRes, PENDING_BUYBACK_STATUSES, errors),
    orders: resolvePairStat('Orders', ordersRes, PENDING_ORDER_STATUSES, errors),
    partners: resolvePairStat(
      'Partner Applications',
      partnersRes,
      PENDING_PARTNER_STATUSES,
      errors
    ),
    refunds: resolvePairStat('Refund Claims', refundsRes, PENDING_REFUND_STATUSES, errors),
    products: resolveCountStat('Catalog Products', productsRes, errors),
    partRequests: resolveCountStat('Part Requests', partRequestsRes, errors),
    contactMessages: resolveCountStat('Contact Messages', contactMessagesRes, errors),
    errors,
  };
}
