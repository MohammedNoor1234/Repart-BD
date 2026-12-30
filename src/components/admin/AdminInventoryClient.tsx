'use client';

import { useActionState, useRef, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowUpRight,
  Loader2,
  Lock,
  Recycle,
  Search,
  ShieldCheck,
  Sliders,
} from 'lucide-react';
import { StatusBanner } from '@/components/shared/StatusBanner';
import {
  adjustInventoryAction,
  promoteRecoveredComponentAction,
  updateLowStockThresholdAction,
  type CatalogActionState,
} from '@/lib/catalog/actions';
import {
  getComponentPromotionEligibility,
  getStockAvailability,
  MOVEMENT_TYPE_LABELS,
  type InventoryMovementType,
} from '@/lib/catalog/validation';
import { getToneBadgeClasses } from '@/lib/domain/customer-guidance';
import { formatBdt } from '@/lib/domain/pricing';
import type {
  AdminProductListItem,
  CatalogOptions,
  RecoverableComponentRow,
} from '@/lib/catalog/queries';

const INITIAL_STATE: CatalogActionState = { status: 'idle' };

export function AdminStockAdjustmentForm({
  products,
  defaultProductId,
}: {
  products: AdminProductListItem[];
  defaultProductId?: string;
}) {
  const [state, formAction, pending] = useActionState(
    adjustInventoryAction,
    INITIAL_STATE
  );
  const [selectedId, setSelectedId] = useState(
    defaultProductId || products[0]?.id || ''
  );
  const [direction, setDirection] = useState<'increase' | 'decrease'>('increase');
  const [qty, setQty] = useState(1);
  const [movementType, setMovementType] = useState<InventoryMovementType>('manual_adjustment');
  const [reason, setReason] = useState('');
  const [confirmOpen, setConfirmOpen] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const confirmedSubmitRef = useRef(false);

  const selected = products.find((p) => p.id === selectedId);
  const currentStock = selected?.stockQty ?? 0;
  const projectedStock =
    direction === 'increase' ? currentStock + qty : currentStock - qty;

  return (
    <form
      ref={formRef}
      action={formAction}
      onSubmit={(e) => {
        if (confirmedSubmitRef.current) {
          confirmedSubmitRef.current = false;
          return;
        }
        e.preventDefault();
        if (projectedStock < 0 || !selected || reason.trim().length < 3) {
          formRef.current?.reportValidity();
          return;
        }
        setConfirmOpen(true);
      }}
      className="space-y-4 rounded-xl border border-[#E8E3DC] bg-white p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="flex items-center gap-2 text-sm font-semibold text-[#171717]">
            <Sliders className="h-4 w-4 text-[#A83D42]" />
            <span>Record Stock Adjustment (Atomic RPC)</span>
          </h2>
          <p className="mt-0.5 text-[11px] text-[#77736F]">
            Every adjustment writes an immutable ledger entry via <code className="font-mono">adjust_inventory_atomic()</code>.
          </p>
        </div>
        {selected && (
          <div className="rounded-lg border border-[#E8E3DC] bg-[#F8F6F2] px-3 py-1.5 font-mono text-xs">
            <span className="text-[#77736F]">{currentStock}</span>
            <span className="mx-1.5 text-[#A83D42]">→</span>
            <strong className={projectedStock < 0 ? 'text-[#A83D42]' : 'text-[#2F4430]'}>
              {projectedStock}
            </strong>
          </div>
        )}
      </div>

      <StatusBanner state={state} radius="lg" />

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
        <div className="sm:col-span-4">
          <label htmlFor="adj-prod" className="block text-[11px] font-medium text-[#242323]">
            Product / SKU *
          </label>
          <select
            id="adj-prod"
            name="productId"
            required
            value={selectedId}
            onChange={(e) => setSelectedId(e.target.value)}
            className="mt-1 w-full rounded-lg border border-[#E8E3DC] bg-white px-3 py-2 text-xs text-[#171717]"
          >
            {products.map((p) => (
              <option key={p.id} value={p.id}>
                {p.sku} — {p.name} ({p.stockQty} in stock)
              </option>
            ))}
          </select>
        </div>

        <div className="sm:col-span-2">
          <label htmlFor="adj-dir" className="block text-[11px] font-medium text-[#242323]">
            Direction *
          </label>
          <select
            id="adj-dir"
            name="direction"
            value={direction}
            onChange={(e) =>
              setDirection(e.target.value === 'decrease' ? 'decrease' : 'increase')
            }
            className="mt-1 w-full rounded-lg border border-[#E8E3DC] bg-white px-3 py-2 text-xs text-[#171717]"
          >
            <option value="increase">+ Increase</option>
            <option value="decrease">− Decrease</option>
          </select>
        </div>

        <div className="sm:col-span-2">
          <label htmlFor="adj-qty" className="block text-[11px] font-medium text-[#242323]">
            Quantity *
          </label>
          <input
            id="adj-qty"
            name="quantity"
            type="number"
            min={1}
            max={10000}
            required
            value={qty}
            onChange={(e) => setQty(Math.max(1, Number(e.target.value) || 1))}
            className="mt-1 w-full rounded-lg border border-[#E8E3DC] bg-[#F8F6F2]/40 px-3 py-2 font-mono text-xs text-[#171717]"
          />
        </div>

        <div className="sm:col-span-2">
          <label htmlFor="adj-type" className="block text-[11px] font-medium text-[#242323]">
            Movement Type *
          </label>
          <select
            id="adj-type"
            name="movementType"
            value={movementType}
            onChange={(e) => setMovementType(e.target.value as InventoryMovementType)}
            className="mt-1 w-full rounded-lg border border-[#E8E3DC] bg-white px-3 py-2 text-xs text-[#171717]"
          >
            <option value="manual_adjustment">{MOVEMENT_TYPE_LABELS.manual_adjustment}</option>
            <option value="damaged_writeoff">{MOVEMENT_TYPE_LABELS.damaged_writeoff}</option>
            <option value="return_restock">{MOVEMENT_TYPE_LABELS.return_restock}</option>
            <option value="order_restore">{MOVEMENT_TYPE_LABELS.order_restore}</option>
          </select>
        </div>

        <div className="sm:col-span-2">
          <label htmlFor="adj-cost" className="block text-[11px] font-medium text-[#242323]">
            Unit Cost (BDT)
          </label>
          <input
            id="adj-cost"
            name="unitCostBdt"
            type="number"
            min={0}
            step="1"
            placeholder="Optional"
            className="mt-1 w-full rounded-lg border border-[#E8E3DC] bg-[#F8F6F2]/40 px-3 py-2 font-mono text-xs text-[#171717]"
          />
        </div>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
        <div className="flex-1">
          <label htmlFor="adj-reason" className="block text-[11px] font-medium text-[#242323]">
            Mandatory Reason *
          </label>
          <input
            id="adj-reason"
            name="reason"
            required
            minLength={3}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="e.g., Physical recount discrepancy, ESD damage write-off, supplier restock..."
            className="mt-1 w-full rounded-lg border border-[#E8E3DC] bg-[#F8F6F2]/40 px-3 py-2 text-xs text-[#171717] focus:border-[#A83D42] focus:bg-white focus:outline-none"
          />
        </div>
        <button
          type="submit"
          disabled={pending || products.length === 0 || projectedStock < 0}
          className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg bg-[#171717] px-5 py-2 text-xs font-medium text-[#F8F6F2] hover:bg-[#A83D42] disabled:opacity-45"
        >
          {pending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
          <span>Review &amp; Apply</span>
        </button>
      </div>
      {projectedStock < 0 && (
        <p className="flex items-center gap-1.5 text-[11px] text-[#A83D42]">
          <AlertTriangle className="h-3.5 w-3.5" />
          <span>Adjustment blocked: stock cannot drop below 0.</span>
        </p>
      )}

      {/* Confirmation Dialog before committing stock change */}
      {confirmOpen && selected && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="stock-confirm-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#171717]/45 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-md space-y-4 rounded-2xl border border-[#E8E3DC] bg-white p-6 shadow-xl">
            <h3 id="stock-confirm-title" className="font-serif text-2xl text-[#171717]">
              Confirm Stock Adjustment
            </h3>
            <dl className="space-y-2 rounded-xl bg-[#F8F6F2] p-4 text-xs">
              <div className="flex justify-between gap-2">
                <dt className="text-[#77736F]">Product / SKU</dt>
                <dd className="text-right font-medium text-[#171717]">
                  {selected.sku} — {selected.name}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-[#77736F]">Balance Change</dt>
                <dd className="font-mono font-semibold text-[#171717]">
                  {currentStock} →{' '}
                  <span className={direction === 'increase' ? 'text-[#2F4430]' : 'text-[#A83D42]'}>
                    {projectedStock}
                  </span>{' '}
                  ({direction === 'increase' ? `+${qty}` : `-${qty}`})
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-[#77736F]">Movement Type</dt>
                <dd className="text-[#171717]">{MOVEMENT_TYPE_LABELS[movementType]}</dd>
              </div>
              <div className="border-t border-[#E8E3DC] pt-2">
                <dt className="text-[#77736F]">Mandatory Reason</dt>
                <dd className="mt-0.5 text-[#171717]">{reason}</dd>
              </div>
            </dl>
            <div className="flex flex-wrap justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmOpen(false)}
                className="rounded-lg border border-[#E8E3DC] px-4 py-2 text-xs font-medium text-[#77736F] hover:text-[#171717]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  setConfirmOpen(false);
                  confirmedSubmitRef.current = true;
                  formRef.current?.requestSubmit();
                }}
                className="rounded-lg bg-[#A83D42] px-4 py-2 text-xs font-semibold text-white hover:bg-[#8E2F34]"
              >
                Confirm Adjustment
              </button>
            </div>
          </div>
        </div>
      )}
    </form>
  );
}

export function AdminStockLevelsTable({
  products,
}: {
  products: AdminProductListItem[];
}) {
  const [query, setQuery] = useState('');
  const [stockFilter, setStockFilter] = useState<'all' | 'in_stock' | 'low_stock' | 'out_of_stock'>(
    'all'
  );

  const filtered = products.filter((p) => {
    const avail = getStockAvailability(p.stockQty, p.minStockThreshold);
    if (stockFilter !== 'all' && avail.status !== stockFilter) return false;
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (
      p.name.toLowerCase().includes(q) ||
      p.sku.toLowerCase().includes(q) ||
      p.categoryName.toLowerCase().includes(q)
    );
  });

  return (
    <section className="space-y-4 rounded-xl border border-[#E8E3DC] bg-white p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-[#171717]">Current Stock Levels &amp; Thresholds</h2>
          <p className="text-[11px] text-[#77736F]">
            Search tracked SKUs, filter by availability, and configure low-stock alert thresholds.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <div className="relative">
            <Search
              className="pointer-events-none absolute top-2 left-2.5 h-3.5 w-3.5 text-[#77736F]"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search SKU or name..."
              aria-label="Search inventory SKUs"
              className="rounded-lg border border-[#E8E3DC] bg-[#F8F6F2]/40 py-1.5 pr-3 pl-8 text-xs text-[#171717] focus:border-[#A83D42] focus:bg-white focus:outline-none"
            />
          </div>
          <select
            value={stockFilter}
            onChange={(e) =>
              setStockFilter(
                e.target.value as 'all' | 'in_stock' | 'low_stock' | 'out_of_stock'
              )
            }
            aria-label="Filter inventory by availability"
            className="rounded-lg border border-[#E8E3DC] bg-white px-2.5 py-1.5 text-xs text-[#171717]"
          >
            <option value="all">All Stock States</option>
            <option value="in_stock">In stock</option>
            <option value="low_stock">Low stock</option>
            <option value="out_of_stock">Out of stock</option>
          </select>
        </div>
      </div>

      <div className="overflow-x-auto">
        {filtered.length === 0 ? (
          <p className="py-6 text-center text-xs text-[#77736F]">
            No products match your search or stock filter.
          </p>
        ) : (
          <table className="w-full min-w-[780px] text-left text-xs">
            <thead className="border-b border-[#E8E3DC] bg-[#F8F6F2] font-mono text-[10px] uppercase tracking-[0.06em] text-[#77736F]">
              <tr>
                <th className="px-3 py-2.5">SKU / Product</th>
                <th className="px-3 py-2.5">Category</th>
                <th className="px-3 py-2.5 text-right">Stock</th>
                <th className="px-3 py-2.5">Availability</th>
                <th className="px-3 py-2.5">Low-Stock Threshold</th>
                <th className="px-3 py-2.5 text-right">Quick Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E8E3DC]">
              {filtered.map((p) => {
                const avail = getStockAvailability(p.stockQty, p.minStockThreshold);
                return (
                  <tr key={p.id} className="hover:bg-[#F8F6F2]/50">
                    <td className="px-3 py-2.5">
                      <Link
                        href={`/admin/products/${p.id}`}
                        className="font-medium text-[#171717] hover:text-[#A83D42]"
                      >
                        {p.name}
                      </Link>
                      <span className="block font-mono text-[10px] text-[#77736F]">{p.sku}</span>
                    </td>
                    <td className="px-3 py-2.5 text-[#77736F]">{p.categoryName}</td>
                    <td className="px-3 py-2.5 text-right font-mono font-semibold text-[#171717]">
                      {p.stockQty}
                    </td>
                    <td className="px-3 py-2.5">
                      <span
                        className={`inline-flex rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-medium ${getToneBadgeClasses(
                          avail.tone
                        )}`}
                      >
                        {avail.label}
                      </span>
                    </td>
                    <td className="px-3 py-2.5">
                      <InlineThresholdForm productId={p.id} current={p.minStockThreshold} />
                    </td>
                    <td className="px-3 py-2.5 text-right">
                      <Link
                        href={`/admin/inventory?product=${p.id}`}
                        className="inline-flex rounded-lg border border-[#E8E3DC] bg-white px-2.5 py-1 text-[11px] font-medium text-[#171717] hover:border-[#A83D42] hover:text-[#A83D42]"
                      >
                        Adjust
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </section>
  );
}

function InlineThresholdForm({
  productId,
  current,
}: {
  productId: string;
  current: number;
}) {
  const [state, formAction, pending] = useActionState(
    updateLowStockThresholdAction,
    INITIAL_STATE
  );
  return (
    <form action={formAction} className="flex flex-col gap-1">
      <input type="hidden" name="productId" value={productId} />
      <div className="flex items-center gap-1.5">
        <input
          name="minStockThreshold"
          type="number"
          min={0}
          max={10000}
          defaultValue={current}
          aria-label="Low-stock threshold"
          className="w-16 rounded-md border border-[#E8E3DC] bg-white px-2 py-1 font-mono text-[11px] text-[#171717]"
        />
        <button
          type="submit"
          disabled={pending}
          className="rounded-md border border-[#E8E3DC] bg-[#F8F6F2] px-2 py-1 text-[10.5px] font-medium text-[#171717] hover:border-[#171717] disabled:opacity-50"
        >
          {pending ? '...' : 'Save'}
        </button>
      </div>
      {state.status !== 'idle' && state.message && (
        <span
          className={`text-[10px] ${state.status === 'success' ? 'text-[#2F4430]' : 'text-[#A83D42]'}`}
        >
          {state.message}
        </span>
      )}
    </form>
  );
}

export function AdminRecoveryPromotionQueue({
  components,
  products,
  options,
}: {
  components: RecoverableComponentRow[];
  products: AdminProductListItem[];
  options: CatalogOptions;
}) {
  return (
    <section
      id="recovery"
      className="space-y-4 rounded-xl border border-[#E8E3DC] bg-white p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E8E3DC] pb-3">
        <div>
          <h2 className="flex items-center gap-2 text-sm font-semibold text-[#171717]">
            <Recycle className="h-4 w-4 text-[#849B83]" />
            <span>Recovered Components → Inventory Promotion</span>
          </h2>
          <p className="mt-0.5 text-[11px] text-[#77736F]">
            Only purchase-verified buybacks may enter inventory. <code className="font-mono">recycling_only</code> is blocked; <code className="font-mono">untested</code> / <code className="font-mono">failed_donor</code> can only be staged as Draft.
          </p>
        </div>
        <span className="font-mono text-[10.5px] text-[#77736F]">
          {components.filter((c) => !c.addedToInventory).length} pending
        </span>
      </div>

      {components.length === 0 ? (
        <p className="py-4 text-center text-xs text-[#77736F]">
          No recovered components logged yet. Open a recovery batch on a paid buyback in{' '}
          <Link href="/admin/buybacks" className="font-medium text-[#A83D42] underline">
            Admin Buybacks
          </Link>
          .
        </p>
      ) : (
        <div className="space-y-3">
          {components.map((comp) => (
            <ComponentPromotionCard
              key={comp.id}
              comp={comp}
              products={products}
              options={options}
            />
          ))}
        </div>
      )}
    </section>
  );
}

function ComponentPromotionCard({
  comp,
  products,
  options,
}: {
  comp: RecoverableComponentRow;
  products: AdminProductListItem[];
  options: CatalogOptions;
}) {
  const [state, formAction, pending] = useActionState(
    promoteRecoveredComponentAction,
    INITIAL_STATE
  );
  const [mode, setMode] = useState<'existing_product' | 'new_product'>('new_product');

  const eligibility = getComponentPromotionEligibility({
    addedToInventory: comp.addedToInventory,
    purchaseVerified: comp.purchaseVerified,
    buybackStatus: comp.buybackStatus,
    testStatus: comp.testStatus,
  });

  const existingTargets = eligibility.canPublishDirectly
    ? products
    : products.filter((p) => p.status !== 'published');

  return (
    <div className="space-y-3 rounded-lg border border-[#E8E3DC] bg-[#F8F6F2]/45 p-4 text-xs">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="font-semibold text-[#171717]">
            {comp.componentName}{' '}
            <span className="font-mono text-[11px] font-normal text-[#77736F]">
              ×{comp.quantity}
            </span>
          </p>
          <p className="mt-0.5 text-[11px] text-[#77736F]">
            Source:{' '}
            <Link
              href={`/admin/buybacks/${comp.buybackRequestId}`}
              className="font-mono font-medium text-[#A83D42] hover:underline"
            >
              {comp.buybackRef}
            </Link>{' '}
            ({comp.deviceLabel}) · Grade <strong>{comp.conditionGrade}</strong> ·{' '}
            <code className="font-mono">{comp.testStatus}</code> · Cost:{' '}
            <span className="font-mono">{formatBdt(comp.allocatedCostBdt)}</span>
          </p>
        </div>

        {comp.addedToInventory ? (
          <Link
            href={comp.productId ? `/admin/products/${comp.productId}` : '/admin/products'}
            className="inline-flex items-center gap-1 rounded-full border border-[#849B83]/45 bg-[#849B83]/18 px-2.5 py-0.5 font-mono text-[10px] font-medium text-[#2F4430]"
          >
            <ShieldCheck className="h-3 w-3" />
            <span>In Inventory</span>
            <ArrowUpRight className="h-3 w-3" />
          </Link>
        ) : eligibility.canPublishDirectly ? (
          <span className="inline-flex items-center gap-1 rounded-full border border-[#849B83]/45 bg-[#849B83]/18 px-2.5 py-0.5 font-mono text-[10px] text-[#2F4430]">
            <ShieldCheck className="h-3 w-3" /> Ready for Stock
          </span>
        ) : eligibility.canPromoteToDraft ? (
          <span className="inline-flex items-center gap-1 rounded-full border border-[#C65B60]/40 bg-[#C65B60]/12 px-2.5 py-0.5 font-mono text-[10px] text-[#8E2F34]">
            Draft Only
          </span>
        ) : (
          <span className="inline-flex items-center gap-1 rounded-full border border-[#A83D42]/35 bg-[#A83D42]/10 px-2.5 py-0.5 font-mono text-[10px] text-[#8E2F34]">
            <Lock className="h-3 w-3" /> Blocked
          </span>
        )}
      </div>

      <StatusBanner state={state} radius="lg" />

      {!comp.addedToInventory && !eligibility.canPromoteToDraft && (
        <p className="text-[11px] text-[#8E2F34]">{eligibility.reason}</p>
      )}

      {!comp.addedToInventory && eligibility.canPromoteToDraft && (
        <form action={formAction} className="space-y-3 border-t border-[#E8E3DC] pt-3">
          <input type="hidden" name="componentId" value={comp.id} />
          <div className="flex flex-wrap gap-3">
            <label className="inline-flex items-center gap-1.5 text-[11px] font-medium">
              <input
                type="radio"
                name="mode"
                value="new_product"
                checked={mode === 'new_product'}
                onChange={() => setMode('new_product')}
                className="accent-[#A83D42]"
              />
              <span>Create New Catalog Product</span>
            </label>
            <label className="inline-flex items-center gap-1.5 text-[11px] font-medium">
              <input
                type="radio"
                name="mode"
                value="existing_product"
                checked={mode === 'existing_product'}
                onChange={() => setMode('existing_product')}
                className="accent-[#A83D42]"
              />
              <span>Add Stock to Existing SKU</span>
            </label>
          </div>

          {mode === 'existing_product' ? (
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              <select
                name="targetProductId"
                required
                className="rounded-lg border border-[#E8E3DC] bg-white px-3 py-2 text-xs sm:col-span-2"
              >
                <option value="">Select target product...</option>
                {existingTargets.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.sku} — {p.name} ({p.status})
                  </option>
                ))}
              </select>
              <button
                type="submit"
                disabled={pending || existingTargets.length === 0}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#2F4430] px-3 py-2 text-xs font-medium text-white hover:bg-[#1F3020] disabled:opacity-50"
              >
                {pending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                <span>Add +{comp.quantity} Units</span>
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-6">
              <input
                name="sku"
                required
                placeholder="New SKU (RPB-REC-001)"
                className="rounded-lg border border-[#E8E3DC] bg-white px-3 py-2 font-mono text-xs uppercase sm:col-span-2"
              />
              <input
                name="name"
                required
                defaultValue={comp.componentName}
                placeholder="Catalog name"
                className="rounded-lg border border-[#E8E3DC] bg-white px-3 py-2 text-xs sm:col-span-2"
              />
              <select
                name="categoryId"
                required
                defaultValue={comp.categoryId ?? ''}
                className="rounded-lg border border-[#E8E3DC] bg-white px-3 py-2 text-xs sm:col-span-2"
              >
                <option value="">Category...</option>
                {options.categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
              <input
                name="priceBdt"
                type="number"
                min={0}
                required
                placeholder="Sell price BDT *"
                className="rounded-lg border border-[#E8E3DC] bg-white px-3 py-2 font-mono text-xs"
              />
              <input
                name="warrantyDays"
                type="number"
                min={0}
                defaultValue={eligibility.canPublishDirectly ? 7 : 0}
                placeholder="Warranty days"
                className="rounded-lg border border-[#E8E3DC] bg-white px-3 py-2 font-mono text-xs"
              />
              <select
                name="status"
                defaultValue="draft"
                className="rounded-lg border border-[#E8E3DC] bg-white px-3 py-2 text-xs sm:col-span-2"
              >
                <option value="draft">Save as Draft (Recommended)</option>
                {eligibility.canPublishDirectly && (
                  <option value="published">Publish Immediately</option>
                )}
              </select>
              <button
                type="submit"
                disabled={pending}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#171717] px-3 py-2 text-xs font-medium text-[#F8F6F2] hover:bg-[#A83D42] disabled:opacity-50 sm:col-span-2"
              >
                {pending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                <span>Create &amp; Stock</span>
              </button>
            </div>
          )}
        </form>
      )}
    </div>
  );
}
