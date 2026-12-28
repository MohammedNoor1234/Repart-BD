import type { Metadata } from 'next';
import Link from 'next/link';
import { AdminEmptyRow } from '@/components/admin/AdminEmptyRow';
import { AdminPageHeader } from '@/components/admin/AdminPageHeader';
import { requireStaffUser } from '@/lib/auth/session';
import { getAdminRefunds } from '@/lib/orders/queries';
import { AdminRefundDecisionCard } from '@/components/admin/AdminRefundDecisionCard';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Refunds Management | Admin',
};

export default async function AdminRefundsPage() {
  const auth = await requireStaffUser('/admin/refunds');
  const refunds = await getAdminRefunds();
  const pendingCount = refunds.filter(
    (r) => r.status === 'requested' || r.status === 'under_review'
  ).length;
  const refundedCount = refunds.filter((r) => r.status === 'refunded').length;

  return (
    <div className="space-y-5">
      <AdminPageHeader
        eyebrow="Returns & Eligibility"
        title="Refunds Management"
        subtitle="Paid-balance eligibility and settlement rules are enforced in PostgreSQL (migrations 0004 & 0007)."
        count={refunds.length}
        countLabel="claim"
        actions={
          <Link
            href="/admin/orders"
            className="rounded-lg border border-[#E8E3DC] bg-white px-3.5 py-2 text-xs font-medium text-[#171717] hover:border-[#171717]"
          >
            View Orders
          </Link>
        }
      />

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-[#E8E3DC] bg-white px-4 py-3">
          <span className="font-mono text-[10px] uppercase tracking-[0.06em] text-[#77736F]">
            Total Claims
          </span>
          <span className="mt-1 block font-mono text-2xl font-semibold text-[#171717]">
            {refunds.length}
          </span>
        </div>
        <div className="rounded-xl border border-[#E8E3DC] bg-white px-4 py-3">
          <span className="font-mono text-[10px] uppercase tracking-[0.06em] text-[#77736F]">
            Awaiting Review
          </span>
          <span
            className={`mt-1 block font-mono text-2xl font-semibold ${
              pendingCount > 0 ? 'text-[#A83D42]' : 'text-[#171717]'
            }`}
          >
            {pendingCount}
          </span>
        </div>
        <div className="rounded-xl border border-[#E8E3DC] bg-white px-4 py-3">
          <span className="font-mono text-[10px] uppercase tracking-[0.06em] text-[#77736F]">
            Settled / Refunded
          </span>
          <span className="mt-1 block font-mono text-2xl font-semibold text-[#2F4430]">
            {refundedCount}
          </span>
        </div>
      </div>

      {refunds.length === 0 ? (
        <div className="rounded-xl border border-[#E8E3DC] bg-white">
          <AdminEmptyRow
            title="No refund claims submitted yet"
            description="Customers can request refunds only against orders with verified Paid balances."
            actionHref="/admin/orders"
            actionLabel="Open Orders"
          />
        </div>
      ) : (
        <div className="space-y-3">
          {refunds.map((r) => (
            <AdminRefundDecisionCard key={r.id} refund={r} isAdmin={auth.isAdmin} />
          ))}
        </div>
      )}
    </div>
  );
}
