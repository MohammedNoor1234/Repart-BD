'use client';

import { useActionState, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AlertCircle, CheckCircle2, Loader2, Save } from 'lucide-react';
import {
  createProductAction,
  updateProductAction,
  type CatalogActionState,
} from '@/lib/catalog/actions';
import { slugifyProductName } from '@/lib/catalog/validation';
import type { AdminProductDetail, CatalogOptions } from '@/lib/catalog/queries';

interface Props {
  mode: 'create' | 'edit';
  options: CatalogOptions;
  product?: AdminProductDetail;
}

const INITIAL_STATE: CatalogActionState = { status: 'idle' };

export function AdminProductFormClient({ mode, options, product }: Props) {
  const router = useRouter();
  const actionFn = mode === 'create' ? createProductAction : updateProductAction;
  const [state, formAction, pending] = useActionState(actionFn, INITIAL_STATE);

  const [name, setName] = useState(product?.name ?? '');
  const [slug, setSlug] = useState(product?.slug ?? '');
  const [slugTouched, setSlugTouched] = useState(mode === 'edit');

  useEffect(() => {
    if (mode === 'create' && state.status === 'success' && state.productId) {
      router.push(`/admin/products/${state.productId}?created=1`);
    }
  }, [mode, router, state.productId, state.status]);

  const fe = state.fieldErrors ?? {};

  return (
    <form
      action={formAction}
      className="space-y-6 rounded-xl border border-[#E8E3DC] bg-white p-5 sm:p-6"
    >
      {mode === 'edit' && product && (
        <input type="hidden" name="productId" value={product.id} />
      )}

      {state.status === 'success' && state.message && (
        <div className="flex items-center gap-2 rounded-lg border border-[#849B83]/45 bg-[#849B83]/15 p-3 text-xs text-[#2F4430]">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{state.message}</span>
        </div>
      )}
      {state.status === 'error' && state.message && (
        <div className="flex items-center gap-2 rounded-lg border border-[#A83D42]/35 bg-[#A83D42]/[0.06] p-3 text-xs text-[#8E2F34]">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{state.message}</span>
        </div>
      )}

      {/* Core Identification */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="sm:col-span-2">
          <label htmlFor="pf-name" className="block text-[11px] font-medium text-[#242323]">
            Product Name *
          </label>
          <input
            id="pf-name"
            name="name"
            required
            value={name}
            onChange={(e) => {
              const v = e.target.value;
              setName(v);
              if (!slugTouched) setSlug(slugifyProductName(v));
            }}
            placeholder="e.g., Samsung 8GB DDR4-3200 SO-DIMM"
            className="mt-1 w-full rounded-lg border border-[#E8E3DC] bg-[#F8F6F2]/40 px-3 py-2 text-xs text-[#171717] focus:border-[#A83D42] focus:bg-white focus:outline-none"
          />
          {fe.name && <p className="mt-1 text-[11px] text-[#A83D42]">{fe.name}</p>}
        </div>

        <div>
          <label htmlFor="pf-sku" className="block text-[11px] font-medium text-[#242323]">
            SKU *
          </label>
          <input
            id="pf-sku"
            name="sku"
            required
            defaultValue={product?.sku ?? ''}
            placeholder="RPB-RAM-101"
            className="mt-1 w-full rounded-lg border border-[#E8E3DC] bg-[#F8F6F2]/40 px-3 py-2 font-mono text-xs uppercase text-[#171717] focus:border-[#A83D42] focus:bg-white focus:outline-none"
          />
          {fe.sku && <p className="mt-1 text-[11px] text-[#A83D42]">{fe.sku}</p>}
        </div>

        <div>
          <label htmlFor="pf-slug" className="block text-[11px] font-medium text-[#242323]">
            URL Slug *
          </label>
          <input
            id="pf-slug"
            name="slug"
            required
            value={slug}
            onChange={(e) => {
              setSlugTouched(true);
              setSlug(e.target.value);
            }}
            placeholder="samsung-8gb-ddr4-3200"
            className="mt-1 w-full rounded-lg border border-[#E8E3DC] bg-[#F8F6F2]/40 px-3 py-2 font-mono text-xs text-[#171717] focus:border-[#A83D42] focus:bg-white focus:outline-none"
          />
          {fe.slug && <p className="mt-1 text-[11px] text-[#A83D42]">{fe.slug}</p>}
        </div>
      </div>

      {/* Taxonomy, Pricing & Status */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <label htmlFor="pf-cat" className="block text-[11px] font-medium text-[#242323]">
            Category *
          </label>
          <select
            id="pf-cat"
            name="categoryId"
            required
            defaultValue={product?.categoryId ?? ''}
            className="mt-1 w-full rounded-lg border border-[#E8E3DC] bg-white px-3 py-2 text-xs text-[#171717]"
          >
            <option value="">Select category...</option>
            {options.categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          {fe.categoryId && <p className="mt-1 text-[11px] text-[#A83D42]">{fe.categoryId}</p>}
        </div>

        <div>
          <label htmlFor="pf-brand" className="block text-[11px] font-medium text-[#242323]">
            Brand
          </label>
          <select
            id="pf-brand"
            name="brandId"
            defaultValue={product?.brandId ?? ''}
            className="mt-1 w-full rounded-lg border border-[#E8E3DC] bg-white px-3 py-2 text-xs text-[#171717]"
          >
            <option value="">Generic / Unbranded</option>
            {options.brands.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="pf-price" className="block text-[11px] font-medium text-[#242323]">
            Price (BDT) *
          </label>
          <input
            id="pf-price"
            name="priceBdt"
            type="number"
            min={0}
            step="1"
            required
            defaultValue={product?.priceBdt ?? 0}
            className="mt-1 w-full rounded-lg border border-[#E8E3DC] bg-[#F8F6F2]/40 px-3 py-2 font-mono text-xs text-[#171717] focus:border-[#A83D42] focus:bg-white focus:outline-none"
          />
          {fe.priceBdt && <p className="mt-1 text-[11px] text-[#A83D42]">{fe.priceBdt}</p>}
        </div>

        <div>
          <label htmlFor="pf-status" className="block text-[11px] font-medium text-[#242323]">
            Visibility Status *
          </label>
          <select
            id="pf-status"
            name="status"
            defaultValue={product?.status ?? 'draft'}
            className="mt-1 w-full rounded-lg border border-[#E8E3DC] bg-white px-3 py-2 text-xs text-[#171717]"
          >
            <option value="draft">Draft / Inactive</option>
            <option value="published">Published / Active</option>
            <option value="archived">Archived / Hidden</option>
          </select>
        </div>
      </div>

      {/* Stock, Grade & Test Status */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {mode === 'create' ? (
          <>
            <div>
              <label htmlFor="pf-init-stock" className="block text-[11px] font-medium text-[#242323]">
                Opening Stock Qty
              </label>
              <input
                id="pf-init-stock"
                name="initialStockQty"
                type="number"
                min={0}
                step="1"
                defaultValue={0}
                className="mt-1 w-full rounded-lg border border-[#E8E3DC] bg-[#F8F6F2]/40 px-3 py-2 font-mono text-xs text-[#171717]"
              />
            </div>
            <div>
              <label htmlFor="pf-init-reason" className="block text-[11px] font-medium text-[#242323]">
                Opening Stock Reason
              </label>
              <input
                id="pf-init-reason"
                name="initialStockReason"
                placeholder="Opening shelf count"
                className="mt-1 w-full rounded-lg border border-[#E8E3DC] bg-[#F8F6F2]/40 px-3 py-2 text-xs text-[#171717]"
              />
            </div>
          </>
        ) : (
          <div className="sm:col-span-2 rounded-lg border border-[#E8E3DC] bg-[#F8F6F2] px-3.5 py-2.5 text-xs">
            <span className="block font-mono text-[10px] uppercase text-[#77736F]">
              Tracked Stock Balance (Use Inventory Ledger to Adjust)
            </span>
            <span className="mt-0.5 block font-mono text-base font-semibold text-[#171717]">
              {product?.stockQty ?? 0} units{' '}
              <span className="text-[11px] font-normal text-[#77736F]">
                (Reserved: {product?.reservedQty ?? 0})
              </span>
            </span>
          </div>
        )}

        <div>
          <label htmlFor="pf-min-stock" className="block text-[11px] font-medium text-[#242323]">
            Low-Stock Threshold
          </label>
          <input
            id="pf-min-stock"
            name="minStockThreshold"
            type="number"
            min={0}
            step="1"
            defaultValue={product?.minStockThreshold ?? 2}
            className="mt-1 w-full rounded-lg border border-[#E8E3DC] bg-[#F8F6F2]/40 px-3 py-2 font-mono text-xs text-[#171717]"
          />
        </div>

        <div>
          <label htmlFor="pf-grade" className="block text-[11px] font-medium text-[#242323]">
            Condition Grade *
          </label>
          <select
            id="pf-grade"
            name="conditionGrade"
            defaultValue={product?.conditionGrade ?? 'B'}
            className="mt-1 w-full rounded-lg border border-[#E8E3DC] bg-white px-3 py-2 text-xs text-[#171717]"
          >
            <option value="A">Grade A (Like New)</option>
            <option value="B">Grade B (Light Wear)</option>
            <option value="C">Grade C (Used / Functional)</option>
            <option value="D">Grade D (Defect / Donor)</option>
            <option value="E">Grade E (Parts / Salvage)</option>
          </select>
        </div>

        <div>
          <label htmlFor="pf-test" className="block text-[11px] font-medium text-[#242323]">
            Test Status *
          </label>
          <select
            id="pf-test"
            name="testStatus"
            defaultValue={product?.testStatus ?? 'untested'}
            className="mt-1 w-full rounded-lg border border-[#E8E3DC] bg-white px-3 py-2 text-xs text-[#171717]"
          >
            <option value="tested_working">Tested Working</option>
            <option value="partially_tested">Partially Tested</option>
            <option value="untested">Untested</option>
            <option value="failed_donor">Failed / Donor</option>
            <option value="recycling_only">Recycling Only (Not Sellable)</option>
          </select>
        </div>
      </div>

      {/* Descriptions & Disclosure */}
      <div className="space-y-4">
        <div>
          <label htmlFor="pf-short" className="block text-[11px] font-medium text-[#242323]">
            Short Description (shown on product cards) *
          </label>
          <input
            id="pf-short"
            name="shortDescription"
            required
            defaultValue={product?.shortDescription ?? ''}
            placeholder="Concise summary of part specs and verified test outcome..."
            className="mt-1 w-full rounded-lg border border-[#E8E3DC] bg-[#F8F6F2]/40 px-3 py-2 text-xs text-[#171717] focus:border-[#A83D42] focus:bg-white focus:outline-none"
          />
          {fe.shortDescription && (
            <p className="mt-1 text-[11px] text-[#A83D42]">{fe.shortDescription}</p>
          )}
        </div>

        <div>
          <label htmlFor="pf-desc" className="block text-[11px] font-medium text-[#242323]">
            Full Description
          </label>
          <textarea
            id="pf-desc"
            name="description"
            rows={4}
            defaultValue={product?.description ?? ''}
            placeholder="Detailed part history, dimensions, connector pinout, and usage notes..."
            className="mt-1 w-full rounded-lg border border-[#E8E3DC] bg-[#F8F6F2]/40 px-3 py-2 text-xs text-[#171717] focus:border-[#A83D42] focus:bg-white focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="pf-test-notes" className="block text-[11px] font-medium text-[#242323]">
              Technician Test Notes
            </label>
            <textarea
              id="pf-test-notes"
              name="testNotes"
              rows={3}
              defaultValue={product?.testNotes ?? ''}
              placeholder="Bench tests run, voltage/SMART/MemTest readings..."
              className="mt-1 w-full rounded-lg border border-[#E8E3DC] bg-[#F8F6F2]/40 px-3 py-2 text-xs text-[#171717]"
            />
          </div>
          <div>
            <label htmlFor="pf-defects" className="block text-[11px] font-medium text-[#242323]">
              Disclosed Defects / Limitations
            </label>
            <textarea
              id="pf-defects"
              name="knownDefects"
              rows={3}
              defaultValue={product?.knownDefects ?? ''}
              placeholder="Any scratches, missing brackets, or cosmetic blemishes..."
              className="mt-1 w-full rounded-lg border border-[#E8E3DC] bg-[#F8F6F2]/40 px-3 py-2 text-xs text-[#171717]"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <label htmlFor="pf-warranty" className="block text-[11px] font-medium text-[#242323]">
              Testing Warranty (Days)
            </label>
            <input
              id="pf-warranty"
              name="warrantyDays"
              type="number"
              min={0}
              max={365}
              defaultValue={product?.warrantyDays ?? 7}
              className="mt-1 w-full rounded-lg border border-[#E8E3DC] bg-[#F8F6F2]/40 px-3 py-2 font-mono text-xs text-[#171717]"
            />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="pf-shipping" className="block text-[11px] font-medium text-[#242323]">
              Shipping Info
            </label>
            <input
              id="pf-shipping"
              name="shippingInfo"
              defaultValue={
                product?.shippingInfo ??
                'Standard courier delivery across Bangladesh (2-5 business days).'
              }
              className="mt-1 w-full rounded-lg border border-[#E8E3DC] bg-[#F8F6F2]/40 px-3 py-2 text-xs text-[#171717]"
            />
          </div>
        </div>

        <div className="flex flex-wrap gap-6 border-t border-[#E8E3DC] pt-4 text-xs text-[#242323]">
          <label className="inline-flex items-center gap-2">
            <input
              type="checkbox"
              name="returnEligible"
              defaultChecked={product?.returnEligible ?? true}
              className="h-4 w-4 accent-[#A83D42]"
            />
            <span>Eligible for testing return</span>
          </label>
          <label className="inline-flex items-center gap-2">
            <input
              type="checkbox"
              name="compatibilityUncertain"
              defaultChecked={product?.compatibilityUncertain ?? false}
              className="h-4 w-4 accent-[#A83D42]"
            />
            <span>Show compatibility verification warning</span>
          </label>
          <label className="inline-flex items-center gap-2">
            <input
              type="checkbox"
              name="isFeatured"
              defaultChecked={product?.isFeatured ?? false}
              className="h-4 w-4 accent-[#A83D42]"
            />
            <span>Feature on homepage</span>
          </label>
        </div>
      </div>

      <div className="flex items-center justify-end gap-3 border-t border-[#E8E3DC] pt-4">
        <button
          type="submit"
          disabled={pending}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#171717] px-5 py-2.5 text-xs font-medium text-[#F8F6F2] transition-colors hover:bg-[#A83D42] disabled:opacity-50"
        >
          {pending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
          <span>{mode === 'create' ? 'Create Product' : 'Save Changes'}</span>
        </button>
      </div>
    </form>
  );
}
