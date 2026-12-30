import type { Metadata } from 'next';
import Link from 'next/link';
import { AlertCircle, Search } from 'lucide-react';
import { AdminEmptyRow } from '@/components/admin/AdminEmptyRow';
import { AdminPageHeader } from '@/components/admin/AdminPageHeader';
import { AdminPartRequestCard } from '@/components/admin/AdminPartRequestCard';
import { requireStaffUser } from '@/lib/auth/session';
import { getAdminPartRequests } from '@/lib/support/queries';
import {
  PART_REQUEST_STATUS_LABELS,
  PART_REQUEST_STATUS_VALUES,
} from '@/lib/support/validation';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export const metadata: Metadata = {
  title: 'Part Requests | Admin',
};

interface Props {
  searchParams: Promise<{ q?: string; status?: string }>;
}

export default async function AdminPartRequestsPage({ searchParams }: Props) {
  await requireStaffUser('/admin/part-requests');
  const params = await searchParams;
  const result = await getAdminPartRequests({ q: params.q, status: params.status });
  const hasFilters = Boolean(params.q || params.status);

  return (
    <div className="space-y-5">
      <AdminPageHeader
        eyebrow="Part Sourcing"
        title="Part Requests"
        subtitle="Manage customer requests for unavailable spare parts. Status updates notify linked customer accounts automatically."
        count={result.error ? undefined : result.rows.length}
        countLabel="request"
      />

      <div className="flex flex-wrap gap-1.5">
        <Link
          href={
            params.q
              ? `/admin/part-requests?q=${encodeURIComponent(params.q)}`
              : '/admin/part-requests'
          }
          className={`rounded-full border px-3 py-1 text-[11px] font-medium transition-colors ${
            !params.status
              ? 'border-[#171717] bg-[#171717] text-[#F8F6F2]'
              : 'border-[#E8E3DC] bg-white text-[#77736F] hover:border-[#A83D42] hover:text-[#171717]'
          }`}
        >
          All
        </Link>
        {PART_REQUEST_STATUS_VALUES.map((s) => {
          const active = params.status === s;
          const href = `/admin/part-requests?status=${encodeURIComponent(s)}${
            params.q ? `&q=${encodeURIComponent(params.q)}` : ''
          }`;
          return (
            <Link
              key={s}
              href={href}
              className={`rounded-full border px-3 py-1 text-[11px] font-medium transition-colors ${
                active
                  ? 'border-[#171717] bg-[#171717] text-[#F8F6F2]'
                  : 'border-[#E8E3DC] bg-white text-[#77736F] hover:border-[#A83D42] hover:text-[#171717]'
              }`}
            >
              {PART_REQUEST_STATUS_LABELS[s]}
            </Link>
          );
        })}
      </div>

      <form
        method="GET"
        action="/admin/part-requests"
        className="flex flex-col gap-2.5 rounded-2xl border border-[#E8E3DC] bg-white p-3.5 sm:flex-row"
      >
        {params.status && <input type="hidden" name="status" value={params.status} />}
        <div className="relative flex-1">
          <Search
            className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-[#77736F]"
            aria-hidden="true"
          />
          <input
            type="search"
            name="q"
            defaultValue={params.q ?? ''}
            placeholder="Search part name, model, category, contact, or phone..."
            aria-label="Search part requests"
            className="w-full rounded-xl border border-[#E8E3DC] bg-[#F8F6F2]/40 py-2 pr-3 pl-9 text-xs text-[#171717] focus:border-[#A83D42] focus:bg-white focus:outline-none"
          />
        </div>
        <div className="flex gap-1.5">
          <button
            type="submit"
            className="flex-1 rounded-full bg-[#171717] px-4 py-2 text-xs font-medium text-[#F8F6F2] hover:bg-[#A83D42] sm:flex-none"
          >
            Search
          </button>
          {hasFilters && (
            <Link
              href="/admin/part-requests"
              className="rounded-full border border-[#E8E3DC] px-3.5 py-2 text-xs text-[#77736F] hover:text-[#171717]"
            >
              Reset
            </Link>
          )}
        </div>
      </form>

      {result.error ? (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-2xl border border-[#A83D42]/35 bg-[#A83D42]/[0.06] px-4 py-3 text-xs text-[#8E2F34]"
        >
          <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Failed to load part requests: {result.error}</span>
        </div>
      ) : result.rows.length === 0 ? (
        <div className="rounded-2xl border border-[#E8E3DC] bg-white">
          <AdminEmptyRow
            title="No part requests found"
            description="No sourcing requests match the current status or search query."
            resetHref={hasFilters ? '/admin/part-requests' : undefined}
          />
        </div>
      ) : (
        <div className="space-y-3">
          {result.rows.map((item) => (
            <AdminPartRequestCard key={item.id} item={item} />
          ))}
        </div>
      )}
    </div>
  );
}
