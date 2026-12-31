import type { Metadata } from 'next';
import Link from 'next/link';
import { AdminDisputesClient } from '@/components/admin/AdminDisputesClient';
import { requireAdminUser } from '@/lib/auth/session';
import { getAdminDisputesList } from '@/lib/disputes/queries';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Disputes & Exceptions | Admin',
};

export default async function AdminDisputesPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  await requireAdminUser('/admin/disputes');
  const params = await searchParams;
  const activeStatus = params.status ?? '';
  const result = await getAdminDisputesList(activeStatus || undefined);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="font-mono text-[10.5px] uppercase tracking-[0.12em] text-[#A83D42]">
            Operations Console
          </span>
          <h2 className="mt-1 font-serif text-3xl text-[#171717]">Disputes &amp; Exceptions</h2>
          <p className="mt-1 text-xs text-[#77736F]">
            Escalate and resolve delivery issues, payment mismatches, buyback disputes, and repair
            quality cases with redacted audit logs.
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {[
            { key: '', label: 'All' },
            { key: 'open', label: 'Open' },
            { key: 'investigating', label: 'Investigating' },
            { key: 'resolved', label: 'Resolved' },
            { key: 'dismissed', label: 'Dismissed' },
          ].map((tab) => (
            <Link
              key={tab.key || 'all'}
              href={tab.key ? `/admin/disputes?status=${tab.key}` : '/admin/disputes'}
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
          Apply draft migration <code>0014_phase4_expansion.sql</code> in Staging first to activate
          operational dispute escalation tracking.
        </div>
      ) : result.error ? (
        <div className="rounded-2xl border border-[#A83D42]/35 bg-[#A83D42]/[0.06] p-5 text-xs text-[#8E2F34]">
          {result.error}
        </div>
      ) : (
        <AdminDisputesClient rows={result.rows} />
      )}
    </div>
  );
}
