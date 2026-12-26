import type { Metadata } from 'next';
import Link from 'next/link';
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

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3 border-b border-[#E8E3DC] pb-4">
        <div>
          <span className="font-mono text-[10.5px] uppercase tracking-[0.1em] text-[#A83D42]">
            Returns &amp; Eligibility
          </span>
          <h1 className="mt-1 font-serif text-3xl text-[#171717]">Refunds Management</h1>
        </div>
        <Link
          href="/admin/orders"
          className="rounded-lg border border-[#E8E3DC] bg-white px-3.5 py-2 text-xs font-medium text-[#171717] hover:border-[#171717]"
        >
          View Orders
        </Link>
      </div>

      {refunds.length === 0 ? (
        <div className="rounded-xl border border-[#E8E3DC] bg-white p-10 text-center text-xs text-[#77736F]">
          No refund claims submitted yet. Eligibility caps and paid-balance checks are enforced in PostgreSQL (`0004` &amp; `0007`).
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
