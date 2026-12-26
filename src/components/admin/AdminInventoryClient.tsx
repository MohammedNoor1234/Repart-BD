'use client';

import { useActionState, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  Loader2,
  Lock,
  Recycle,
  ShieldCheck,
  Sliders,
} from 'lucide-react';
import {
  adjustInventoryAction,
  promoteRecoveredComponentAction,
  type CatalogActionState,
} from '@/lib/catalog/actions';
import {
  getComponentPromotionEligibility,
  MOVEMENT_TYPE_LABELS,
} from '@/lib/catalog/validation';
import { formatBdt } from '@/lib/domain/pricing';
import type {
  AdminProductListItem,
  CatalogOptions,
  RecoverableComponentRow,
} from '@/lib/catalog/queries';

const INITIAL_STATE: CatalogActionState = { status: 'idle' };

function StatusBanner({ state }: { state: CatalogActionState }) {
  if (state.status === 'idle' || !state.message) return null;
  const ok = state.status === 'success';
  return (
    <div
      className={`flex items-center gap-2 rounded-lg border p-3 text-xs ${
        ok
          ? 'border-[#849B83]/45 bg-[#849B83]/15 text-[#2F4430]'
          : 'border-[#A83D42]/35 bg-[#A83D42]/[0.06] text-[#8E2F34]'
      }`}
    >
      {ok ? <CheckCircle2 className="h-4 w-4 shrink-0" /> : <AlertCircle className="h-4 w-4 shrink-0" />}
      <span>{state.message}</span>
    </div>
  );
}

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

  const selected = products.find((p) => p.id === selectedId);
  const currentStock = selected?.stockQty ?? 0;
  const projectedStock =
    direction === 'increase' ? currentStock + qty : currentStock - qty;

  return (
    <form
      action={formAction}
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

      <StatusBanner state={state} />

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
            defaultValue="manual_adjustment"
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
          <span>Apply Adjustment</span>
        </button>
      </div>
      {projectedStock < 0 && (
        <p className="flex items-center gap-1.5 text-[11px] text-[#A83D42]">
          <AlertTriangle className="h-3.5 w-3.5" />
          <span>Adjustment blocked: stock cannot drop below 0.</span>
        </p>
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

      <StatusBanner state={state} />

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
                className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#849B83] px-3 py-2 text-xs font-medium text-white hover:bg-[#6E846D] disabled:opacity-50"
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
