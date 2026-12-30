import type { Metadata } from 'next';
import Link from 'next/link';
import { AlertTriangle, History } from 'lucide-react';
import { requireStaffUser } from '@/lib/auth/session';
import { getAdminInventoryOverview } from '@/lib/catalog/queries';
import { MOVEMENT_TYPE_LABELS } from '@/lib/catalog/validation';
import {
  AdminRecoveryPromotionQueue,
  AdminStockAdjustmentForm,
  AdminStockLevelsTable,
} from '@/components/admin/AdminInventoryClient';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Inventory Ledger | Admin',
};

interface Props {
  searchParams: Promise<{ product?: string; type?: string }>;
}

export default async function AdminInventoryPage({ searchParams }: Props) {
  await requireStaffUser('/admin/inventory');
  const params = await searchParams;

  const { products, movements, recoverableComponents, options } =
    await getAdminInventoryOverview({
      productId: params.product,
      movementType: params.type,
    });

  const totalUnits = products.reduce((sum, p) => sum + p.stockQty, 0);
  const lowStockItems = products.filter((p) => p.isLowStock);
  const outOfStockItems = products.filter((p) => p.stockQty === 0);
  const pendingRecovered = recoverableComponents.filter((c) => !c.addedToInventory).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3 border-b border-[#E8E3DC] pb-4">
        <div>
          <span className="font-mono text-[10.5px] uppercase tracking-[0.1em] text-[#A83D42]">
            Warehouse &amp; Recovery
          </span>
          <h1 className="mt-1 font-serif text-3xl text-[#171717]">Inventory Ledger</h1>
        </div>
        <Link
          href="/admin/products"
          className="rounded-lg border border-[#E8E3DC] bg-white px-3.5 py-2 text-xs font-medium text-[#171717] hover:border-[#171717]"
        >
          Manage Products
        </Link>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <MetricCard label="Tracked SKUs" value={products.length} />
        <MetricCard label="Total Units" value={totalUnits} />
        <MetricCard
          label="Low-Stock Alerts"
          value={lowStockItems.length}
          tone={lowStockItems.length > 0 ? 'warn' : 'ok'}
        />
        <MetricCard
          label="Out of Stock"
          value={outOfStockItems.length}
          tone={outOfStockItems.length > 0 ? 'danger' : 'ok'}
        />
        <MetricCard label="Pending Recovery" value={pendingRecovered} />
      </div>

      {/* Low-stock / Out-of-stock Alerts */}
      {(lowStockItems.length > 0 || outOfStockItems.length > 0) && (
        <div className="space-y-2 rounded-xl border border-[#C65B60]/35 bg-[#A83D42]/[0.05] p-4">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#8E2F34]">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>Stock Attention Required</span>
          </div>
          <div className="flex flex-wrap gap-2">
            {[...outOfStockItems, ...lowStockItems].slice(0, 12).map((p) => (
              <Link
                key={p.id}
                href={`/admin/inventory?product=${p.id}`}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#A83D42]/30 bg-white px-3 py-1 font-mono text-[10.5px] text-[#8E2F34] hover:border-[#A83D42]"
              >
                <span>{p.sku}</span>
                <strong>
                  {p.stockQty === 0 ? 'OUT (0)' : `${p.stockQty}/${p.minStockThreshold}`}
                </strong>
              </Link>
            ))}
          </div>
        </div>
      )}

      {/* Stock Adjustment Form */}
      <AdminStockAdjustmentForm
        products={products}
        defaultProductId={params.product}
      />

      {/* Searchable Current Stock Levels & Low-Stock Thresholds */}
      <AdminStockLevelsTable products={products} />

      {/* Recovered Components Promotion Queue */}
      <AdminRecoveryPromotionQueue
        components={recoverableComponents}
        products={products}
        options={options}
      />

      {/* Immutable Inventory Movement Ledger */}
      <section className="space-y-4 rounded-xl border border-[#E8E3DC] bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-[#171717]">
            <History className="h-4 w-4 text-[#A83D42]" />
            <span>Movement History Ledger</span>
          </h2>

          <form method="GET" action="/admin/inventory" className="flex flex-wrap gap-2">
            <select
              name="product"
              defaultValue={params.product ?? ''}
              aria-label="Filter ledger by product"
              className="rounded-lg border border-[#E8E3DC] bg-white px-2.5 py-1.5 text-xs text-[#171717]"
            >
              <option value="">All Products</option>
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.sku} — {p.name}
                </option>
              ))}
            </select>
            <select
              name="type"
              defaultValue={params.type ?? ''}
              aria-label="Filter ledger by movement type"
              className="rounded-lg border border-[#E8E3DC] bg-white px-2.5 py-1.5 text-xs text-[#171717]"
            >
              <option value="">All Movement Types</option>
              {Object.entries(MOVEMENT_TYPE_LABELS).map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </select>
            <button
              type="submit"
              className="rounded-lg bg-[#171717] px-3 py-1.5 text-xs font-medium text-[#F8F6F2] hover:bg-[#A83D42]"
            >
              Filter
            </button>
          </form>
        </div>

        <div className="overflow-x-auto">
          {movements.length === 0 ? (
            <p className="py-8 text-center text-xs text-[#77736F]">
              No inventory movements recorded yet. Every adjustment or recovery promotion writes an entry here.
            </p>
          ) : (
            <table className="w-full min-w-[820px] text-left text-xs">
              <thead className="border-b border-[#E8E3DC] bg-[#F8F6F2] font-mono text-[10px] uppercase tracking-[0.06em] text-[#77736F]">
                <tr>
                  <th className="px-3 py-2.5">Date</th>
                  <th className="px-3 py-2.5">Product</th>
                  <th className="px-3 py-2.5">Type</th>
                  <th className="px-3 py-2.5 text-right">Prev</th>
                  <th className="px-3 py-2.5 text-right">Change</th>
                  <th className="px-3 py-2.5 text-right">New</th>
                  <th className="px-3 py-2.5">Reason / Source</th>
                  <th className="px-3 py-2.5">Responsible</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E8E3DC]">
                {movements.map((m) => (
                  <tr key={m.id} className="hover:bg-[#F8F6F2]/50">
                    <td className="px-3 py-2.5 font-mono text-[10.5px] text-[#77736F]">
                      {new Date(m.createdAt).toLocaleString('en-BD')}
                    </td>
                    <td className="px-3 py-2.5">
                      <Link
                        href={`/admin/products/${m.productId}`}
                        className="font-medium text-[#171717] hover:text-[#A83D42]"
                      >
                        {m.productName}
                      </Link>
                      <span className="block font-mono text-[10px] text-[#77736F]">
                        {m.productSku}
                      </span>
                    </td>
                    <td className="px-3 py-2.5">
                      <span className="rounded bg-[#F8F6F2] px-2 py-0.5 font-mono text-[10px] text-[#242323]">
                        {MOVEMENT_TYPE_LABELS[m.movementType] ?? m.movementType}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono text-[#77736F]">
                      {m.previousQty}
                    </td>
                    <td
                      className={`px-3 py-2.5 text-right font-mono font-semibold ${
                        m.quantityDelta > 0 ? 'text-[#2F4430]' : 'text-[#A83D42]'
                      }`}
                    >
                      {m.quantityDelta > 0 ? `+${m.quantityDelta}` : m.quantityDelta}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono font-semibold text-[#171717]">
                      {m.balanceAfter}
                    </td>
                    <td className="px-3 py-2.5 text-[#242323]">
                      <p>{m.reason}</p>
                      {m.sourceBuybackId && (
                        <Link
                          href={`/admin/buybacks/${m.sourceBuybackId}`}
                          className="font-mono text-[10px] text-[#A83D42] hover:underline"
                        >
                          Source: {m.sourceBuybackRef ?? 'Buyback'}
                        </Link>
                      )}
                    </td>
                    <td className="px-3 py-2.5 text-[#77736F]">{m.performedByName}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </section>
    </div>
  );
}

function MetricCard({
  label,
  value,
  tone,
}: {
  label: string;
  value: number;
  tone?: 'ok' | 'warn' | 'danger';
}) {
  return (
    <div className="rounded-xl border border-[#E8E3DC] bg-white p-4">
      <span className="block font-mono text-[10px] uppercase tracking-[0.06em] text-[#77736F]">
        {label}
      </span>
      <span
        className={`mt-1.5 block font-mono text-2xl font-semibold ${
          tone === 'danger'
            ? 'text-[#A83D42]'
            : tone === 'warn'
              ? 'text-[#8E2F34]'
              : 'text-[#171717]'
        }`}
      >
        {value}
      </span>
    </div>
  );
}
