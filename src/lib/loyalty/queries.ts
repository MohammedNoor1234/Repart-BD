import { unstable_noStore as noStore } from 'next/cache';
import { getVerifiedStaffContext } from '@/lib/auth/staff';
import { isMissingPhase4SchemaError } from '@/lib/preferences/validation';
import { createAdminSupabaseClient } from '@/lib/supabase/admin';
import { isServiceRoleConfigured, isSupabaseConfigured } from '@/lib/supabase/config';
import { createServerSupabaseClient } from '@/lib/supabase/server';

export interface LoyaltyAccountSummary {
  pointsBalance: number;
  lifetimeEarned: number;
  lifetimeRedeemed: number;
}

export interface LoyaltyLedgerRow {
  id: string;
  entryType: 'earn' | 'redeem' | 'reversal' | 'admin_adjustment';
  pointsDelta: number;
  bdtEquivalent: number;
  reason: string;
  orderId: string | null;
  createdAt: string;
}

export interface CustomerLoyaltyData {
  migrationPending: boolean;
  account: LoyaltyAccountSummary;
  ledger: LoyaltyLedgerRow[];
}

export async function getCustomerLoyaltyData(userId: string): Promise<CustomerLoyaltyData> {
  noStore();
  const empty: LoyaltyAccountSummary = {
    pointsBalance: 0,
    lifetimeEarned: 0,
    lifetimeRedeemed: 0,
  };
  if (!isSupabaseConfigured() || !userId) {
    return { migrationPending: false, account: empty, ledger: [] };
  }

  const supabase = await createServerSupabaseClient();
  const [accRes, ledRes] = await Promise.all([
    supabase
      .from('loyalty_accounts')
      .select('points_balance, lifetime_earned, lifetime_redeemed')
      .eq('user_id', userId)
      .maybeSingle(),
    supabase
      .from('loyalty_ledger')
      .select('id, entry_type, points_delta, bdt_equivalent, reason, order_id, created_at')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(30),
  ]);

  if (
    isMissingPhase4SchemaError(accRes.error, 'loyalty_accounts') ||
    isMissingPhase4SchemaError(ledRes.error, 'loyalty_ledger')
  ) {
    return { migrationPending: true, account: empty, ledger: [] };
  }

  return {
    migrationPending: false,
    account: accRes.data
      ? {
          pointsBalance: Number(accRes.data.points_balance ?? 0),
          lifetimeEarned: Number(accRes.data.lifetime_earned ?? 0),
          lifetimeRedeemed: Number(accRes.data.lifetime_redeemed ?? 0),
        }
      : empty,
    ledger: (ledRes.data ?? []).map((row) => ({
      id: String(row.id),
      entryType: String(row.entry_type) as LoyaltyLedgerRow['entryType'],
      pointsDelta: Number(row.points_delta),
      bdtEquivalent: Number(row.bdt_equivalent ?? 0),
      reason: String(row.reason ?? ''),
      orderId: row.order_id ? String(row.order_id) : null,
      createdAt: String(row.created_at ?? ''),
    })),
  };
}

export async function getAdminLoyaltyOverview(): Promise<{
  migrationPending: boolean;
  accountsCount: number;
  totalPointsOutstanding: number;
  recentLedger: (LoyaltyLedgerRow & { userId: string })[];
  error: string | null;
}> {
  noStore();
  const staff = await getVerifiedStaffContext();
  if (!staff || !staff.isAdmin || !isServiceRoleConfigured()) {
    return {
      migrationPending: false,
      accountsCount: 0,
      totalPointsOutstanding: 0,
      recentLedger: [],
      error: 'Admin access required.',
    };
  }

  const admin = createAdminSupabaseClient();
  const [accRes, ledRes] = await Promise.all([
    admin.from('loyalty_accounts').select('points_balance'),
    admin
      .from('loyalty_ledger')
      .select('id, user_id, entry_type, points_delta, bdt_equivalent, reason, order_id, created_at')
      .order('created_at', { ascending: false })
      .limit(50),
  ]);

  if (
    isMissingPhase4SchemaError(accRes.error, 'loyalty_accounts') ||
    isMissingPhase4SchemaError(ledRes.error, 'loyalty_ledger')
  ) {
    return {
      migrationPending: true,
      accountsCount: 0,
      totalPointsOutstanding: 0,
      recentLedger: [],
      error: null,
    };
  }

  const accounts = accRes.data ?? [];
  return {
    migrationPending: false,
    accountsCount: accounts.length,
    totalPointsOutstanding: accounts.reduce((s, r) => s + Number(r.points_balance ?? 0), 0),
    recentLedger: (ledRes.data ?? []).map((row) => ({
      id: String(row.id),
      userId: String(row.user_id),
      entryType: String(row.entry_type) as LoyaltyLedgerRow['entryType'],
      pointsDelta: Number(row.points_delta),
      bdtEquivalent: Number(row.bdt_equivalent ?? 0),
      reason: String(row.reason ?? ''),
      orderId: row.order_id ? String(row.order_id) : null,
      createdAt: String(row.created_at ?? ''),
    })),
    error: null,
  };
}
