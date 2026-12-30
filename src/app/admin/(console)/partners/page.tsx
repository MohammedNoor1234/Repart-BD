import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowUpRight, Search } from 'lucide-react';
import { AdminEmptyRow } from '@/components/admin/AdminEmptyRow';
import { AdminPageHeader } from '@/components/admin/AdminPageHeader';
import { requireStaffUser } from '@/lib/auth/session';
import { getAdminPartnerApplications } from '@/lib/partners/queries';
import { getPartnerRepairWorkload } from '@/lib/sellers/queries';
import { PARTNER_STATUS_LABELS, type PartnerApplicationStatus } from '@/lib/partners/validation';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Partner Applications | Admin',
};

interface Props {
  searchParams: Promise<{ q?: string; status?: string }>;
}

const STATUS_KEYS = Object.keys(PARTNER_STATUS_LABELS) as PartnerApplicationStatus[];
const QUICK_FILTERS: { label: string; status?: PartnerApplicationStatus }[] = [
  { label: 'All' },
  { label: 'Pending', status: 'pending' },
  { label: 'Under Review', status: 'under_review' },
  { label: 'Approved', status: 'approved' },
  { label: 'Rejected', status: 'rejected' },
];

export default async function AdminPartnersPage({ searchParams }: Props) {
  await requireStaffUser('/admin/partners');
  const params = await searchParams;
  const [rows, workload] = await Promise.all([
    getAdminPartnerApplications({ q: params.q, status: params.status }),
    getPartnerRepairWorkload(),
  ]);
  const hasFilters = Boolean(params.q || params.status);

  return (
    <div className="space-y-5">
      <AdminPageHeader
        eyebrow="B2B Partnerships"
        title="Partner Applications"
        subtitle="Review repair-shop partnership requests and record private internal notes (protected by migration 0005)."
        count={rows.length}
        countLabel="application"
      />

      <div className="flex flex-wrap gap-1.5">
        {QUICK_FILTERS.map((f) => {
          const active = (params.status ?? '') === (f.status ?? '');
          const href = f.status
            ? `/admin/partners?status=${encodeURIComponent(f.status)}${
                params.q ? `&q=${encodeURIComponent(params.q)}` : ''
              }`
            : params.q
              ? `/admin/partners?q=${encodeURIComponent(params.q)}`
              : '/admin/partners';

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

      <form
        method="GET"
        action="/admin/partners"
        className="flex flex-col gap-2.5 rounded-xl border border-[#E8E3DC] bg-white p-3.5 sm:flex-row"
      >
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-[#77736F]" />
          <input
            type="search"
            name="q"
            defaultValue={params.q ?? ''}
            placeholder="Search business name, contact person, phone, or city..."
            aria-label="Search partner applications"
            className="w-full rounded-lg border border-[#E8E3DC] bg-[#F8F6F2]/40 py-2 pr-3 pl-9 text-xs text-[#171717] focus:border-[#A83D42] focus:bg-white focus:outline-none"
          />
        </div>
        <select
          name="status"
          defaultValue={params.status ?? ''}
          aria-label="Filter applications by status"
          className="rounded-lg border border-[#E8E3DC] bg-white px-3 py-2 text-xs text-[#171717]"
        >
          <option value="">All Statuses</option>
          {STATUS_KEYS.map((s) => (
            <option key={s} value={s}>
              {PARTNER_STATUS_LABELS[s]}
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
              href="/admin/partners"
              className="rounded-lg border border-[#E8E3DC] px-3 py-2 text-xs text-[#77736F] hover:text-[#171717]"
            >
              Reset
            </Link>
          )}
        </div>
      </form>

      <div className="overflow-x-auto rounded-xl border border-[#E8E3DC] bg-white">
        {rows.length === 0 ? (
          <AdminEmptyRow
            title="No partner applications found"
            description="No repair-shop applications match the current filter."
            resetHref={hasFilters ? '/admin/partners' : undefined}
          />
        ) : (
          <table className="w-full min-w-[740px] text-left text-xs">
            <thead className="border-b border-[#E8E3DC] bg-[#F8F6F2] font-mono text-[10px] uppercase tracking-[0.06em] text-[#77736F]">
              <tr>
                <th className="px-4 py-3">Business</th>
                <th className="px-4 py-3">Contact</th>
                <th className="px-4 py-3">Location</th>
                <th className="px-4 py-3">Services</th>
                <th className="px-4 py-3">Repair Workload</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Submitted</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E8E3DC]">
              {rows.map((r) => (
                <tr key={r.id} className="hover:bg-[#F8F6F2]/50">
                  <td className="px-4 py-3 font-medium text-[#171717]">{r.businessName}</td>
                  <td className="px-4 py-3">
                    <p className="text-[#171717]">{r.contactPerson}</p>
                    <p className="font-mono text-[10.5px] text-[#77736F]">{r.phone}</p>
                  </td>
                  <td className="px-4 py-3 text-[#77736F]">{r.location}</td>
                  <td className="px-4 py-3 text-[11px] text-[#77736F]">
                    {r.repairCategories.length} selected
                  </td>
                  <td className="px-4 py-3 font-mono text-[10.5px] text-[#242323]">
                    {workload[r.id]
                      ? `${workload[r.id].active} active / ${workload[r.id].completed} done`
                      : '0 jobs'}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`inline-flex rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-medium ${
                        r.status === 'approved'
                          ? 'border-blue-300 bg-blue-50 text-blue-900'
                          : r.status === 'rejected'
                            ? 'border-red-300 bg-red-50 text-red-900'
                            : 'border-amber-300 bg-amber-50 text-amber-900'
                      }`}
                    >
                      {PARTNER_STATUS_LABELS[r.status]}
                    </span>
                  </td>
                  <td className="px-4 py-3 font-mono text-[10.5px] text-[#77736F]">
                    {new Date(r.createdAt).toLocaleDateString('en-BD')}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <Link
                      href={`/admin/partners/${r.id}`}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#E8E3DC] bg-white px-2.5 py-1 font-medium text-[#171717] hover:border-[#A83D42] hover:text-[#A83D42]"
                    >
                      <span>Review</span>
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
