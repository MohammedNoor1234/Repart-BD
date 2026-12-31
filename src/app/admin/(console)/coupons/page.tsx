import type { Metadata } from 'next';
import { AdminCouponsClient } from '@/components/admin/AdminCouponsClient';
import { requireAdminUser } from '@/lib/auth/session';
import { getAdminCouponsList } from '@/lib/coupons/queries';
import { getAdminLoyaltyOverview } from '@/lib/loyalty/queries';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Coupons & Loyalty | Admin',
};

export default async function AdminCouponsPage() {
  await requireAdminUser('/admin/coupons');
  const [couponsRes, loyaltyRes] = await Promise.all([
    getAdminCouponsList(),
    getAdminLoyaltyOverview(),
  ]);

  const migrationPending = couponsRes.migrationPending || loyaltyRes.migrationPending;

  return (
    <div className="space-y-6">
      <div>
        <span className="font-mono text-[10.5px] uppercase tracking-[0.12em] text-[#A83D42]">
          Marketplace Growth
        </span>
        <h2 className="mt-1 font-serif text-3xl text-[#171717]">Coupons &amp; Loyalty Ledger</h2>
        <p className="mt-1 text-xs text-[#77736F]">
          Promo codes are locked atomically at checkout with quota and per-user caps. Loyalty earns
          1 pt / 100 BDT once delivered &amp; paid (1 pt = BDT 1, max 25% cap, reversed on refund).
        </p>
      </div>

      {migrationPending ? (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5 text-xs text-amber-900">
          Apply draft migration <code>0014_phase4_expansion.sql</code> in Staging first to activate
          promo codes and the immutable loyalty ledger.
        </div>
      ) : (
        <AdminCouponsClient
          coupons={couponsRes.rows}
          loyaltySummary={{
            accountsCount: loyaltyRes.accountsCount,
            totalPointsOutstanding: loyaltyRes.totalPointsOutstanding,
          }}
          recentLedger={loyaltyRes.recentLedger}
        />
      )}
    </div>
  );
}
