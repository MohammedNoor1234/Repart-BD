import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowUpRight, Search } from 'lucide-react';
import { AdminEmptyRow } from '@/components/admin/AdminEmptyRow';
import { AdminPageHeader } from '@/components/admin/AdminPageHeader';
import { requireStaffUser } from '@/lib/auth/session';
import { getAdminBuybacks } from '@/lib/buyback/queries';
import { getBuybackBadgeTone, getToneBadgeClasses } from '@/lib/domain/customer-guidance';
import { BUYBACK_STATUS_LABELS } from '@/lib/domain/status';
import { formatBdt } from '@/lib/domain/pricing';
import type { BuybackStatus } from '@/types/domain';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Buyback Requests | Admin',
};

interface Props {
  searchParams: Promise<{ q?: string; status?: string }>;
}

const STATUS_OPTIONS = Object.keys(BUYBACK_STATUS_LABELS) as BuybackStatus[];
const QUICK_FILTERS: { label: string; status?: BuybackStatus }[] = [
  { label: 'All' },
  { label: 'Submitted', status: 'submitted' },
  { label: 'Received', status: 'received' },
  { label: 'Inspecting', status: 'inspecting' },
  { label: 'Final Offered', status: 'final_offered' },
  { label: 'Paid', status: 'paid' },
];

export default async function AdminBuybacksPage({ searchParams }: Props) {
  await requireStaffUser('/admin/buybacks');
  const params = await searchParams;
  const rows = await getAdminBuybacks({ q: params.q, status: params.status });
  const hasFilters = Boolean(params.q || params.status);

  return (
    <div className="space-y-5">
      <AdminPageHeader
        eyebrow="Buyback Operations"
        title="Buyback Requests"
        subtitle="Review intake submissions, record hub receipts, log inspections, and send post-inspection offers."
        count={rows.length}
        countLabel="request"
        actions={
          <Link
            href="/admin/buybacks/intelligence"
            className="rounded-lg border border-[#E8E3DC] bg-white px-3.5 py-2 text-xs font-medium text-[#171717] hover:border-[#A83D42] hover:text-[#A83D42]"
          >
            Intelligence &amp; Repairs
          </Link>
        }
      />

      {/* Quick status tabs */}
      <div className="flex flex-wrap gap-1.5">
        {QUICK_FILTERS.map((f) => {
          const active = (params.status ?? '') === (f.status ?? '');
          const href = f.status
            ? `/admin/buybacks?status=${encodeURIComponent(f.status)}${
                params.q ? `&q=${encodeURIComponent(params.q)}` : ''
              }`
            : params.q
              ? `/admin/buybacks?q=${encodeURIComponent(params.q)}`
              : '/admin/buybacks';

          return (
            <Link
              key={f.label}
              href={href}
              className={`rounded-full border px-3 py-1 text-[11px] font-medium transition-colors ${
                active
                  ? 'border-[#171717] bg-[#171717] text-[#F8F6F2]'
                  : 'border-[#E8E3DC] bg-white text-[#77736F] hover:border-[#A83D42] hover:text-[#171717]'
              }`}
            >
              {f.label}
            </Link>
          );
        })}
      </div>

      {/* Search & Status Filter */}
      <form
        method="GET"
        action="/admin/buybacks"
        className="flex flex-col gap-2.5 rounded-xl border border-[#E8E3DC] bg-white p-3.5 sm:flex-row"
      >
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-[#77736F]" />
          <input
            type="search"
            name="q"
            defaultValue={params.q ?? ''}
            placeholder="Search RPB reference, brand, model, or phone..."
            aria-label="Search buyback requests"
            className="w-full rounded-lg border border-[#E8E3DC] bg-[#F8F6F2]/40 py-2 pr-3 pl-9 text-xs text-[#171717] focus:border-[#A83D42] focus:bg-white focus:outline-none"
          />
        </div>
        <select
          name="status"
          defaultValue={params.status ?? ''}
          aria-label="Filter buybacks by status"
          className="rounded-lg border border-[#E8E3DC] bg-white px-3 py-2 text-xs text-[#171717]"
        >
          <option value="">All Statuses</option>
          {STATUS_OPTIONS.map((s) => (
            <option key={s} value={s}>
              {BUYBACK_STATUS_LABELS[s]}
            </option>
          ))}
        </select>
        <div className="flex gap-1.5">
          <button
            type="submit"
            className="flex-1 rounded-lg bg-[#171717] px-4 py-2 text-xs font-medium text-[#F8F6F2] hover:bg-[#A83D42] sm:flex-none"
          >
            Filter
          </button>
          {hasFilters && (
            <Link
              href="/admin/buybacks"
              className="rounded-lg border border-[#E8E3DC] px-3 py-2 text-xs text-[#77736F] hover:text-[#171717]"
            >
              Reset
            </Link>
          )}
        </div>
      </form>

      {/* Queue Table */}
      <div className="overflow-x-auto rounded-xl border border-[#E8E3DC] bg-white">
        {rows.length === 0 ? (
          <AdminEmptyRow
            title="No buyback requests found"
            description="No submissions match the selected status or search query."
            resetHref={hasFilters ? '/admin/buybacks' : undefined}
          />
        ) : (
          <table className="w-full min-w-[760px] text-left text-xs">
            <thead className="border-b border-[#E8E3DC] bg-[#F8F6F2] font-mono text-[10px] uppercase tracking-[0.06em] text-[#77736F]">
              <tr>
                <th className="px-4 py-3">Reference</th>
                <th className="px-4 py-3">Device</th>
                <th className="px-4 py-3">Customer</th>
                <th className="px-4 py-3">Expected / Quote</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E8E3DC]">
              {rows.map((r) => (
                <tr key={r.id} className="hover:bg-[#F8F6F2]/50">
                  <td className="px-4 py-3 font-mono font-semibold text-[#171717]">
                    {r.referenceCode}
                  </td>
                  <td className="px-4 py-3">
                    <p className="font-medium text-[#171717]">
                      {r.brandName} {r.modelName}
                    </p>
                    <p className="max-w-xs truncate text-[11px] text-[#77736F]">
                      {r.conditionSummary}
                    </p>
                  </td>
                  <td className="px-4 py-3">
                    <p className="text-[#171717]">{r.contactName}</p>
                    <p className="font-mono text-[10.5px] text-[#77736F]">{r.contactPhone}</p>
                  </td>
                  <td className="px-4 py-3 font-mono">
                    {r.latestOfferBdt !== null ? (
                      <span className="text-[#2F4430]">
                        {formatBdt(r.latestOfferBdt)}{' '}
                        <span className="text-[10px] text-[#77736F]">({r.latestOfferStage})</span>
                      </span>
                    ) : r.expectedPriceBdt !== null ? (
                      <span className="text-[#77736F]">{formatBdt(r.expectedPriceBdt)}</span>
                    ) : (
                      <span className="text-[#77736F]">—</span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`inline-flex rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-medium ${getToneBadgeClasses(
                        getBuybackBadgeTone(r.status)
                      )}`}
                    >
                      {BUYBACK_STATUS_LABELS[r.status] ?? r.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 font-mono text-[10.5px] text-[#77736F]">
                    {new Date(r.createdAt).toLocaleDateString('en-BD')}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <Link
                      href={`/admin/buybacks/${r.id}`}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#E8E3DC] bg-white px-2.5 py-1 font-medium text-[#171717] hover:border-[#A83D42] hover:text-[#A83D42]"
                    >
                      <span>Open</span>
                      <ArrowUpRight className="h-3 w-3" />
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
