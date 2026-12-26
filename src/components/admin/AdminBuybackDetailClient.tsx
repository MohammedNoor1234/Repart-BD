'use client';

import { useActionState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  CheckCircle2,
  ClipboardCheck,
  DollarSign,
  Loader2,
  Lock,
  PackagePlus,
  Recycle,
  ShieldCheck,
  Truck,
} from 'lucide-react';
import {
  addRecoveredComponentAction,
  createQuotationAction,
  createRecoveryRecordAction,
  recordDeviceReceiptAction,
  saveDeviceInspectionAction,
  updateBuybackStatusAction,
  type BuybackActionState,
} from '@/lib/buyback/actions';
import {
  BUYBACK_STATUS_LABELS,
  canTransitionBuybackStatus,
  isEligibleForComponentRecovery,
} from '@/lib/domain/status';
import { formatBdt } from '@/lib/domain/pricing';
import type { AdminBuybackDetail } from '@/lib/buyback/queries';
import type { BuybackStatus } from '@/types/domain';

interface Props {
  detail: AdminBuybackDetail;
}

const ALL_STATUSES = Object.keys(BUYBACK_STATUS_LABELS) as BuybackStatus[];
const INITIAL_STATE: BuybackActionState = { status: 'idle' };

function StatusBanner({ state }: { state: BuybackActionState }) {
  if (state.status === 'idle' || !state.message) return null;
  const ok = state.status === 'success';
  return (
    <div
      className={`flex items-start gap-2 rounded-xl border p-3 text-xs ${
        ok
          ? 'border-[#849B83]/45 bg-[#849B83]/15 text-[#2F4430]'
          : 'border-[#A83D42]/35 bg-[#A83D42]/[0.06] text-[#8E2F34]'
      }`}
    >
      {ok ? (
        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
      ) : (
        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
      )}
      <span>{state.message}</span>
    </div>
  );
}

export function AdminBuybackDetailClient({ detail }: Props) {
  const { request, images, history, receipt, inspection, quotations, recovery, productCategories } =
    detail;

  const [statusState, statusAction, statusPending] = useActionState(
    updateBuybackStatusAction,
    INITIAL_STATE
  );
  const [receiptState, receiptAction, receiptPending] = useActionState(
    recordDeviceReceiptAction,
    INITIAL_STATE
  );
  const [inspState, inspAction, inspPending] = useActionState(
    saveDeviceInspectionAction,
    INITIAL_STATE
  );
  const [quoteState, quoteAction, quotePending] = useActionState(
    createQuotationAction,
    INITIAL_STATE
  );
  const [recState, recAction, recPending] = useActionState(
    createRecoveryRecordAction,
    INITIAL_STATE
  );
  const [compState, compAction, compPending] = useActionState(
    addRecoveredComponentAction,
    INITIAL_STATE
  );

  const validNextStatuses = ALL_STATUSES.filter((s) =>
    canTransitionBuybackStatus(request.status, s)
  );
  const canInitialQuote = canTransitionBuybackStatus(request.status, 'initial_quoted');
  const canFinalQuote = canTransitionBuybackStatus(request.status, 'final_offered');
  const recoveryEligible = isEligibleForComponentRecovery(request.status);

  return (
    <div className="space-y-6">
      {/* Top Request Header */}
      <div className="rounded-xl border border-[#E8E3DC] bg-white p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <span className="font-mono text-[10.5px] uppercase tracking-[0.1em] text-[#A83D42]">
              {request.referenceCode} · {request.categoryName}
            </span>
            <h1 className="mt-1 font-serif text-3xl text-[#171717]">
              {request.brandName} {request.modelName}
            </h1>
            <p className="mt-1 text-xs text-[#77736F]">
              Submitted {new Date(request.createdAt).toLocaleString('en-BD')} · Method:{' '}
              <strong className="uppercase text-[#171717]">{request.pickupPreference}</strong>
            </p>
          </div>
          <span className="rounded-full border border-[#A83D42]/30 bg-[#A83D42]/10 px-3.5 py-1.5 font-mono text-[11px] font-semibold text-[#8E2F34]">
            {BUYBACK_STATUS_LABELS[request.status] ?? request.status}
          </span>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-4 border-t border-[#E8E3DC] pt-4 text-xs md:grid-cols-3">
          <div>
            <span className="block font-mono text-[10px] uppercase tracking-[0.06em] text-[#77736F]">
              Customer Contact
            </span>
            <p className="mt-1 font-medium text-[#171717]">{request.contactName}</p>
            <p className="text-[#77736F]">{request.contactPhone}</p>
            {request.contactEmail && <p className="text-[#77736F]">{request.contactEmail}</p>}
          </div>
          <div>
            <span className="block font-mono text-[10px] uppercase tracking-[0.06em] text-[#77736F]">
              Collection / Return Address
            </span>
            <p className="mt-1 text-[#242323]">{request.collectionAddress}</p>
          </div>
          <div>
            <span className="block font-mono text-[10px] uppercase tracking-[0.06em] text-[#77736F]">
              Expectation &amp; Consents
            </span>
            <p className="mt-1 font-mono font-semibold text-[#171717]">
              {request.expectedPriceBdt !== null
                ? `Expected: ${formatBdt(request.expectedPriceBdt)}`
                : 'No target price'}
            </p>
            <p className="mt-1 text-[11px] text-[#77736F]">
              Powers on: <strong>{request.powersOn ? 'Yes' : 'No'}</strong> · Ownership:{' '}
              <strong>{request.ownershipConfirmed ? 'Confirmed' : 'No'}</strong> · Wipe Ack:{' '}
              <strong>{request.dataWipeAcknowledged ? 'Yes' : 'No'}</strong>
            </p>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
          <div className="rounded-lg bg-[#F8F6F2] p-3 text-xs">
            <span className="font-mono text-[10px] uppercase text-[#77736F]">Condition</span>
            <p className="mt-0.5 text-[#171717]">{request.conditionSummary}</p>
            {request.missingParts && (
              <p className="mt-1 text-[#77736F]">
                <strong>Missing:</strong> {request.missingParts}
              </p>
            )}
          </div>
          <div className="rounded-lg bg-[#F8F6F2] p-3 text-xs">
            <span className="font-mono text-[10px] uppercase text-[#77736F]">Reported Faults</span>
            <p className="mt-0.5 text-[#171717]">{request.faultDescription}</p>
          </div>
        </div>

        {/* Authorized Private Device Photos */}
        <div className="mt-4 border-t border-[#E8E3DC] pt-4">
          <span className="block font-mono text-[10px] uppercase tracking-[0.08em] text-[#77736F]">
            Uploaded Device Photos ({images.length}) — Private Signed Access
          </span>
          {images.length === 0 ? (
            <p className="mt-2 text-xs text-[#77736F]">No photos uploaded with this submission.</p>
          ) : (
            <div className="mt-2 grid grid-cols-2 gap-3 sm:grid-cols-5">
              {images.map((img) => (
                <a
                  key={img.id}
                  href={img.url}
                  target="_blank"
                  rel="noreferrer"
                  className="overflow-hidden rounded-lg border border-[#E8E3DC] bg-[#F8F6F2]"
                >
                  {img.url ? (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img
                      src={img.url}
                      alt={img.caption ?? 'Buyback photo'}
                      className="h-24 w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-24 items-center justify-center text-[10px] text-[#77736F]">
                      Unavailable
                    </div>
                  )}
                </a>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Status Transition Control */}
      <div className="rounded-xl border border-[#E8E3DC] bg-white p-5 space-y-3">
        <h2 className="text-sm font-semibold text-[#171717]">Controlled Status Transition</h2>
        <StatusBanner state={statusState} />
        {validNextStatuses.length === 0 ? (
          <p className="text-xs text-[#77736F]">
            This request is in a terminal state (<strong>{request.status}</strong>). No further transitions are permitted.
          </p>
        ) : (
          <form action={statusAction} className="grid grid-cols-1 gap-3 md:grid-cols-12">
            <input type="hidden" name="buybackRequestId" value={request.id} />
            <div className="md:col-span-4">
              <select
                name="toStatus"
                required
                className="w-full rounded-lg border border-[#E8E3DC] bg-white px-3 py-2 text-xs text-[#171717]"
              >
                {validNextStatuses.map((s) => (
                  <option key={s} value={s}>
                    {BUYBACK_STATUS_LABELS[s]} ({s})
                  </option>
                ))}
              </select>
            </div>
            <div className="md:col-span-5">
              <input
                name="note"
                type="text"
                placeholder="Transition note (optional, visible in timeline)"
                className="w-full rounded-lg border border-[#E8E3DC] px-3 py-2 text-xs text-[#171717]"
              />
            </div>
            <div className="md:col-span-3">
              <button
                type="submit"
                disabled={statusPending}
                className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#171717] px-4 py-2 text-xs font-medium text-[#F8F6F2] hover:bg-[#A83D42]"
              >
                {statusPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                <span>Update Status</span>
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Receipt & Restricted Inspection */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Hub Receipt */}
        <form
          action={receiptAction}
          className="space-y-3 rounded-xl border border-[#E8E3DC] bg-white p-5"
        >
          <input type="hidden" name="buybackRequestId" value={request.id} />
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-[#171717]">
              <Truck className="h-4 w-4 text-[#A83D42]" />
              <span>Hub Device Receipt</span>
            </h2>
            {receipt && (
              <span className="rounded bg-[#849B83]/20 px-2 py-0.5 font-mono text-[10px] text-[#2F4430]">
                Logged
              </span>
            )}
          </div>
          <StatusBanner state={receiptState} />

          <div className="grid grid-cols-2 gap-2.5">
            <select
              name="receiptMethod"
              defaultValue={receipt?.receiptMethod ?? request.pickupPreference}
              className="rounded-lg border border-[#E8E3DC] px-3 py-2 text-xs"
            >
              <option value="pickup">Pickup</option>
              <option value="dropoff">Drop-off</option>
              <option value="courier">Courier</option>
            </select>
            <input
              name="packageCondition"
              defaultValue={receipt?.packageCondition ?? 'Intact'}
              required
              placeholder="Package condition"
              className="rounded-lg border border-[#E8E3DC] px-3 py-2 text-xs"
            />
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <input
              name="courierOrCollector"
              defaultValue={receipt?.courierOrCollector ?? ''}
              placeholder="Courier / collector name"
              className="rounded-lg border border-[#E8E3DC] px-3 py-2 text-xs"
            />
            <input
              name="trackingReference"
              defaultValue={receipt?.trackingReference ?? ''}
              placeholder="Tracking reference"
              className="rounded-lg border border-[#E8E3DC] px-3 py-2 text-xs"
            />
          </div>
          <textarea
            name="notes"
            rows={2}
            defaultValue={receipt?.notes ?? ''}
            placeholder="Receipt notes..."
            className="w-full rounded-lg border border-[#E8E3DC] px-3 py-2 text-xs"
          />
          <button
            type="submit"
            disabled={receiptPending}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#171717] px-4 py-2 text-xs font-medium text-[#F8F6F2] hover:bg-[#A83D42]"
          >
            {receiptPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            <span>{receipt ? 'Update Receipt' : 'Mark Device Received'}</span>
          </button>
        </form>

        {/* Restricted Technical Inspection */}
        <form
          action={inspAction}
          className="space-y-3 rounded-xl border border-[#E8E3DC] bg-white p-5"
        >
          <input type="hidden" name="buybackRequestId" value={request.id} />
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-[#171717]">
              <ClipboardCheck className="h-4 w-4 text-[#A83D42]" />
              <span>Technical Inspection (Staff-Only)</span>
            </h2>
            {inspection && (
              <span className="rounded bg-[#849B83]/20 px-2 py-0.5 font-mono text-[10px] text-[#2F4430]">
                Saved
              </span>
            )}
          </div>
          <StatusBanner state={inspState} />

          <div className="grid grid-cols-2 gap-2.5">
            <input
              name="receivedCondition"
              required
              defaultValue={inspection?.receivedCondition ?? ''}
              placeholder="Received condition *"
              className="rounded-lg border border-[#E8E3DC] px-3 py-2 text-xs"
            />
            <input
              name="powerStatus"
              required
              defaultValue={inspection?.powerStatus ?? ''}
              placeholder="Power status *"
              className="rounded-lg border border-[#E8E3DC] px-3 py-2 text-xs"
            />
          </div>
          <input
            name="restrictedDeviceIdentifier"
            defaultValue={inspection?.restrictedDeviceIdentifier ?? ''}
            placeholder="Restricted Serial / IMEI (never shown publicly)"
            className="w-full rounded-lg border border-[#A83D42]/30 bg-[#A83D42]/[0.03] px-3 py-2 font-mono text-xs"
          />
          <textarea
            name="functionalTestResults"
            rows={2}
            defaultValue={inspection?.functionalTestResults ?? ''}
            placeholder="Functional bench test results..."
            className="w-full rounded-lg border border-[#E8E3DC] px-3 py-2 text-xs"
          />
          <input
            name="estimatedSalvageNotes"
            defaultValue={inspection?.estimatedSalvageNotes ?? ''}
            placeholder="Estimated salvageable parts / value notes"
            className="w-full rounded-lg border border-[#E8E3DC] px-3 py-2 text-xs"
          />
          <div className="flex flex-wrap gap-4 text-xs text-[#242323]">
            <label className="inline-flex items-center gap-1.5">
              <input
                type="checkbox"
                name="ownershipVerified"
                defaultChecked={inspection?.ownershipVerified ?? false}
                className="accent-[#849B83]"
              />
              <span>Ownership verified</span>
            </label>
            <label className="inline-flex items-center gap-1.5">
              <input
                type="checkbox"
                name="batterySafetyOk"
                defaultChecked={inspection?.batterySafetyOk ?? true}
                className="accent-[#849B83]"
              />
              <span>Battery safe (no swelling)</span>
            </label>
          </div>
          <button
            type="submit"
            disabled={inspPending}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#171717] px-4 py-2 text-xs font-medium text-[#F8F6F2] hover:bg-[#A83D42]"
          >
            {inspPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            <span>Save Inspection Record</span>
          </button>
        </form>
      </div>

      {/* Quotations Panel */}
      <div className="space-y-4 rounded-xl border border-[#E8E3DC] bg-white p-5">
        <div className="flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-[#171717]">
            <DollarSign className="h-4 w-4 text-[#A83D42]" />
            <span>Quotations &amp; Customer Decisions</span>
          </h2>
          <span className="font-mono text-[10px] text-[#77736F]">
            {quotations.length} quote(s) issued
          </span>
        </div>

        <StatusBanner state={quoteState} />

        {(canInitialQuote || canFinalQuote) ? (
          <form action={quoteAction} className="space-y-3 rounded-lg border border-[#E8E3DC] bg-[#F8F6F2]/70 p-4">
            <input type="hidden" name="buybackRequestId" value={request.id} />
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
              <select
                name="stage"
                defaultValue={canFinalQuote ? 'final' : 'initial'}
                className="rounded-lg border border-[#E8E3DC] bg-white px-3 py-2 text-xs"
              >
                {canInitialQuote && <option value="initial">Initial Estimate</option>}
                {canFinalQuote && <option value="final">Final Offer (Post-Inspection)</option>}
              </select>
              <input
                name="offeredAmountBdt"
                type="number"
                min={0}
                step="1"
                required
                placeholder="Offered BDT *"
                className="rounded-lg border border-[#E8E3DC] bg-white px-3 py-2 font-mono text-xs"
              />
              <select
                name="shippingResponsibility"
                defaultValue="business"
                className="rounded-lg border border-[#E8E3DC] bg-white px-3 py-2 text-xs"
              >
                <option value="business">Return Shipping: Business</option>
                <option value="customer">Return Shipping: Customer</option>
                <option value="shared">Return Shipping: Shared</option>
              </select>
              <input
                name="validDays"
                type="number"
                min={1}
                max={30}
                defaultValue={7}
                className="rounded-lg border border-[#E8E3DC] bg-white px-3 py-2 text-xs"
              />
            </div>
            <input
              name="inspectionSummary"
              placeholder="Inspection summary shown to customer"
              className="w-full rounded-lg border border-[#E8E3DC] bg-white px-3 py-2 text-xs"
            />
            <input
              name="changeExplanation"
              placeholder="Reason if adjusted from initial estimate"
              className="w-full rounded-lg border border-[#E8E3DC] bg-white px-3 py-2 text-xs"
            />
            <input
              name="quotationNotes"
              placeholder="Additional quotation notes"
              className="w-full rounded-lg border border-[#E8E3DC] bg-white px-3 py-2 text-xs"
            />
            <button
              type="submit"
              disabled={quotePending}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#A83D42] px-4 py-2 text-xs font-medium text-white hover:bg-[#8E2F34]"
            >
              {quotePending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              <span>Send Quotation &amp; Notify Customer</span>
            </button>
          </form>
        ) : (
          <p className="text-xs text-[#77736F]">
            Sending a new quotation is not valid from status <strong>{request.status}</strong>. Move to <code className="font-mono">under_review</code> for an initial quote, or <code className="font-mono">inspecting</code> for a final offer.
          </p>
        )}

        {quotations.length > 0 && (
          <div className="divide-y divide-[#E8E3DC] rounded-lg border border-[#E8E3DC]">
            {quotations.map((q) => (
              <div key={q.id} className="flex flex-wrap items-center justify-between gap-3 p-3 text-xs">
                <div>
                  <span className="font-mono text-[10px] uppercase text-[#A83D42]">{q.stage}</span>{' '}
                  <strong className="font-mono text-[#171717]">{formatBdt(q.offeredAmountBdt)}</strong>
                  <span className="ml-2 text-[#77736F]">({q.shippingResponsibility} return shipping)</span>
                  {q.decision && (
                    <p className="mt-0.5 text-[11px] text-[#2F4430]">
                      Customer <strong>{q.decision.decision}</strong>
                      {q.decision.rejectionReason ? `: "${q.decision.rejectionReason}"` : ''}
                    </p>
                  )}
                </div>
                <span className="rounded bg-[#F8F6F2] px-2 py-0.5 font-mono text-[10px] uppercase text-[#77736F]">
                  {q.status}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Component Recovery (STRICTLY LOCKED until paid/recovered) */}
      <div className="space-y-4 rounded-xl border border-[#E8E3DC] bg-white p-5">
        <div className="flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-[#171717]">
            <Recycle className="h-4 w-4 text-[#849B83]" />
            <span>Purchase-Verified Component Recovery</span>
          </h2>
          {recoveryEligible ? (
            <span className="inline-flex items-center gap-1 rounded bg-[#849B83]/20 px-2 py-0.5 font-mono text-[10px] text-[#2F4430]">
              <ShieldCheck className="h-3 w-3" /> Eligible
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 rounded bg-[#A83D42]/12 px-2 py-0.5 font-mono text-[10px] text-[#8E2F34]">
              <Lock className="h-3 w-3" /> Blocked (Requires PAID)
            </span>
          )}
        </div>

        <StatusBanner state={recState} />
        <StatusBanner state={compState} />

        {!recoveryEligible ? (
          <p className="text-xs text-[#77736F]">
            Business rule &amp; database trigger enforced: only devices in <strong>paid</strong> or <strong>recovered</strong> status can enter recovery inventory. Rejected or unpaid devices are strictly blocked.
          </p>
        ) : !recovery ? (
          <form action={recAction} className="grid grid-cols-1 gap-3 sm:grid-cols-4">
            <input type="hidden" name="buybackRequestId" value={request.id} />
            <input
              name="acquisitionCostBdt"
              type="number"
              min={0}
              required
              placeholder="Acquisition cost BDT"
              className="rounded-lg border border-[#E8E3DC] px-3 py-2 font-mono text-xs"
            />
            <input
              name="recoveryLaborCostBdt"
              type="number"
              min={0}
              defaultValue={0}
              placeholder="Labor cost BDT"
              className="rounded-lg border border-[#E8E3DC] px-3 py-2 font-mono text-xs"
            />
            <input
              name="notes"
              placeholder="Recovery batch notes"
              className="rounded-lg border border-[#E8E3DC] px-3 py-2 text-xs"
            />
            <button
              type="submit"
              disabled={recPending}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#849B83] px-4 py-2 text-xs font-medium text-white"
            >
              {recPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              <span>Open Recovery Batch</span>
            </button>
          </form>
        ) : (
          <div className="space-y-4">
            <p className="text-xs text-[#77736F]">
              Batch opened {new Date(recovery.recoveryDate).toLocaleDateString('en-BD')} · Acquisition:{' '}
              <strong className="font-mono text-[#171717]">{formatBdt(recovery.acquisitionCostBdt)}</strong> · Labor:{' '}
              <strong className="font-mono text-[#171717]">{formatBdt(recovery.recoveryLaborCostBdt)}</strong>
            </p>

            <form action={compAction} className="grid grid-cols-1 gap-2.5 rounded-lg bg-[#F8F6F2] p-4 sm:grid-cols-6">
              <input type="hidden" name="recoveryRecordId" value={recovery.id} />
              <input type="hidden" name="buybackRequestId" value={request.id} />
              <input
                name="componentName"
                required
                placeholder="Component name *"
                className="rounded-lg border border-[#E8E3DC] bg-white px-3 py-2 text-xs sm:col-span-2"
              />
              <select
                name="categoryId"
                className="rounded-lg border border-[#E8E3DC] bg-white px-3 py-2 text-xs"
              >
                <option value="">Category</option>
                {productCategories.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
              <select name="conditionGrade" className="rounded-lg border border-[#E8E3DC] bg-white px-3 py-2 text-xs">
                {(['A', 'B', 'C', 'D', 'E'] as const).map((g) => (
                  <option key={g} value={g}>Grade {g}</option>
                ))}
              </select>
              <select name="testStatus" className="rounded-lg border border-[#E8E3DC] bg-white px-3 py-2 text-xs">
                <option value="tested_working">Tested Working</option>
                <option value="partially_tested">Partially Tested</option>
                <option value="untested">Untested</option>
                <option value="failed_donor">Faulty / Donor</option>
                <option value="recycling_only">Recycling Only</option>
              </select>
              <input
                name="quantity"
                type="number"
                min={1}
                defaultValue={1}
                className="rounded-lg border border-[#E8E3DC] bg-white px-3 py-2 font-mono text-xs"
              />
              <input
                name="allocatedCostBdt"
                type="number"
                min={0}
                defaultValue={0}
                placeholder="Cost BDT"
                className="rounded-lg border border-[#E8E3DC] bg-white px-3 py-2 font-mono text-xs sm:col-span-2"
              />
              <input
                name="testNotes"
                placeholder="Test notes"
                className="rounded-lg border border-[#E8E3DC] bg-white px-3 py-2 text-xs sm:col-span-2"
              />
              <button
                type="submit"
                disabled={compPending}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#171717] px-3 py-2 text-xs font-medium text-[#F8F6F2] sm:col-span-2 hover:bg-[#A83D42]"
              >
                <PackagePlus className="h-3.5 w-3.5" />
                <span>Log Component</span>
              </button>
            </form>

            {recovery.components.length > 0 && (
              <div className="divide-y divide-[#E8E3DC] rounded-lg border border-[#E8E3DC]">
                {recovery.components.map((c) => (
                  <div key={c.id} className="flex flex-wrap items-center justify-between gap-2 p-3 text-xs">
                    <div>
                      <strong className="text-[#171717]">{c.componentName}</strong> × {c.quantity}
                      <span className="ml-2 font-mono text-[10px] text-[#77736F]">
                        Grade {c.conditionGrade} · {c.testStatus}
                      </span>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="font-mono text-[#171717]">{formatBdt(c.allocatedCostBdt)}</span>
                      {c.addedToInventory ? (
                        <span className="rounded-full border border-[#849B83]/45 bg-[#849B83]/18 px-2 py-0.5 font-mono text-[10px] text-[#2F4430]">
                          In Inventory
                        </span>
                      ) : (
                        <Link
                          href="/admin/inventory#recovery"
                          className="rounded-full border border-[#E8E3DC] bg-white px-2.5 py-0.5 font-mono text-[10px] font-medium text-[#A83D42] hover:border-[#A83D42]"
                        >
                          Promote →
                        </Link>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Audit Timeline */}
      <div className="rounded-xl border border-[#E8E3DC] bg-white p-5">
        <h2 className="text-sm font-semibold text-[#171717]">Status History</h2>
        <ol className="mt-3 space-y-2.5 text-xs">
          {history.map((h) => (
            <li key={h.id} className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#E8E3DC]/60 pb-2 last:border-0">
              <span>
                <strong className="font-mono text-[#A83D42]">{h.toStatus}</strong> — {h.note}
              </span>
              <span className="font-mono text-[10px] text-[#77736F]">
                {new Date(h.createdAt).toLocaleString('en-BD')}
              </span>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}
