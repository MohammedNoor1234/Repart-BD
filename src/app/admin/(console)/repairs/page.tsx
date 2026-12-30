import type { Metadata } from 'next';
import Link from 'next/link';
import { MessageCircle, Phone, Search, ShieldCheck } from 'lucide-react';
import { AdminEmptyRow } from '@/components/admin/AdminEmptyRow';
import { AdminPageHeader } from '@/components/admin/AdminPageHeader';
import { requireStaffUser } from '@/lib/auth/session';
import { getToneBadgeClasses } from '@/lib/domain/customer-guidance';
import { toTelHref, toWhatsAppHref } from '@/lib/domain/phone';
import { formatBdt } from '@/lib/domain/pricing';
import { getAdminRepairBookings } from '@/lib/repairs/queries';
import {
  getRepairStatusTone,
  REPAIR_STATUS_LABELS,
  REPAIR_STATUSES,
  type RepairStatus,
} from '@/lib/repairs/validation';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Repair Bookings | Admin',
};

interface Props {
  searchParams: Promise<{
    q?: string;
    status?: string;
    dateFrom?: string;
    dateTo?: string;
  }>;
}

export default async function AdminRepairsPage({ searchParams }: Props) {
  await requireStaffUser('/admin/repairs');
  const params = await searchParams;
  const result = await getAdminRepairBookings({
    q: params.q,
    status: params.status,
    dateFrom: params.dateFrom,
    dateTo: params.dateTo,
  });

  const rows = result.rows;
  const awaitingCount = rows.filter((r) =>
    ['submitted', 'under_review', 'intake'].includes(r.status)
  ).length;
  const activeCount = rows.filter((r) =>
    [
      'accepted',
      'scheduled',
      'assigned_technician',
      'diagnosing',
      'awaiting_parts',
      'awaiting_customer_approval',
      'assigned_partner',
      'in_repair',
      'qa_testing',
    ].includes(r.status)
  ).length;
  const completedCount = rows.filter((r) => ['ready', 'completed'].includes(r.status)).length;
  const hasFilters = Boolean(params.q || params.status || params.dateFrom || params.dateTo);

  return (
    <div className="space-y-5">
      <AdminPageHeader
        eyebrow={result.isAdmin ? 'Hardware Lab Operations' : 'Assigned Technician Queue'}
        title="Repair Bookings"
        subtitle={
          result.isAdmin
            ? 'Review customer repair requests, assign technicians or partners, track quotes, and manage progress.'
            : 'Showing repair bookings assigned to you only. Assignment and pricing controls remain admin-only.'
        }
        count={rows.length}
        countLabel="booking"
        actions={
          <Link
            href="/repairs"
            className="rounded-lg border border-[#E8E3DC] bg-white px-3.5 py-2 text-xs font-medium text-[#171717] hover:border-[#171717]"
          >
            Customer Booking Page
          </Link>
        }
      />

      {!result.isAdmin && (
        <div className="flex items-center gap-2 rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-xs text-blue-900">
          <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>
            Role scope: You are viewing <strong>only bookings assigned to your technician account</strong>.
          </span>
        </div>
      )}

      {!result.enhancedSchemaReady && result.migrationReady && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
          Running in <strong>0009 compatibility mode</strong>. Existing repair statuses, booking
          submission, assignment, and internal vs. customer notes work now. Apply draft migration{' '}
          <code className="font-mono">0012_repair_booking_enhancements.sql</code> to unlock extended
          statuses, immutable status history, private repair photos, and DB-level technician RLS.
        </div>
      )}

      {result.error && (
        <div
          role="alert"
          className="rounded-xl border border-[#A83D42]/35 bg-[#A83D42]/[0.06] px-4 py-3 text-xs text-[#8E2F34]"
        >
          {result.error}
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KpiCard label={result.isAdmin ? 'Total Bookings' : 'Assigned to You'} value={rows.length} />
        <KpiCard label="Awaiting Review / Intake" value={awaitingCount} />
        <KpiCard label="Active / In Progress" value={activeCount} />
        <KpiCard label="Ready / Completed" value={completedCount} tone="positive" />
      </div>

      {/* Filters */}
      <form
        method="GET"
        action="/admin/repairs"
        className="grid grid-cols-1 gap-2.5 rounded-xl border border-[#E8E3DC] bg-white p-3.5 sm:grid-cols-2 lg:grid-cols-12"
      >
        <div className="relative lg:col-span-4">
          <Search
            className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-[#77736F]"
            aria-hidden="true"
          />
          <input
            type="search"
            name="q"
            defaultValue={params.q ?? ''}
            placeholder="RPR ref, device, customer, phone..."
            aria-label="Search repair bookings"
            className="w-full rounded-lg border border-[#E8E3DC] bg-[#F8F6F2]/40 py-2 pr-3 pl-9 text-xs text-[#171717] focus:border-[#A83D42] focus:bg-white focus:outline-none"
          />
        </div>
        <select
          name="status"
          defaultValue={params.status ?? ''}
          aria-label="Filter repair bookings by status"
          className="rounded-lg border border-[#E8E3DC] bg-white px-2.5 py-2 text-xs text-[#171717] lg:col-span-2"
        >
          <option value="">All Statuses</option>
          {REPAIR_STATUSES.map((s) => (
            <option key={s} value={s}>
              {REPAIR_STATUS_LABELS[s]}
            </option>
          ))}
        </select>
        <input
          type="date"
          name="dateFrom"
          defaultValue={params.dateFrom ?? ''}
          aria-label="From date"
          className="rounded-lg border border-[#E8E3DC] bg-white px-2.5 py-2 font-mono text-xs text-[#171717] lg:col-span-2"
        />
        <input
          type="date"
          name="dateTo"
          defaultValue={params.dateTo ?? ''}
          aria-label="To date"
          className="rounded-lg border border-[#E8E3DC] bg-white px-2.5 py-2 font-mono text-xs text-[#171717] lg:col-span-2"
        />
        <div className="flex gap-1.5 lg:col-span-2">
          <button
            type="submit"
            className="flex-1 rounded-lg bg-[#171717] px-3 py-2 text-xs font-medium text-[#F8F6F2] hover:bg-[#A83D42]"
          >
            Filter
          </button>
          {hasFilters && (
            <Link
              href="/admin/repairs"
              className="rounded-lg border border-[#E8E3DC] px-2.5 py-2 text-xs text-[#77736F] hover:text-[#171717]"
            >
              Reset
            </Link>
          )}
        </div>
      </form>

      {/* Queue Table */}
      <div className="overflow-hidden rounded-xl border border-[#E8E3DC] bg-white">
        {rows.length === 0 ? (
          <AdminEmptyRow
            title={
              result.isAdmin
                ? 'No repair bookings match these filters'
                : 'No repair bookings assigned to you'
            }
            description={
              hasFilters
                ? 'Try clearing your search, status, or date filters.'
                : result.isAdmin
                  ? 'New customer repair bookings submitted from /repairs will appear here.'
                  : 'An administrator will assign repair bookings to your queue when ready.'
            }
            resetHref={hasFilters ? '/admin/repairs' : undefined}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[880px] text-left text-xs">
              <thead className="border-b border-[#E8E3DC] bg-[#F8F6F2] font-mono text-[10px] uppercase tracking-[0.06em] text-[#77736F]">
                <tr>
                  <th className="px-4 py-3">Reference</th>
                  <th className="px-4 py-3">Device &amp; Issue</th>
                  <th className="px-4 py-3">Customer</th>
                  <th className="px-4 py-3">Assigned Tech</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Estimate / Final</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E8E3DC]">
                {rows.map((job) => {
                  const telHref = toTelHref(job.contactPhone);
                  const waHref = toWhatsAppHref(
                    job.contactWhatsapp || job.contactPhone,
                    `Hello ${job.contactName}, regarding RePart BD repair ${job.referenceCode} (${job.deviceSummary}).`
                  );
                  return (
                    <tr key={job.id} className="hover:bg-[#F8F6F2]/50">
                      <td className="px-4 py-3 font-mono text-[11px]">
                        <Link
                          href={`/admin/repairs/${job.id}`}
                          className="font-semibold text-[#A83D42] hover:underline"
                        >
                          {job.referenceCode}
                        </Link>
                        <span className="block text-[10px] text-[#77736F]">
                          {new Date(job.createdAt).toLocaleDateString('en-BD')}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-medium text-[#171717]">{job.deviceSummary}</p>
                        <p className="line-clamp-1 max-w-xs text-[11px] text-[#77736F]">
                          {job.issueDescription}
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-medium text-[#171717]">{job.contactName}</p>
                        <div className="mt-1 flex flex-wrap items-center gap-1.5">
                          <span className="font-mono text-[10.5px] text-[#77736F]">
                            {job.contactPhone}
                          </span>
                          {telHref && (
                            <a
                              href={telHref}
                              aria-label={`Call ${job.contactName}`}
                              className="inline-flex h-6 w-6 items-center justify-center rounded-full border border-[#E8E3DC] bg-white text-[#171717] hover:border-[#A83D42] hover:text-[#A83D42]"
                            >
                              <Phone className="h-3 w-3" />
                            </a>
                          )}
                          {waHref && (
                            <a
                              href={waHref}
                              target="_blank"
                              rel="noopener noreferrer"
                              aria-label={`WhatsApp ${job.contactName}`}
                              className="inline-flex h-6 w-6 items-center justify-center rounded-full border border-[#849B83]/45 bg-[#849B83]/15 text-[#2F4430] hover:bg-[#849B83]/25"
                            >
                              <MessageCircle className="h-3 w-3" />
                            </a>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-[#242323]">
                        {job.assignedTechnicianName ?? (
                          <span className="text-[#77736F]">Unassigned</span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-medium ${getToneBadgeClasses(
                            getRepairStatusTone(job.status)
                          )}`}
                        >
                          {REPAIR_STATUS_LABELS[job.status as RepairStatus] ??
                            job.status.replace(/_/g, ' ')}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-[11px]">
                        <span className="block text-[#171717]">
                          {job.estimatedCostBdt !== null ? formatBdt(job.estimatedCostBdt) : '—'}
                        </span>
                        {job.finalCostBdt !== null && (
                          <span className="block text-[10px] text-[#2F4430]">
                            Final: {formatBdt(job.finalCostBdt)}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <Link
                          href={`/admin/repairs/${job.id}`}
                          className="inline-flex rounded-lg border border-[#E8E3DC] bg-white px-3 py-1.5 text-[11px] font-medium text-[#171717] hover:border-[#A83D42] hover:text-[#A83D42]"
                        >
                          Open
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

function KpiCard({
  label,
  value,
  tone,
}: {
  label: string;
  value: number;
  tone?: 'positive';
}) {
  return (
    <div className="rounded-xl border border-[#E8E3DC] bg-white p-4">
      <span className="block font-mono text-[10px] uppercase tracking-[0.06em] text-[#77736F]">
        {label}
      </span>
      <span
        className={`mt-1.5 block font-mono text-2xl font-semibold ${
          tone === 'positive' ? 'text-[#2F4430]' : 'text-[#171717]'
        }`}
      >
        {value}
      </span>
    </div>
  );
}
