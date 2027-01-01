import type { Metadata } from 'next';
import Link from 'next/link';
import { Store } from 'lucide-react';
import { SellerDashboardClient } from '@/components/sellers/SellerDashboardClient';
import { requireAuthenticatedUser } from '@/lib/auth/session';
import { getCustomerSellerDashboard } from '@/lib/sellers/queries';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Seller Dashboard',
  description: 'Manage your seller status, submitted products, and commission payout ledger.',
};

export default async function SellerDashboardPage() {
  const auth = await requireAuthenticatedUser('/seller');
  const data = await getCustomerSellerDashboard(auth.userId!);

  return (
    <div className="min-h-[80vh] bg-[#F8F6F2] py-10">
      <div className="mx-auto max-w-[1384px] px-5 sm:px-7 lg:px-10">
        {data.migrationPending ? (
          <div className="rounded-3xl border border-amber-200 bg-white p-8 text-center">
            <Store className="mx-auto h-9 w-9 text-[#A83D42]" />
            <h1 className="mt-3 font-serif text-3xl text-[#171717]">Seller Portal Ready for Migration 0013</h1>
            <p className="mx-auto mt-2 max-w-lg text-xs leading-relaxed text-[#77736F]">
              The Seller Portal UI, permissions, and commission engine are built. Apply draft
              migration <code className="font-mono text-[#171717]">0013_seller_marketplace_and_delivery.sql</code>{' '}
              on Staging first to activate live seller persistence. No fake seller data is displayed.
            </p>
          </div>
        ) : data.error ? (
          <div role="alert" className="rounded-2xl border border-[#A83D42]/35 bg-[#A83D42]/[0.06] p-5 text-xs text-[#8E2F34]">
            {data.error}
          </div>
        ) : !data.seller ? (
          <div className="rounded-3xl border border-[#E8E3DC] bg-white p-10 text-center">
            <Store className="mx-auto h-10 w-10 text-[#A83D42]" />
            <h1 className="mt-3 font-serif text-3xl text-[#171717]">No Seller Profile Yet</h1>
            <p className="mx-auto mt-2 max-w-md text-xs text-[#77736F]">
              Submit a seller application to list spare parts for admin review and track commission earnings.
            </p>
            <Link
              href="/seller/apply"
              className="mt-6 inline-flex rounded-full bg-[#A83D42] px-6 py-2.5 text-xs font-semibold text-white hover:bg-[#8E2F34]"
            >
              Apply as Seller
            </Link>
          </div>
        ) : (
          <div className="space-y-6">
            <section
              aria-label="Seller sales performance"
              className="grid grid-cols-2 gap-3 sm:grid-cols-4"
            >
              {[
                {
                  label: 'Units Sold',
                  value: String(data.salesPerformance.totalUnitsSold),
                },
                {
                  label: 'Gross Sales',
                  value: `BDT ${data.salesPerformance.grossMerchandiseBdt.toLocaleString('en-BD')}`,
                },
                {
                  label: 'Delivered Units',
                  value: String(data.salesPerformance.deliveredUnits),
                },
                {
                  label: 'In-Progress Units',
                  value: String(data.salesPerformance.pendingUnits),
                },
              ].map((kpi) => (
                <div
                  key={kpi.label}
                  className="rounded-2xl border border-[#E8E3DC] bg-white p-4"
                >
                  <span className="block font-mono text-[10px] uppercase tracking-[0.06em] text-[#77736F]">
                    {kpi.label}
                  </span>
                  <span className="mt-1 block font-mono text-xl font-semibold text-[#171717]">
                    {kpi.value}
                  </span>
                </div>
              ))}
            </section>
            <SellerDashboardClient data={data} />
          </div>
        )}
      </div>
    </div>
  );
}
