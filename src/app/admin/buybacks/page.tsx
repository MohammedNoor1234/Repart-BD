import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowUpRight, Search } from 'lucide-react';
import { requireStaffUser } from '@/lib/auth/session';
import { getAdminBuybacks } from '@/lib/buyback/queries';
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

export default async function AdminBuybacksPage({ searchParams }: Props) {
  await requireStaffUser('/admin/buybacks');
  const params = await searchParams;
  const rows = await getAdminBuybacks({ q: params.q, status: params.status });

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3 border-b border-[#E8E3DC] pb-4">
        <div>
          <span className="font-mono text-[10.5px] uppercase tracking-[0.1em] text-[#A83D42]">
            Buyback Operations
          </span>
          <h1 className="mt-1 font-serif text-3xl text-[#171717]">Buyback Requests</h1>
        </div>
        <span className="font-mono text-xs text-[#77736F]">{rows.length} request(s)</span>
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
            className="w-full rounded-lg border border-[#E8E3DC] bg-[#F8F6F2]/40 py-2 pr-3 pl-9 text-xs text-[#171717] focus:border-[#A83D42] focus:bg-white focus:outline-none"
          />
        </div>
        <select
          name="status"
          defaultValue={params.status ?? ''}
          className="rounded-lg border border-[#E8E3DC] bg-white px-3 py-2 text-xs text-[#171717]"
        >
          <option value="">All Statuses</option>
          {STATUS_OPTIONS.map((s) => (
            <option key={s} value={s}>
              {BUYBACK_STATUS_LABELS[s]}
            </option>
          ))}
        </select>
        <button
          type="submit"
          className="rounded-lg bg-[#171717] px-4 py-2 text-xs font-medium text-[#F8F6F2] hover:bg-[#A83D42]"
        >
          Filter
        </button>
      </form>

      {/* Queue Table */}
      <div className="overflow-x-auto rounded-xl border border-[#E8E3DC] bg-white">
        {rows.length === 0 ? (
          <div className="p-10 text-center text-xs text-[#77736F]">
            No buyback requests match the current filter.
          </div>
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
                    <span className="inline-flex rounded-full border border-[#E8E3DC] bg-[#F8F6F2] px-2.5 py-0.5 font-mono text-[10px] font-medium text-[#171717]">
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
