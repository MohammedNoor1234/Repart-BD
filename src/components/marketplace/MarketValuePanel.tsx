import Link from 'next/link';
import { BarChart3, Info } from 'lucide-react';
import type { ProductMarketValueSummary } from '@/lib/catalog/market-value';
import { CONDITION_GRADES } from '@/lib/domain/grades';
import { formatBdt } from '@/lib/domain/pricing';

export function MarketValuePanel({ summary }: { summary: ProductMarketValueSummary }) {
  const positionLabel =
    summary.pricePosition === 'below_median'
      ? 'Below category median'
      : summary.pricePosition === 'above_median'
        ? 'Above category median'
        : summary.pricePosition === 'at_median'
          ? 'At category median'
          : null;

  return (
    <section
      aria-labelledby="market-value-heading"
      className="mt-10 rounded-3xl border border-[#E8E3DC] bg-white p-6 sm:p-8"
    >
      <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
        <div>
          <span className="inline-flex items-center gap-1.5 font-mono text-[10.5px] uppercase tracking-[0.12em] text-[#77736F]">
            <BarChart3 className="h-3.5 w-3.5 text-[#A83D42]" aria-hidden="true" />
            <span>Price Exploration · Live Marketplace Listings</span>
          </span>
          <h2
            id="market-value-heading"
            className="mt-1 font-serif text-2xl tracking-[-0.02em] text-[#171717] sm:text-3xl"
          >
            Market Value &amp; Comparable Prices
          </h2>
        </div>
        {summary.lastUpdatedAt && (
          <p className="font-mono text-[10.5px] text-[#77736F]">
            Updated {new Date(summary.lastUpdatedAt).toLocaleDateString('en-BD')}
          </p>
        )}
      </div>

      {!summary.sufficientData ? (
        <div className="mt-4 flex items-start gap-2.5 rounded-2xl border border-[#E8E3DC] bg-[#F8F6F2] p-4 text-xs leading-relaxed text-[#77736F]">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#A83D42]" aria-hidden="true" />
          <span>
            Not enough live comparable listings in <strong>{summary.scopeLabel}</strong> yet (
            {summary.comparableCount} comparable listing
            {summary.comparableCount === 1 ? '' : 's'} found; at least 2 are required). RePart BD
            does not display fabricated market estimates.
          </span>
        </div>
      ) : (
        <div className="mt-6 space-y-6">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl border border-[#E8E3DC] bg-[#F8F6F2]/70 p-4">
              <p className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#77736F]">
                This Listing (RePart BD)
              </p>
              <p className="mt-1 font-mono text-xl font-semibold text-[#171717]">
                {formatBdt(summary.currentPriceBdt)}
              </p>
              {positionLabel && <p className="mt-0.5 text-[11px] text-[#A83D42]">{positionLabel}</p>}
            </div>

            <div className="rounded-2xl border border-[#E8E3DC] bg-white p-4">
              <p className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#77736F]">
                Observed Range
              </p>
              <p className="mt-1 font-mono text-lg font-semibold text-[#171717]">
                {formatBdt(summary.minPriceBdt ?? 0)} – {formatBdt(summary.maxPriceBdt ?? 0)}
              </p>
              <p className="mt-0.5 text-[11px] text-[#77736F]">
                Across {summary.comparableCount} active listing{summary.comparableCount === 1 ? '' : 's'}
              </p>
            </div>

            <div className="rounded-2xl border border-[#E8E3DC] bg-white p-4">
              <p className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#77736F]">
                Category Median
              </p>
              <p className="mt-1 font-mono text-xl font-semibold text-[#171717]">
                {formatBdt(summary.medianPriceBdt ?? 0)}
              </p>
              <p className="mt-0.5 text-[11px] text-[#77736F]">Excludes this listing</p>
            </div>

            <div className="rounded-2xl border border-[#E8E3DC] bg-white p-4">
              <p className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#77736F]">
                Condition Spread
              </p>
              <div className="mt-1.5 space-y-1 text-[11px]">
                {summary.gradeBreakdown.slice(0, 3).map((g) => (
                  <div key={g.grade} className="flex justify-between gap-2">
                    <span className="text-[#242323]">
                      {CONDITION_GRADES[g.grade]?.shortLabel ?? `Grade ${g.grade}`} ({g.count})
                    </span>
                    <span className="font-mono text-[#171717]">avg {formatBdt(g.averageBdt)}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            {summary.brandComparison.length > 0 && (
              <div className="rounded-2xl border border-[#E8E3DC] bg-[#F8F6F2]/50 p-4 lg:col-span-4">
                <h3 className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#77736F]">
                  Brand Averages in Category
                </h3>
                <div className="mt-3 space-y-2 text-xs">
                  {summary.brandComparison.map((b) => (
                    <div key={b.brandName} className="flex items-center justify-between gap-2">
                      <span className="font-medium text-[#171717]">
                        {b.brandName} <span className="text-[#77736F]">({b.count})</span>
                      </span>
                      <span className="font-mono text-[#242323]">{formatBdt(b.averageBdt)}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div
              className={`rounded-2xl border border-[#E8E3DC] bg-white p-4 ${
                summary.brandComparison.length > 0 ? 'lg:col-span-8' : 'lg:col-span-12'
              }`}
            >
              <h3 className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#77736F]">
                Comparable Live Listings
              </h3>
              <div className="mt-3 divide-y divide-[#E8E3DC]">
                {summary.comparables.map((item) => (
                  <div
                    key={item.id}
                    className="flex flex-wrap items-center justify-between gap-2 py-2 text-xs"
                  >
                    <div className="min-w-0">
                      <Link
                        href={`/parts/${item.slug}`}
                        className="font-medium text-[#171717] hover:text-[#A83D42] hover:underline"
                      >
                        {item.name}
                      </Link>
                      <p className="text-[11px] text-[#77736F]">
                        {item.brandName ? `${item.brandName} · ` : ''}Grade {item.conditionGrade} ·{' '}
                        {item.stockQty > 0 ? `${item.stockQty} in stock` : 'Out of stock'}
                      </p>
                    </div>
                    <span className="font-mono font-semibold text-[#171717]">
                      {formatBdt(item.priceBdt)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <p className="text-[11px] text-[#77736F]">
            Note: Observed figures reflect live RePart BD category listings rather than an external
            retail price index. RePart BD selling prices are set per bench-tested unit and grade.
          </p>
        </div>
      )}
    </section>
  );
}
