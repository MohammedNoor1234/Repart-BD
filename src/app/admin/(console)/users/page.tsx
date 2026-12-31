import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight, Search } from 'lucide-react';
import { AdminEmptyRow } from '@/components/admin/AdminEmptyRow';
import { AdminPageHeader } from '@/components/admin/AdminPageHeader';
import { getAdminUsersList } from '@/lib/admin/users';
import { requireAdminUser } from '@/lib/auth/session';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Users | Admin',
};

interface Props {
  searchParams: Promise<{ q?: string; status?: string }>;
}

export default async function AdminUsersPage({ searchParams }: Props) {
  await requireAdminUser('/admin/users');
  const params = await searchParams;
  const query = (params.q ?? '').trim();
  const status =
    params.status === 'active' || params.status === 'suspended' ? params.status : 'all';

  const { rows, totalCount, error } = await getAdminUsersList({ query, status });

  return (
    <div className="space-y-6">
      <AdminPageHeader
        eyebrow="02 · Account Directory"
        title="User Management"
        subtitle="Search registered customers and staff by name, email, or Bangladeshi mobile number. Admin-only."
        count={totalCount}
        countLabel="account"
      />

      {/* Search & Status Filter */}
      <form
        action="/admin/users"
        method="GET"
        className="flex flex-col gap-3 rounded-2xl border border-[#E8E3DC] bg-white p-4 sm:flex-row sm:items-center"
      >
        <div className="relative min-w-0 flex-1">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#77736F]"
            aria-hidden="true"
          />
          <input
            type="search"
            name="q"
            defaultValue={query}
            placeholder="Search name, email, or phone..."
            aria-label="Search users"
            className="w-full rounded-full border border-[#E8E3DC] bg-[#F8F6F2]/50 py-2 pr-4 pl-9 text-xs text-[#171717] focus:border-[#A83D42] focus:bg-white focus:outline-none"
          />
        </div>
        <select
          name="status"
          defaultValue={status}
          aria-label="Filter by account status"
          className="rounded-full border border-[#E8E3DC] bg-white px-4 py-2 text-xs text-[#171717] focus:border-[#A83D42] focus:outline-none"
        >
          <option value="all">All Statuses</option>
          <option value="active">Active Only</option>
          <option value="suspended">Suspended Only</option>
        </select>
        <button
          type="submit"
          className="shrink-0 rounded-full bg-[#171717] px-5 py-2 text-xs font-medium text-[#F8F6F2] hover:bg-[#A83D42]"
        >
          Filter
        </button>
      </form>

      {error && (
        <div className="rounded-2xl border border-red-300 bg-red-50 p-4 text-xs text-red-900">
          {error}
        </div>
      )}

      {rows.length === 0 ? (
        <AdminEmptyRow
          title="No matching accounts found"
          description="Try clearing your search query or switching the account status filter."
          resetHref="/admin/users"
        />
      ) : (
        <div className="overflow-hidden rounded-2xl border border-[#E8E3DC] bg-white">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-xs">
              <thead className="border-b border-[#E8E3DC] bg-[#F8F6F2]/70 font-mono text-[10px] uppercase tracking-[0.08em] text-[#77736F]">
                <tr>
                  <th className="px-4 py-3">User</th>
                  <th className="px-4 py-3">Phone</th>
                  <th className="px-4 py-3">Roles</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Activity</th>
                  <th className="px-4 py-3">Joined</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E8E3DC]">
                {rows.map((u) => (
                  <tr key={u.id} className="hover:bg-[#F8F6F2]/50">
                    <td className="px-4 py-3">
                      <p className="font-semibold text-[#171717]">
                        {u.fullName || 'Unnamed User'}
                      </p>
                      <p className="text-[11px] text-[#77736F]">{u.email}</p>
                    </td>
                    <td className="px-4 py-3 font-mono text-[11px] text-[#242323]">
                      {u.phone || '—'}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1">
                        {u.roles.map((r) => (
                          <span
                            key={r}
                            className={`rounded-full px-2 py-0.5 font-mono text-[9.5px] uppercase ${
                              r === 'admin'
                                ? 'bg-[#A83D42]/12 text-[#8E2F34]'
                                : r === 'technician'
                                  ? 'bg-[#849B83]/18 text-[#2F4430]'
                                  : 'bg-[#E8E3DC] text-[#242323]'
                            }`}
                          >
                            {r}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded-full border px-2 py-0.5 font-mono text-[10px] uppercase ${
                          u.accountStatus === 'suspended'
                            ? 'border-[#A83D42]/35 bg-[#A83D42]/10 text-[#8E2F34]'
                            : 'border-[#849B83]/40 bg-[#849B83]/15 text-[#2F4430]'
                        }`}
                      >
                        {u.accountStatus}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-[11px] text-[#242323]">
                      {u.orderCount} ord · {u.buybackCount} sell · {u.repairCount} rep
                    </td>
                    <td className="px-4 py-3 font-mono text-[10.5px] text-[#77736F]">
                      {new Date(u.createdAt).toLocaleDateString('en-BD')}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Link
                        href={`/admin/users/${u.id}`}
                        className="inline-flex items-center gap-1 rounded-full border border-[#E8E3DC] px-3 py-1 text-[11px] font-medium text-[#171717] hover:border-[#A83D42] hover:text-[#A83D42]"
                      >
                        <span>View</span>
                        <ArrowRight className="h-3 w-3" aria-hidden="true" />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
