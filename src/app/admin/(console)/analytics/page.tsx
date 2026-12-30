import type { Metadata } from 'next';
import Link from 'next/link';
import { AlertTriangle, BarChart3, Download } from 'lucide-react';
import { AdminPageHeader } from '@/components/admin/AdminPageHeader';
import {
  ANALYTICS_DATASETS,
  ANALYTICS_RANGE_OPTIONS,
  parseAnalyticsRange,
  type CountBucket,
} from '@/lib/admin/analytics';
import { getAdminAnalyticsData } from '@/lib/admin/analytics-queries';
import { requireAdminUser } from '@/lib/auth/session';
import { formatBdt } from '@/lib/domain/pricing';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Analytics & Reporting | Admin',
};

interface Props {
  searchParams: Promise<{ range?: string }>;
}

function AnalyticsKpiCard({
  label,
  value,
  hint,
  unavailable = false,
}: {
  label: string;
  value: string;
  hint: string;
  unavailable?: boolean;
}) {
  return (
    <div
      className={`rounded-2xl border p-4 sm:p-5 ${
        unavailable
          ? 'border-[#A83D42]/45 bg-[#A83D42]/[0.03]'
          : 'border-[#E8E3DC] bg-white'
      }`}
    >
      <span className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#77736F]">
        {label}
      </span>
      <span
        className={`mt-2 block font-mono text-2xl font-semibold sm:text-3xl ${
          unavailable ? 'text-[#8E2F34]' : 'text-[#171717]'
        }`}
      >
        {unavailable ? '—' : value}
      </span>
      <span
        className={`mt-1 block text-[11px] ${
          unavailable ? 'font-medium text-[#8E2F34]' : 'text-[#77736F]'
        }`}
      >
        {unavailable ? 'Query failed — data unavailable' : hint}
      </span>
    </div>
  );
}

function DistributionBars({
  buckets,
  barClass = 'bg-[#171717]',
  showAmount = false,
  emptyLabel = 'No records in this period.',
}: {
  buckets: CountBucket[];
  barClass?: string;
  showAmount?: boolean;
  emptyLabel?: string;
}) {
  if (buckets.length === 0) {
    return <p className="py-6 text-center text-xs text-[#77736F]">{emptyLabel}</p>;
  }
  const max = Math.max(1, ...buckets.map((b) => b.count));
  return (
    <ul className="space-y-2.5">
      {buckets.map((b) => {
        const pct = Math.max(4, Math.round((b.count / max) * 100));
        return (
          <li key={b.key} className="space-y-1">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="truncate font-medium text-[#171717]">{b.label}</span>
              <span className="shrink-0 font-mono text-[11px] text-[#77736F]">
                {b.count}
                {showAmount && b.amountBdt !== undefined ? ` · ${formatBdt(b.amountBdt)}` : ''}
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-[#F8F6F2]">
              <div
                className={`h-full rounded-full transition-all ${barClass}`}
                style={{ width: `${pct}%` }}
              />
            </div>
          </li>
        );
      })}
    </ul>
  );
}

export default async function AdminAnalyticsPage({ searchParams }: Props) {
  await requireAdminUser('/admin/analytics');
  const params = await searchParams;
  const range = parseAnalyticsRange(params.range);
  const { summary, sectionErrors, truncatedSections, error } = await getAdminAnalyticsData(range);
  const failed = new Set(sectionErrors.map((e) => e.split(':')[0]));

  return (
    <div className="space-y-6">
      <AdminPageHeader
        eyebrow="Reporting & Impact (Admin Only)"
        title="Analytics & Reporting"
        subtitle="Real database-backed aggregates across orders, verified revenue, buybacks, repairs, inventory, and recovery — zero customer PII exposed."
        actions={
          <div className="flex flex-wrap items-center gap-1.5">
            {ANALYTICS_RANGE_OPTIONS.map((opt) => {
              const active = range === opt.value;
              return (
                <Link
                  key={opt.value}
                  href={`/admin/analytics?range=${opt.value}`}
                  className={`rounded-full border px-3 py-1.5 text-[11px] font-medium transition-colors ${
                    active
                      ? 'border-[#171717] bg-[#171717] text-[#F8F6F2]'
                      : 'border-[#E8E3DC] bg-white text-[#77736F] hover:border-[#A83D42]'
                  }`}
                >
                  {opt.label}
                </Link>
              );
            })}
          </div>
        }
      />

      {error || !summary ? (
        <div className="rounded-2xl border border-[#A83D42]/30 bg-[#A83D42]/[0.05] p-6 text-sm text-[#8E2F34]">
          {error ?? 'Analytics data could not be loaded right now.'}
        </div>
      ) : (
        <>
          {(sectionErrors.length > 0 || truncatedSections.length > 0) && (
            <div className="flex items-start gap-2.5 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <div className="space-y-1">
                {sectionErrors.length > 0 && (
                  <p>
                    <strong>Partial load warning:</strong> {sectionErrors.join('; ')}. Affected
                    totals reflect loaded rows only and are not replaced with placeholder numbers.
                  </p>
                )}
                {truncatedSections.length > 0 && (
                  <p>
                    <strong>Row cap reached (2,000 rows):</strong> {truncatedSections.join(', ')}.
                    Narrow the reporting window for exact totals.
                  </p>
                )}
              </div>
            </div>
          )}

          {/* Period context strip */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#E8E3DC] bg-white px-5 py-3 text-xs text-[#77736F]">
            <div className="flex items-center gap-2">
              <BarChart3 className="h-4 w-4 text-[#A83D42]" aria-hidden="true" />
              <span>
                Reporting period: <strong className="text-[#171717]">{summary.rangeLabel}</strong> ·
                Paid revenue includes verified <code className="font-mono">paid</code> order
                payments only (pending/cancelled excluded).
              </span>
            </div>
            <span className="font-mono text-[10.5px]">
              Generated {summary.generatedAt.slice(0, 19).replace('T', ' ')} UTC
            </span>
          </div>

          {/* Primary KPI Row */}
          <section aria-label="Core KPIs" className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <AnalyticsKpiCard
              label="Verified Paid Revenue"
              value={formatBdt(summary.revenue.paidOrderRevenueBdt)}
              hint={`Pending/unverified: ${formatBdt(summary.revenue.pendingUnverifiedBdt)}`}
              unavailable={failed.has('Payments')}
            />
            <AnalyticsKpiCard
              label="Orders Placed"
              value={String(summary.orders.total)}
              hint={`${summary.orders.completed} delivered · ${summary.orders.cancelled} cancelled`}
              unavailable={failed.has('Orders')}
            />
            <AnalyticsKpiCard
              label="Buyback Requests"
              value={String(summary.buybacks.total)}
              hint={`${summary.buybacks.completed} completed · Accepted: ${formatBdt(summary.buybacks.acceptedFinalQuoteValueBdt)}`}
              unavailable={failed.has('Buybacks')}
            />
            <AnalyticsKpiCard
              label="Repair Bookings"
              value={String(summary.repairs.total)}
              hint={`${summary.repairs.completed} completed · ${summary.repairs.pendingActive} active`}
              unavailable={failed.has('Repairs')}
            />
          </section>

          {/* Secondary KPI Row: Inventory & Recovery */}
          <section aria-label="Inventory and E-Waste KPIs" className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <AnalyticsKpiCard
              label="Catalog Products"
              value={String(summary.inventory.totalProducts)}
              hint={`${summary.inventory.publishedProducts} published · ${summary.inventory.totalUnitsInStock} units`}
              unavailable={failed.has('Inventory')}
            />
            <AnalyticsKpiCard
              label="Low / Out of Stock"
              value={`${summary.inventory.lowStockItems} / ${summary.inventory.outOfStockItems}`}
              hint={`Retail stock value: ${formatBdt(summary.inventory.inventoryRetailValueBdt)}`}
              unavailable={failed.has('Inventory')}
            />
            <AnalyticsKpiCard
              label="Recovery Records"
              value={String(summary.recovery.totalRecoveryRecords)}
              hint={`Acq. ${formatBdt(summary.recovery.totalAcquisitionCostBdt)} · Labor ${formatBdt(summary.recovery.totalLaborCostBdt)}`}
              unavailable={failed.has('Recovery Records')}
            />
            <AnalyticsKpiCard
              label="Recovered Part Units"
              value={String(summary.recovery.totalRecoveredComponentUnits)}
              hint={`${summary.recovery.unitsAddedToInventory} added to inventory · Mass (kg) not tracked`}
              unavailable={failed.has('Recovered Components')}
            />
          </section>

          {/* Activity Trend Chart (pure SVG/CSS — zero charting library) */}
          <section className="rounded-2xl border border-[#E8E3DC] bg-white p-6">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div>
                <h2 className="font-serif text-2xl text-[#171717]">Orders, Repairs & Revenue Trend</h2>
                <p className="mt-0.5 text-xs text-[#77736F]">
                  Daily activity counts across the most recent 30 active dates inside{' '}
                  {summary.rangeLabel}.
                </p>
              </div>
              <div className="flex items-center gap-3 font-mono text-[10px] uppercase text-[#77736F]">
                <span className="inline-flex items-center gap-1">
                  <span className="h-2 w-2 rounded-full bg-[#171717]" /> Orders
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="h-2 w-2 rounded-full bg-[#A83D42]" /> Repairs
                </span>
              </div>
            </div>

            {summary.trends.length === 0 ? (
              <p className="py-10 text-center text-xs text-[#77736F]">
                No dated order, payment, or repair activity recorded in this period.
              </p>
            ) : (
              <div className="mt-5 overflow-x-auto pb-2">
                {(() => {
                  const maxCount = Math.max(
                    1,
                    ...summary.trends.map((t) => Math.max(t.orders, t.repairs))
                  );
                  return (
                    <div className="flex min-w-[520px] items-end gap-2 border-b border-[#E8E3DC] pb-2 pt-4">
                      {summary.trends.map((t) => {
                        const orderPct = t.orders > 0 ? Math.max(8, Math.round((t.orders / maxCount) * 100)) : 2;
                        const repairPct = t.repairs > 0 ? Math.max(8, Math.round((t.repairs / maxCount) * 100)) : 2;
                        return (
                          <div key={t.date} className="flex flex-1 flex-col items-center gap-1.5">
                            <div className="flex h-36 w-full items-end justify-center gap-1">
                              <div
                                title={`${t.date}: ${t.orders} order(s), paid ${formatBdt(t.paidRevenueBdt)}`}
                                className="w-2.5 rounded-t bg-[#171717] transition-all"
                                style={{ height: `${orderPct}%` }}
                              />
                              <div
                                title={`${t.date}: ${t.repairs} repair(s)`}
                                className="w-2.5 rounded-t bg-[#A83D42] transition-all"
                                style={{ height: `${repairPct}%` }}
                              />
                            </div>
                            <span className="font-mono text-[9px] text-[#77736F]">
                              {t.date.slice(5)}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  );
                })()}
              </div>
            )}
          </section>

          {/* Breakdown Grid */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <section className="rounded-2xl border border-[#E8E3DC] bg-white p-6">
              <h2 className="font-serif text-xl text-[#171717]">Orders by Status</h2>
              <p className="mb-4 text-xs text-[#77736F]">
                Recorded non-cancelled order value: {formatBdt(summary.revenue.recordedOrderValueExcludingCancelledBdt)}
              </p>
              <DistributionBars buckets={summary.orders.byStatus} showAmount />
            </section>

            <section className="rounded-2xl border border-[#E8E3DC] bg-white p-6">
              <h2 className="font-serif text-xl text-[#171717]">Order Payments Breakdown</h2>
              <p className="mb-4 text-xs text-[#77736F]">
                Refunded/failed: {formatBdt(summary.revenue.refundedFailedBdt)}
              </p>
              <DistributionBars
                buckets={summary.revenue.byPaymentStatus}
                barClass="bg-[#849B83]"
                showAmount
              />
            </section>

            <section className="rounded-2xl border border-[#E8E3DC] bg-white p-6">
              <h2 className="font-serif text-xl text-[#171717]">Buyback Status Distribution</h2>
              <p className="mb-4 text-xs text-[#77736F]">
                Customer expected value (submitted): {formatBdt(summary.buybacks.expectedValueSubmittedBdt)}
              </p>
              <DistributionBars buckets={summary.buybacks.byStatus} barClass="bg-[#C65B60]" />
            </section>

            <section className="rounded-2xl border border-[#E8E3DC] bg-white p-6">
              <h2 className="font-serif text-xl text-[#171717]">Repair Bookings Distribution</h2>
              <p className="mb-4 text-xs text-[#77736F]">
                Completed repair value: {formatBdt(summary.repairs.completedRepairValueBdt)}
              </p>
              <DistributionBars buckets={summary.repairs.byStatus} barClass="bg-[#A83D42]" />
            </section>

            <section className="rounded-2xl border border-[#E8E3DC] bg-white p-6">
              <h2 className="font-serif text-xl text-[#171717]">Inventory Movement Summary</h2>
              <p className="mb-4 text-xs text-[#77736F]">
                Counts & net unit deltas from immutable <code className="font-mono">inventory_movements</code>.
              </p>
              <DistributionBars buckets={summary.inventory.movementsByType} barClass="bg-[#242323]" />
            </section>

            <section className="rounded-2xl border border-[#E8E3DC] bg-white p-6">
              <h2 className="font-serif text-xl text-[#171717]">E-Waste & Component Recovery</h2>
              <p className="mb-4 text-xs text-[#77736F]">
                Honest schema note: physical device weight (kg) and CO₂ saved are not recorded in
                PostgreSQL today — only verified record counts, component units, and allocated BDT values are shown.
              </p>
              <dl className="divide-y divide-[#E8E3DC] text-xs">
                <div className="flex justify-between py-2">
                  <dt className="text-[#77736F]">Recovery records logged</dt>
                  <dd className="font-mono font-semibold text-[#171717]">{summary.recovery.totalRecoveryRecords}</dd>
                </div>
                <div className="flex justify-between py-2">
                  <dt className="text-[#77736F]">Recovered component units</dt>
                  <dd className="font-mono font-semibold text-[#171717]">{summary.recovery.totalRecoveredComponentUnits}</dd>
                </div>
                <div className="flex justify-between py-2">
                  <dt className="text-[#77736F]">Units moved into catalog stock</dt>
                  <dd className="font-mono font-semibold text-[#171717]">{summary.recovery.unitsAddedToInventory}</dd>
                </div>
                <div className="flex justify-between py-2">
                  <dt className="text-[#77736F]">Allocated component value</dt>
                  <dd className="font-mono font-semibold text-[#171717]">{formatBdt(summary.recovery.totalAllocatedComponentValueBdt)}</dd>
                </div>
              </dl>
            </section>
          </div>

          {/* Safe CSV Exports */}
          <section className="rounded-2xl border border-[#E8E3DC] bg-white p-6">
            <h2 className="font-serif text-xl text-[#171717]">Safe Aggregate CSV Exports</h2>
            <p className="mt-1 text-xs text-[#77736F]">
              Admin-only downloads for the <strong>{summary.rangeLabel}</strong> period. Escapes
              commas/quotes/newlines and neutralizes spreadsheet formula injection (<code className="font-mono">= + - @</code>).
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              {ANALYTICS_DATASETS.map((d) => (
                <a
                  key={d.value}
                  href={`/api/admin/analytics/export?dataset=${d.value}&range=${range}`}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#E8E3DC] bg-[#F8F6F2] px-3.5 py-2 text-xs font-medium text-[#171717] transition-colors hover:border-[#A83D42] hover:text-[#A83D42]"
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{d.label} CSV</span>
                </a>
              ))}
            </div>
          </section>
        </>
      )}
    </div>
  );
}
