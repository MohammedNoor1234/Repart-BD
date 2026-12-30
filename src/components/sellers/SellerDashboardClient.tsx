'use client';

import { useActionState, useState } from 'react';
import { Archive, Loader2, PackagePlus, Pencil, ShieldCheck, X } from 'lucide-react';
import { StatusBanner } from '@/components/shared/StatusBanner';
import { getToneBadgeClasses } from '@/lib/domain/customer-guidance';
import { formatBdt } from '@/lib/domain/pricing';
import {
  sellerArchiveProductAction,
  sellerSubmitProductAction,
  sellerUpdateDraftProductAction,
  type SellerActionState,
} from '@/lib/sellers/actions';
import {
  getSellerStatusTone,
  PAYOUT_STATUS_LABELS,
  SELLER_STATUS_LABELS,
} from '@/lib/sellers/validation';
import type { SellerDashboardData, SellerProductRow } from '@/lib/sellers/queries';

const INITIAL_STATE: SellerActionState = { status: 'idle' };

export function SellerDashboardClient({ data }: { data: SellerDashboardData }) {
  const [prodState, prodAction, submitting] = useActionState(
    sellerSubmitProductAction,
    INITIAL_STATE
  );
  const [editState, editAction, editing] = useActionState(
    sellerUpdateDraftProductAction,
    INITIAL_STATE
  );
  const [archiveState, archiveAction, archiving] = useActionState(
    sellerArchiveProductAction,
    INITIAL_STATE
  );
  const [editingProduct, setEditingProduct] = useState<SellerProductRow | null>(null);
  const [confirmArchiveId, setConfirmArchiveId] = useState<string | null>(null);

  const seller = data.seller!;
  const isApproved = seller.status === 'approved';
  const s = data.payoutSummary;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E8E3DC] pb-5">
        <div>
          <span className="font-mono text-[10.5px] uppercase tracking-[0.12em] text-[#A83D42]">
            Seller Portal
          </span>
          <h1 className="mt-1 font-serif text-3xl text-[#171717]">{seller.businessName}</h1>
          <p className="text-xs text-[#77736F]">
            {seller.contactPerson} · {seller.phone} · Platform commission:{' '}
            <strong className="font-mono text-[#171717]">{seller.commissionRatePct}%</strong>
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

      {/* KPI Strip */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KpiBox label="Submitted SKUs" value={String(data.products.length)} />
        <KpiBox
          label="Gross Sales Recorded"
          value={formatBdt(s.totalGrossBdt)}
        />
        <KpiBox
          label="Pending / Approved Net"
          value={formatBdt(s.pendingPayoutBdt + s.approvedPayoutBdt)}
        />
        <KpiBox label="Paid Out Net" value={formatBdt(s.paidPayoutBdt)} />
      </div>

      {!isApproved && (
        <div className="flex items-start gap-2.5 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" />
          <p>
            Your seller status is <strong>{SELLER_STATUS_LABELS[seller.status]}</strong>. Product
            submissions unlock once an administrator approves your account.
          </p>
        </div>
      )}

      {/* Submit Product (Approved Sellers Only) */}
      {isApproved && (
        <form
          action={prodAction}
          className="space-y-4 rounded-2xl border border-[#E8E3DC] bg-white p-5 sm:p-6"
        >
          <div>
            <h2 className="flex items-center gap-2 text-sm font-semibold text-[#171717]">
              <PackagePlus className="h-4 w-4 text-[#A83D42]" />
              <span>Submit New Product (Draft for Admin Review)</span>
            </h2>
            <p className="mt-0.5 text-[11px] text-[#77736F]">
              Submitted listings start as <strong>Draft / Pending Review</strong>. Admins verify
              pricing, grading, and publish to the live catalog.
            </p>
          </div>
          <StatusBanner state={prodState} radius="lg" />
          <div className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-4">
            <input
              name="name"
              required
              placeholder="Product name *"
              className="rounded-lg border border-[#E8E3DC] px-3 py-2 sm:col-span-2"
            />
            <input
              name="sku"
              required
              placeholder="SKU (e.g. SLR-RAM-01) *"
              className="rounded-lg border border-[#E8E3DC] px-3 py-2 font-mono uppercase"
            />
            <select
              name="categoryId"
              required
              className="rounded-lg border border-[#E8E3DC] bg-white px-3 py-2"
            >
              <option value="">Category *</option>
              {data.categories.map((c) => (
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
              placeholder="Proposed price BDT *"
              className="rounded-lg border border-[#E8E3DC] px-3 py-2 font-mono"
            />
            <input
              name="initialStockQty"
              type="number"
              min={0}
              defaultValue={1}
              placeholder="Stock qty *"
              className="rounded-lg border border-[#E8E3DC] px-3 py-2 font-mono"
            />
            <select
              name="conditionGrade"
              defaultValue="B"
              className="rounded-lg border border-[#E8E3DC] bg-white px-3 py-2"
            >
              {['A', 'B', 'C', 'D', 'E'].map((g) => (
                <option key={g} value={g}>
                  Grade {g}
                </option>
              ))}
            </select>
            <select
              name="testStatus"
              defaultValue="tested_working"
              className="rounded-lg border border-[#E8E3DC] bg-white px-3 py-2"
            >
              <option value="tested_working">Tested Working</option>
              <option value="partially_tested">Partially Tested</option>
              <option value="untested">Untested</option>
              <option value="failed_donor">Failed / Donor</option>
            </select>
            <input
              name="shortDescription"
              required
              placeholder="Short description *"
              className="rounded-lg border border-[#E8E3DC] px-3 py-2 sm:col-span-3"
            />
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#171717] px-4 py-2 font-medium text-[#F8F6F2] hover:bg-[#A83D42] disabled:opacity-50"
            >
              {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              <span>Submit Draft</span>
            </button>
          </div>
        </form>
      )}

      {/* Seller Products */}
      <section className="rounded-2xl border border-[#E8E3DC] bg-white p-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-sm font-semibold text-[#171717]">Your Products &amp; Inventory</h2>
          <p className="text-[11px] text-[#77736F]">
            Draft listings can be edited before approval; archiving safely hides listings without breaking order history.
          </p>
        </div>

        {(editState.status !== 'idle' || archiveState.status !== 'idle') && (
          <div className="mt-3 space-y-2">
            {editState.status !== 'idle' && <StatusBanner state={editState} radius="lg" />}
            {archiveState.status !== 'idle' && <StatusBanner state={archiveState} radius="lg" />}
          </div>
        )}

        {editingProduct && (
          <form
            action={editAction}
            className="mt-4 space-y-3 rounded-2xl border border-[#A83D42]/30 bg-[#F8F6F2]/80 p-4 text-xs"
          >
            <div className="flex items-center justify-between gap-2">
              <p className="font-semibold text-[#171717]">
                Editing Draft: <span className="font-mono">{editingProduct.sku}</span>
              </p>
              <button
                type="button"
                onClick={() => setEditingProduct(null)}
                aria-label="Close draft editor"
                className="rounded-full p-1 text-[#77736F] hover:bg-white hover:text-[#171717]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <input type="hidden" name="productId" value={editingProduct.id} />
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
              <input
                name="name"
                required
                defaultValue={editingProduct.name}
                aria-label="Listing name"
                className="rounded-lg border border-[#E8E3DC] bg-white px-3 py-2 sm:col-span-2"
              />
              <input
                name="priceBdt"
                type="number"
                min={0}
                required
                defaultValue={editingProduct.priceBdt}
                aria-label="Proposed price BDT"
                className="rounded-lg border border-[#E8E3DC] bg-white px-3 py-2 font-mono"
              />
              <input
                name="stockQty"
                type="number"
                min={0}
                required
                defaultValue={editingProduct.stockQty}
                aria-label="Stock quantity"
                className="rounded-lg border border-[#E8E3DC] bg-white px-3 py-2 font-mono"
              />
              <select
                name="conditionGrade"
                defaultValue={editingProduct.conditionGrade ?? 'B'}
                aria-label="Condition grade"
                className="rounded-lg border border-[#E8E3DC] bg-white px-3 py-2"
              >
                {['A', 'B', 'C', 'D', 'E'].map((g) => (
                  <option key={g} value={g}>
                    Grade {g}
                  </option>
                ))}
              </select>
              <select
                name="testStatus"
                defaultValue={editingProduct.testStatus ?? 'tested_working'}
                aria-label="Test status"
                className="rounded-lg border border-[#E8E3DC] bg-white px-3 py-2"
              >
                <option value="tested_working">Tested Working</option>
                <option value="partially_tested">Partially Tested</option>
                <option value="untested">Untested</option>
                <option value="failed_donor">Failed / Donor</option>
              </select>
              <input
                name="shortDescription"
                required
                defaultValue={editingProduct.shortDescription ?? ''}
                aria-label="Short description"
                className="rounded-lg border border-[#E8E3DC] bg-white px-3 py-2 sm:col-span-2"
              />
            </div>
            <div className="flex flex-wrap justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingProduct(null)}
                className="rounded-lg border border-[#E8E3DC] bg-white px-3.5 py-1.5 font-medium text-[#77736F] hover:text-[#171717]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={editing}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#171717] px-4 py-1.5 font-medium text-[#F8F6F2] hover:bg-[#A83D42] disabled:opacity-50"
              >
                {editing && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                <span>Save Draft Changes</span>
              </button>
            </div>
          </form>
        )}

        {data.products.length === 0 ? (
          <p className="mt-3 text-xs text-[#77736F]">No products submitted under your seller account yet.</p>
        ) : (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[680px] text-left text-xs">
              <thead className="border-b border-[#E8E3DC] bg-[#F8F6F2] font-mono text-[10px] uppercase text-[#77736F]">
                <tr>
                  <th className="px-3 py-2">SKU / Name</th>
                  <th className="px-3 py-2 text-right">Price</th>
                  <th className="px-3 py-2 text-right">Stock</th>
                  <th className="px-3 py-2">Catalog</th>
                  <th className="px-3 py-2">Approval</th>
                  <th className="px-3 py-2 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E8E3DC]">
                {data.products.map((p) => {
                  const canEditDraft =
                    isApproved && p.status === 'draft' && p.approvalStatus !== 'approved';
                  const canArchive = p.status !== 'archived';
                  const confirming = confirmArchiveId === p.id;
                  return (
                    <tr key={p.id}>
                      <td className="px-3 py-2.5">
                        <p className="font-medium text-[#171717]">{p.name}</p>
                        <span className="font-mono text-[10px] text-[#77736F]">{p.sku}</span>
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono">{formatBdt(p.priceBdt)}</td>
                      <td className="px-3 py-2.5 text-right font-mono">{p.stockQty}</td>
                      <td className="px-3 py-2.5 capitalize">{p.status}</td>
                      <td className="px-3 py-2.5 capitalize">{p.approvalStatus.replace(/_/g, ' ')}</td>
                      <td className="px-3 py-2.5 text-right">
                        <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                          {canEditDraft && (
                            <button
                              type="button"
                              onClick={() => {
                                setEditingProduct(p);
                                setConfirmArchiveId(null);
                              }}
                              className="inline-flex items-center gap-1 rounded-lg border border-[#E8E3DC] bg-white px-2.5 py-1 text-[11px] font-medium text-[#171717] hover:border-[#A83D42]"
                            >
                              <Pencil className="h-3 w-3" aria-hidden="true" />
                              <span>Edit</span>
                            </button>
                          )}
                          {canArchive && !confirming && (
                            <button
                              type="button"
                              onClick={() => setConfirmArchiveId(p.id)}
                              className="inline-flex items-center gap-1 rounded-lg border border-[#E8E3DC] bg-white px-2.5 py-1 text-[11px] font-medium text-[#77736F] hover:border-[#A83D42] hover:text-[#A83D42]"
                            >
                              <Archive className="h-3 w-3" aria-hidden="true" />
                              <span>Archive</span>
                            </button>
                          )}
                          {canArchive && confirming && (
                            <div className="inline-flex items-center gap-1">
                              <form
                                action={archiveAction}
                                onSubmit={() => setConfirmArchiveId(null)}
                              >
                                <input type="hidden" name="productId" value={p.id} />
                                <button
                                  type="submit"
                                  disabled={archiving}
                                  className="rounded-lg bg-[#A83D42] px-2.5 py-1 text-[11px] font-medium text-white hover:bg-[#8E2F34] disabled:opacity-50"
                                >
                                  Confirm
                                </button>
                              </form>
                              <button
                                type="button"
                                onClick={() => setConfirmArchiveId(null)}
                                className="rounded-lg border border-[#E8E3DC] bg-white px-2 py-1 text-[11px] text-[#77736F]"
                              >
                                Cancel
                              </button>
                            </div>
                          )}
                          {!canEditDraft && !canArchive && (
                            <span className="text-[11px] text-[#77736F]">Archived</span>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Payout & Commission History */}
      <section className="rounded-2xl border border-[#E8E3DC] bg-white p-5">
        <h2 className="text-sm font-semibold text-[#171717]">Earnings &amp; Payout History</h2>
        <p className="mt-0.5 text-[11px] text-[#77736F]">
          Auditable ledger entries recorded by RePart BD administrators. Payouts are settled manually — no automated transfers occur online.
        </p>
        {data.payouts.length === 0 ? (
          <p className="mt-3 text-xs text-[#77736F]">No payout ledger records yet.</p>
        ) : (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-xs">
              <thead className="border-b border-[#E8E3DC] bg-[#F8F6F2] font-mono text-[10px] uppercase text-[#77736F]">
                <tr>
                  <th className="px-3 py-2">Date</th>
                  <th className="px-3 py-2 text-right">Gross</th>
                  <th className="px-3 py-2 text-right">Commission</th>
                  <th className="px-3 py-2 text-right">Net Earning</th>
                  <th className="px-3 py-2">Status</th>
                  <th className="px-3 py-2">Note</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E8E3DC]">
                {data.payouts.map((po) => (
                  <tr key={po.id}>
                    <td className="px-3 py-2 font-mono text-[10.5px] text-[#77736F]">
                      {new Date(po.createdAt).toLocaleDateString('en-BD')}
                    </td>
                    <td className="px-3 py-2 text-right font-mono">{formatBdt(po.grossAmountBdt)}</td>
                    <td className="px-3 py-2 text-right font-mono text-[#77736F]">
                      {formatBdt(po.commissionBdt)} ({po.commissionRatePct}%)
                    </td>
                    <td className="px-3 py-2 text-right font-mono font-semibold text-[#2F4430]">
                      {formatBdt(po.netEarningBdt)}
                    </td>
                    <td className="px-3 py-2">{PAYOUT_STATUS_LABELS[po.status]}</td>
                    <td className="px-3 py-2 text-[#77736F]">{po.referenceNote || '—'}</td>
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

function KpiBox({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-[#E8E3DC] bg-white p-4">
      <span className="block font-mono text-[10px] uppercase tracking-[0.06em] text-[#77736F]">
        {label}
      </span>
      <span className="mt-1.5 block font-mono text-xl font-semibold text-[#171717]">{value}</span>
    </div>
  );
}
