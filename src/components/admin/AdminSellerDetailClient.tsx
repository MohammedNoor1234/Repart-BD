'use client';

import { useActionState } from 'react';
import { Loader2, Save } from 'lucide-react';
import { StatusBanner } from '@/components/shared/StatusBanner';
import { getToneBadgeClasses } from '@/lib/domain/customer-guidance';
import { formatBdt } from '@/lib/domain/pricing';
import {
  adminRecordSellerPayoutAction,
  adminReviewSellerProductAction,
  adminUpdateSellerAction,
  type SellerActionState,
} from '@/lib/sellers/actions';
import {
  getSellerStatusTone,
  PAYOUT_STATUS_LABELS,
  SELLER_STATUS_LABELS,
  SELLER_STATUS_VALUES,
} from '@/lib/sellers/validation';
import type { AdminSellerRow, SellerPayoutRow, SellerProductRow } from '@/lib/sellers/queries';
import type { PayoutSummary } from '@/lib/sellers/commission';

const INITIAL_STATE: SellerActionState = { status: 'idle' };

export function AdminSellerDetailClient({
  seller,
  products,
  payouts,
  payoutSummary,
}: {
  seller: AdminSellerRow;
  products: SellerProductRow[];
  payouts: SellerPayoutRow[];
  payoutSummary: PayoutSummary;
}) {
  const [updState, updAction, updating] = useActionState(adminUpdateSellerAction, INITIAL_STATE);
  const [payState, payAction, recording] = useActionState(
    adminRecordSellerPayoutAction,
    INITIAL_STATE
  );

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-[#E8E3DC] bg-white p-6">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E8E3DC] pb-4">
          <div>
            <span className="font-mono text-[10.5px] uppercase text-[#A83D42]">Seller Profile</span>
            <h1 className="mt-1 font-serif text-3xl text-[#171717]">{seller.businessName}</h1>
            <p className="text-xs text-[#77736F]">
              {seller.contactPerson} · {seller.phone} · {seller.businessAddress}
            </p>
          </div>
          <span
            className={`rounded-full border px-3 py-1 font-mono text-xs font-medium ${getToneBadgeClasses(
              getSellerStatusTone(seller.status)
            )}`}
          >
            {SELLER_STATUS_LABELS[seller.status]}
          </span>
        </div>

        <form action={updAction} className="mt-5 space-y-3 text-xs">
          <input type="hidden" name="sellerId" value={seller.id} />
          <StatusBanner state={updState} radius="lg" />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <select
              name="status"
              defaultValue={seller.status}
              className="rounded-lg border border-[#E8E3DC] bg-white px-3 py-2"
            >
              {SELLER_STATUS_VALUES.map((s) => (
                <option key={s} value={s}>
                  {SELLER_STATUS_LABELS[s]}
                </option>
              ))}
            </select>
            <input
              name="commissionRatePct"
              type="number"
              step="0.5"
              min={0}
              max={50}
              defaultValue={seller.commissionRatePct}
              aria-label="Commission rate percent"
              className="rounded-lg border border-[#E8E3DC] px-3 py-2 font-mono"
            />
            <button
              type="submit"
              disabled={updating}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#171717] px-4 py-2 font-medium text-[#F8F6F2] hover:bg-[#A83D42]"
            >
              {updating ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
              <span>Save Decision &amp; Commission</span>
            </button>
          </div>
          <textarea
            name="adminNotes"
            rows={2}
            defaultValue={seller.adminNotes}
            placeholder="Private admin review notes (hidden from seller)..."
            className="w-full rounded-lg border border-[#E8E3DC] px-3 py-2 text-xs"
          />
        </form>
      </div>

      {/* Seller Product Review */}
      <section className="rounded-2xl border border-[#E8E3DC] bg-white p-5 space-y-3">
        <h2 className="text-sm font-semibold text-[#171717]">Seller Products ({products.length})</h2>
        {products.length === 0 ? (
          <p className="text-xs text-[#77736F]">No products submitted yet.</p>
        ) : (
          <div className="divide-y divide-[#E8E3DC]">
            {products.map((p) => (
              <ProductReviewRow key={p.id} product={p} sellerId={seller.id} />
            ))}
          </div>
        )}
      </section>

      {/* Commission & Payout Ledger */}
      <section className="rounded-2xl border border-[#E8E3DC] bg-white p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-[#171717]">Commission &amp; Payout Ledger</h2>
            <p className="text-[11px] text-[#77736F]">
              Auditable manual records only — no automated bank/MFS transfer is executed.
            </p>
          </div>
          <div className="flex gap-3 font-mono text-[11px]">
            <span>Gross: {formatBdt(payoutSummary.totalGrossBdt)}</span>
            <span className="text-[#2F4430]">Paid: {formatBdt(payoutSummary.paidPayoutBdt)}</span>
          </div>
        </div>

        <StatusBanner state={payState} radius="lg" />
        <form action={payAction} className="grid grid-cols-1 gap-2.5 rounded-xl bg-[#F8F6F2] p-4 text-xs sm:grid-cols-6">
          <input type="hidden" name="sellerId" value={seller.id} />
          <input
            name="grossAmountBdt"
            type="number"
            min={1}
            step="0.01"
            required
            placeholder="Gross BDT *"
            className="rounded-lg border border-[#E8E3DC] bg-white px-2.5 py-2 font-mono"
          />
          <input
            name="commissionRatePct"
            type="number"
            min={0}
            max={50}
            step="0.5"
            defaultValue={seller.commissionRatePct}
            required
            className="rounded-lg border border-[#E8E3DC] bg-white px-2.5 py-2 font-mono"
          />
          <select
            name="status"
            defaultValue="pending"
            className="rounded-lg border border-[#E8E3DC] bg-white px-2.5 py-2"
          >
            {Object.entries(PAYOUT_STATUS_LABELS).map(([k, lbl]) => (
              <option key={k} value={k}>
                {lbl}
              </option>
            ))}
          </select>
          <input
            name="referenceNote"
            placeholder="Order / settlement note..."
            className="rounded-lg border border-[#E8E3DC] bg-white px-2.5 py-2 sm:col-span-2"
          />
          <button
            type="submit"
            disabled={recording}
            className="rounded-lg bg-[#171717] px-3 py-2 font-medium text-[#F8F6F2] hover:bg-[#A83D42]"
          >
            {recording ? 'Saving...' : 'Record Entry'}
          </button>
        </form>

        {payouts.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[600px] text-left text-xs">
              <thead className="border-b border-[#E8E3DC] font-mono text-[10px] uppercase text-[#77736F]">
                <tr>
                  <th className="py-2 pr-3">Date</th>
                  <th className="py-2 pr-3 text-right">Gross</th>
                  <th className="py-2 pr-3 text-right">Comm.</th>
                  <th className="py-2 pr-3 text-right">Net</th>
                  <th className="py-2 pr-3">Status</th>
                  <th className="py-2">Note</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E8E3DC]">
                {payouts.map((po) => (
                  <tr key={po.id}>
                    <td className="py-2 pr-3 font-mono text-[10.5px] text-[#77736F]">
                      {new Date(po.createdAt).toLocaleDateString('en-BD')}
                    </td>
                    <td className="py-2 pr-3 text-right font-mono">{formatBdt(po.grossAmountBdt)}</td>
                    <td className="py-2 pr-3 text-right font-mono">{formatBdt(po.commissionBdt)}</td>
                    <td className="py-2 pr-3 text-right font-mono font-semibold text-[#2F4430]">
                      {formatBdt(po.netEarningBdt)}
                    </td>
                    <td className="py-2 pr-3">{PAYOUT_STATUS_LABELS[po.status]}</td>
                    <td className="py-2 text-[#77736F]">{po.referenceNote || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

function ProductReviewRow({ product, sellerId }: { product: SellerProductRow; sellerId: string }) {
  const [state, action, pending] = useActionState(adminReviewSellerProductAction, INITIAL_STATE);
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 py-3 text-xs">
      <div>
        <p className="font-medium text-[#171717]">{product.name}</p>
        <p className="font-mono text-[10.5px] text-[#77736F]">
          {product.sku} · {formatBdt(product.priceBdt)} · Stock: {product.stockQty} · {product.approvalStatus}
        </p>
        {state.message && (
          <p className={`mt-1 text-[10.5px] ${state.status === 'success' ? 'text-[#2F4430]' : 'text-[#A83D42]'}`}>
            {state.message}
          </p>
        )}
      </div>
      <div className="flex gap-2">
        <form action={action}>
          <input type="hidden" name="productId" value={product.id} />
          <input type="hidden" name="sellerId" value={sellerId} />
          <input type="hidden" name="approvalStatus" value="approved" />
          <input type="hidden" name="publish" value="true" />
          <button
            type="submit"
            disabled={pending}
            className="rounded-lg border border-[#849B83]/45 bg-[#849B83]/15 px-3 py-1.5 font-medium text-[#2F4430] hover:bg-[#849B83]/25"
          >
            Approve &amp; Publish
          </button>
        </form>
        <form action={action}>
          <input type="hidden" name="productId" value={product.id} />
          <input type="hidden" name="sellerId" value={sellerId} />
          <input type="hidden" name="approvalStatus" value="rejected" />
          <button
            type="submit"
            disabled={pending}
            className="rounded-lg border border-red-300 bg-red-50 px-3 py-1.5 font-medium text-red-900 hover:bg-red-100"
          >
            Reject
          </button>
        </form>
      </div>
    </div>
  );
}
