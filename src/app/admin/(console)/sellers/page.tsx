import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';
import { AdminEmptyRow } from '@/components/admin/AdminEmptyRow';
import { AdminPageHeader } from '@/components/admin/AdminPageHeader';
import { requireAdminUser } from '@/lib/auth/session';
import { getToneBadgeClasses } from '@/lib/domain/customer-guidance';
import { getAdminSellersList } from '@/lib/sellers/queries';
import {
  getSellerStatusTone,
  SELLER_STATUS_LABELS,
  SELLER_STATUS_VALUES,
} from '@/lib/sellers/validation';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Sellers & Commissions | Admin',
};

interface Props {
  searchParams: Promise<{ status?: string }>;
}

export default async function AdminSellersPage({ searchParams }: Props) {
  await requireAdminUser('/admin/sellers');
  const params = await searchParams;
  const result = await getAdminSellersList({ status: params.status });

  return (
    <div className="space-y-5">
      <AdminPageHeader
        eyebrow="Marketplace Sellers (Admin Only)"
        title="Sellers & Commissions"
        subtitle="Approve, reject, suspend sellers, review submitted products, and manage auditable commission payout records."
        count={result.rows.length}
        countLabel="seller"
        actions={
          <Link
            href="/admin/partners"
            className="rounded-lg border border-[#E8E3DC] bg-white px-3.5 py-2 text-xs font-medium text-[#171717] hover:border-[#171717]"
          >
            Repair Partners
          </Link>
        }
      />

      {result.migrationPending ? (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-5 text-xs text-amber-900">
          <strong>Migration 0013 pending:</strong> Apply draft migration{' '}
          <code className="font-mono">0013_seller_marketplace_and_delivery.sql</code> to Staging
          first to activate seller onboarding, seller-owned product approvals, and payout ledgers.
        </div>
      ) : (
        <>
          <div className="flex flex-wrap gap-1.5">
            {(['', ...SELLER_STATUS_VALUES] as const).map((s) => {
              const active = (params.status ?? '') === s;
              return (
                <Link
                  key={s || 'all'}
                  href={s ? `/admin/sellers?status=${s}` : '/admin/sellers'}
                  className={`rounded-full border px-3 py-1 text-[11px] font-medium ${
                    active
                      ? 'border-[#171717] bg-[#171717] text-[#F8F6F2]'
                      : 'border-[#E8E3DC] bg-white text-[#77736F] hover:border-[#A83D42]'
                  }`}
                >
                  {s ? SELLER_STATUS_LABELS[s] : 'All'}
                </Link>
              );
            })}
          </div>

          <div className="overflow-x-auto rounded-xl border border-[#E8E3DC] bg-white">
            {result.rows.length === 0 ? (
              <AdminEmptyRow
                title="No seller applications found"
                description="Seller applications submitted at /seller/apply will appear here for review."
              />
            ) : (
              <table className="w-full min-w-[740px] text-left text-xs">
                <thead className="border-b border-[#E8E3DC] bg-[#F8F6F2] font-mono text-[10px] uppercase text-[#77736F]">
                  <tr>
                    <th className="px-4 py-3">Business</th>
                    <th className="px-4 py-3">Contact</th>
                    <th className="px-4 py-3">Type</th>
                    <th className="px-4 py-3 text-right">Commission</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E8E3DC]">
                  {result.rows.map((r) => (
                    <tr key={r.id} className="hover:bg-[#F8F6F2]/50">
                      <td className="px-4 py-3 font-medium text-[#171717]">{r.businessName}</td>
                      <td className="px-4 py-3">
                        <p>{r.contactPerson}</p>
                        <p className="font-mono text-[10.5px] text-[#77736F]">{r.phone}</p>
                      </td>
                      <td className="px-4 py-3 capitalize text-[#77736F]">
                        {r.businessType.replace(/_/g, ' ')}
                      </td>
                      <td className="px-4 py-3 text-right font-mono">{r.commissionRatePct}%</td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-medium ${getToneBadgeClasses(
                            getSellerStatusTone(r.status)
                          )}`}
                        >
                          {SELLER_STATUS_LABELS[r.status]}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <Link
                          href={`/admin/sellers/${r.id}`}
                          className="inline-flex items-center gap-1 rounded-lg border border-[#E8E3DC] bg-white px-2.5 py-1 font-medium text-[#171717] hover:border-[#A83D42]"
                        >
                          Manage <ArrowUpRight className="h-3 w-3" />
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </>
      )}
    </div>
  );
}
