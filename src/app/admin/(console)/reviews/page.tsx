import type { Metadata } from 'next';
import Link from 'next/link';
import { AdminReviewsClient } from '@/components/admin/AdminReviewsClient';
import { requireAdminUser } from '@/lib/auth/session';
import { getAdminReviewsList } from '@/lib/reviews/queries';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Product Reviews Moderation | Admin',
};

export default async function AdminReviewsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  await requireAdminUser('/admin/reviews');
  const params = await searchParams;
  const activeStatus = params.status ?? '';
  const result = await getAdminReviewsList(activeStatus || undefined);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="font-mono text-[10.5px] uppercase tracking-[0.12em] text-[#A83D42]">
            Marketplace Trust
          </span>
          <h2 className="mt-1 font-serif text-3xl text-[#171717]">Verified Reviews Moderation</h2>
          <p className="mt-1 text-xs text-[#77736F]">
            Only customers with delivered orders containing the part can submit reviews. Internal
            notes are stored privately and redacted from audit logs.
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {[
            { key: '', label: 'All' },
            { key: 'pending', label: 'Pending' },
            { key: 'approved', label: 'Approved' },
            { key: 'rejected', label: 'Rejected' },
          ].map((tab) => (
            <Link
              key={tab.key || 'all'}
              href={tab.key ? `/admin/reviews?status=${tab.key}` : '/admin/reviews'}
              className={`rounded-full px-3 py-1.5 text-xs font-medium ${
                activeStatus === tab.key
                  ? 'bg-[#171717] text-[#F8F6F2]'
                  : 'border border-[#E8E3DC] bg-white text-[#77736F] hover:text-[#171717]'
              }`}
            >
              {tab.label}
            </Link>
          ))}
        </div>
      </div>

      {result.migrationPending ? (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5 text-xs text-amber-900">
          Apply draft migration <code>0014_phase4_expansion.sql</code> in Staging first to enable
          verified product review storage and moderation.
        </div>
      ) : result.error ? (
        <div className="rounded-2xl border border-[#A83D42]/35 bg-[#A83D42]/[0.06] p-5 text-xs text-[#8E2F34]">
          {result.error}
        </div>
      ) : (
        <AdminReviewsClient rows={result.rows} />
      )}
    </div>
  );
}
