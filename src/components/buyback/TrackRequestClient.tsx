'use client';

import { useActionState, useState } from 'react';
import Link from 'next/link';
import {
  CheckCircle2,
  Clock,
  Info,
  Loader2,
  Pencil,
  Printer,
  Search,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { FilterSelect } from '@/components/marketplace/FilterSelect';
import { StatusBanner } from '@/components/shared/StatusBanner';
import { StatusProgressBar } from '@/components/shared/StatusProgressBar';
import {
  cancelBuybackRequestAction,
  respondToQuotationAction,
  updateBuybackRequestAction,
  type BuybackActionState,
} from '@/lib/buyback/actions';
import {
  CUSTOMER_CANCELLABLE_BUYBACK_STATUSES,
  CUSTOMER_EDITABLE_BUYBACK_STATUSES,
} from '@/lib/buyback/validation';
import { isBuybackInvoiceEligible } from '@/lib/domain/invoices';
import {
  BD_PHONE_ERROR_MESSAGE,
  BD_PHONE_PATTERN,
  BD_PHONE_PLACEHOLDER,
  sanitizeBdPhoneInput,
} from '@/lib/domain/validation';
import {
  getBuybackBadgeTone,
  getBuybackNextStep,
  getBuybackStageSteps,
  getToneBadgeClasses,
} from '@/lib/domain/customer-guidance';
import { BUYBACK_STATUS_LABELS } from '@/lib/domain/status';
import { formatBdt } from '@/lib/domain/pricing';
import type { TrackingViewData } from '@/lib/buyback/queries';

interface TrackRequestClientProps {
  queryRef: string;
  tracking: TrackingViewData | null;
}

const INITIAL_STATE: BuybackActionState = { status: 'idle' };

export function TrackRequestClient({ queryRef, tracking }: TrackRequestClientProps) {
  const [rejectQuoteId, setRejectQuoteId] = useState<string | null>(null);
  const [showCancelForm, setShowCancelForm] = useState(false);
  const [showEditForm, setShowEditForm] = useState(false);
  const [state, formAction, pending] = useActionState(respondToQuotationAction, INITIAL_STATE);
  const [cancelState, cancelAction, cancelPending] = useActionState(
    cancelBuybackRequestAction,
    INITIAL_STATE
  );
  const [editState, editAction, editPending] = useActionState(
    updateBuybackRequestAction,
    INITIAL_STATE
  );

  if (!queryRef) {
    return null;
  }

  if (!tracking) {
    return (
      <div className="rounded-3xl border border-[#E8E3DC] bg-white p-10 text-center">
        <Search className="mx-auto h-7 w-7 text-[#77736F]" aria-hidden="true" />
        <h2 className="mt-3 font-serif text-2xl text-[#171717]">
          No accessible request found for <span className="font-mono text-lg">{queryRef}</span>
        </h2>
        <p className="mx-auto mt-2 max-w-md text-xs leading-relaxed text-[#77736F]">
          Check that the <code className="font-mono">RPB-</code> reference code is spelled correctly
          and that you are signed into the account that submitted it. Private buyback details are
          never exposed to other accounts.
        </p>
      </div>
    );
  }

  const nextStep = getBuybackNextStep(tracking.status);
  const stageSteps = getBuybackStageSteps(tracking.status);
  const badgeTone = getBuybackBadgeTone(tracking.status);
  const canWithdraw =
    tracking.isOwner && CUSTOMER_CANCELLABLE_BUYBACK_STATUSES.has(tracking.status);
  const canEdit =
    tracking.isOwner && CUSTOMER_EDITABLE_BUYBACK_STATUSES.has(tracking.status);
  const hasAcceptedQuote = tracking.quotations.some((q) => q.decision?.decision === 'accepted');
  const canViewReceipt = isBuybackInvoiceEligible(tracking.status, hasAcceptedQuote);

  return (
    <div className="space-y-6">
      <StatusBanner state={state} radius="xl" align="start" />
      <StatusBanner state={editState} radius="xl" align="start" />
      <StatusBanner state={cancelState} radius="xl" align="start" />

      {/* Header Summary + Visual Progress */}
      <div className="rounded-3xl border border-[#E8E3DC] bg-white p-6 sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E8E3DC] pb-5">
          <div>
            <span className="font-mono text-[10.5px] uppercase tracking-[0.1em] text-[#77736F]">
              {tracking.referenceCode} · {tracking.categoryName}
            </span>
            <h2 className="mt-1 font-serif text-3xl text-[#171717]">
              {tracking.brandName} {tracking.modelName}
            </h2>
            <p className="mt-1 text-xs text-[#77736F]">
              Submitted{' '}
              {new Date(tracking.createdAt).toLocaleDateString('en-BD', { dateStyle: 'medium' })} ·{' '}
              Collection: <span className="uppercase">{tracking.pickupPreference}</span>
            </p>
          </div>
          <span
            className={`rounded-full border px-3.5 py-1.5 font-mono text-[11px] font-semibold ${getToneBadgeClasses(
              badgeTone
            )}`}
          >
            {BUYBACK_STATUS_LABELS[tracking.status] ?? tracking.status}
          </span>
        </div>

        {/* 6-Stage Progress Tracker */}
        <div className="mt-6">
          <StatusProgressBar steps={stageSteps} label="Buyback workflow progress" />
        </div>

        {/* Next-Step Guidance Callout */}
        <div
          className={`mt-6 flex items-start gap-3 rounded-2xl border p-4 text-xs ${getToneBadgeClasses(
            nextStep.tone
          )}`}
        >
          <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <div>
            <p className="font-semibold">{nextStep.headline}</p>
            <p className="mt-0.5 leading-relaxed opacity-90">{nextStep.actionHint}</p>
          </div>
        </div>

        {/* Completed Purchase Receipt link (ONLY when paid/recovered/closed + accepted offer) */}
        {canViewReceipt && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#849B83]/45 bg-[#849B83]/15 p-4 text-xs text-[#2F4430]">
            <p>Your completed buyback purchase receipt is ready to print or save as PDF.</p>
            <Link
              href={`/track-request/${tracking.id}/invoice`}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[#171717] px-4 py-1.5 text-xs font-medium text-[#F8F6F2] hover:bg-[#A83D42]"
            >
              <Printer className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Purchase Receipt / PDF</span>
            </Link>
          </div>
        )}

        {/* Customer Self-Service Edit (submitted / under_review only — never alters offers or admin notes) */}
        {canEdit && (
          <div className="mt-4 rounded-2xl border border-[#E8E3DC] bg-white p-4 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-[#77736F]">
                Need to fix a typo or update your collection address before review finishes?
              </p>
              <button
                type="button"
                onClick={() => setShowEditForm((v) => !v)}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-amber-300 bg-amber-50 px-4 py-1.5 text-xs font-medium text-amber-900 hover:bg-amber-100"
              >
                <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{showEditForm ? 'Close Editor' : 'Edit Submission'}</span>
              </button>
            </div>

            {showEditForm && (
              <form
                action={editAction}
                className="mt-4 space-y-3 border-t border-[#E8E3DC] pt-4"
              >
                <input type="hidden" name="buybackRequestId" value={tracking.id} />
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor={`edit-cond-${tracking.id}`}
                      className="block font-medium text-[#242323]"
                    >
                      Condition Summary *
                    </label>
                    <input
                      id={`edit-cond-${tracking.id}`}
                      name="conditionSummary"
                      type="text"
                      required
                      minLength={5}
                      defaultValue={tracking.conditionSummary}
                      className="mt-1 w-full rounded-xl border border-[#E8E3DC] px-3 py-2 text-xs text-[#171717]"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor={`edit-method-${tracking.id}`}
                      className="block font-medium text-[#242323]"
                    >
                      Collection Method *
                    </label>
                    <div className="mt-1">
                      <FilterSelect
                        id={`edit-method-${tracking.id}`}
                        name="pickupPreference"
                        ariaLabel="Select collection method"
                        variant="field"
                        defaultValue={tracking.pickupPreference}
                        options={[
                          { value: 'pickup', label: 'Pickup (Dhaka)' },
                          { value: 'dropoff', label: 'Hub Drop-off' },
                          { value: 'courier', label: 'Courier' },
                        ]}
                      />
                    </div>
                  </div>
                </div>
                <div>
                  <label
                    htmlFor={`edit-fault-${tracking.id}`}
                    className="block font-medium text-[#242323]"
                  >
                    Detailed Faults *
                  </label>
                  <textarea
                    id={`edit-fault-${tracking.id}`}
                    name="faultDescription"
                    rows={3}
                    required
                    minLength={10}
                    defaultValue={tracking.faultDescription}
                    className="mt-1 w-full rounded-xl border border-[#E8E3DC] px-3 py-2 text-xs text-[#171717]"
                  />
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor={`edit-missing-${tracking.id}`}
                      className="block font-medium text-[#242323]"
                    >
                      Missing Parts
                    </label>
                    <input
                      id={`edit-missing-${tracking.id}`}
                      name="missingParts"
                      type="text"
                      defaultValue={tracking.missingParts ?? ''}
                      className="mt-1 w-full rounded-xl border border-[#E8E3DC] px-3 py-2 text-xs text-[#171717]"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor={`edit-price-${tracking.id}`}
                      className="block font-medium text-[#242323]"
                    >
                      Expected Price (BDT)
                    </label>
                    <input
                      id={`edit-price-${tracking.id}`}
                      name="expectedPriceBdt"
                      type="number"
                      min={0}
                      max={500000}
                      defaultValue={tracking.expectedPriceBdt ?? ''}
                      className="mt-1 w-full rounded-xl border border-[#E8E3DC] px-3 py-2 text-xs text-[#171717]"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div>
                    <label
                      htmlFor={`edit-cname-${tracking.id}`}
                      className="block font-medium text-[#242323]"
                    >
                      Contact Name *
                    </label>
                    <input
                      id={`edit-cname-${tracking.id}`}
                      name="contactName"
                      type="text"
                      required
                      defaultValue={tracking.contactName ?? ''}
                      className="mt-1 w-full rounded-xl border border-[#E8E3DC] px-3 py-2 text-xs text-[#171717]"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor={`edit-cphone-${tracking.id}`}
                      className="block font-medium text-[#242323]"
                    >
                      BD Mobile *
                    </label>
                    <input
                      id={`edit-cphone-${tracking.id}`}
                      name="contactPhone"
                      type="tel"
                      inputMode="tel"
                      required
                      maxLength={14}
                      pattern={BD_PHONE_PATTERN}
                      title={BD_PHONE_ERROR_MESSAGE}
                      defaultValue={sanitizeBdPhoneInput(tracking.contactPhone ?? '')}
                      onInput={(e) => {
                        e.currentTarget.value = sanitizeBdPhoneInput(e.currentTarget.value);
                      }}
                      placeholder={BD_PHONE_PLACEHOLDER}
                      className="mt-1 w-full rounded-xl border border-[#E8E3DC] px-3 py-2 text-xs text-[#171717]"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor={`edit-cemail-${tracking.id}`}
                      className="block font-medium text-[#242323]"
                    >
                      Email Address *
                    </label>
                    <input
                      id={`edit-cemail-${tracking.id}`}
                      name="contactEmail"
                      type="email"
                      required
                      defaultValue={tracking.contactEmail ?? ''}
                      placeholder="you@example.com"
                      className="mt-1 w-full rounded-xl border border-[#E8E3DC] px-3 py-2 text-xs text-[#171717]"
                    />
                  </div>
                </div>
                <div>
                  <label
                    htmlFor={`edit-addr-${tracking.id}`}
                    className="block font-medium text-[#242323]"
                  >
                    Collection / Return Address *
                  </label>
                  <textarea
                    id={`edit-addr-${tracking.id}`}
                    name="collectionAddress"
                    rows={2}
                    required
                    minLength={8}
                    defaultValue={tracking.collectionAddress ?? ''}
                    className="mt-1 w-full rounded-xl border border-[#E8E3DC] px-3 py-2 text-xs text-[#171717]"
                  />
                </div>
                <div className="flex flex-wrap gap-2 pt-1">
                  <button
                    type="submit"
                    disabled={editPending}
                    className="inline-flex items-center gap-1.5 rounded-full bg-[#171717] px-4 py-2 text-xs font-medium text-[#F8F6F2] hover:bg-[#A83D42] disabled:opacity-50"
                  >
                    {editPending && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
                    <span>Save Changes</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowEditForm(false)}
                    className="rounded-full border border-[#E8E3DC] bg-white px-4 py-2 text-xs font-medium text-[#77736F] hover:text-[#171717]"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            )}
          </div>
        )}

        {/* Customer Self-Service Withdrawal (pre-receipt stages only) */}
        {canWithdraw && (
          <div className="mt-4 rounded-2xl border border-[#E8E3DC] bg-[#F8F6F2]/70 p-4 text-xs">
            {showCancelForm ? (
              <form action={cancelAction} className="space-y-3">
                <input type="hidden" name="buybackRequestId" value={tracking.id} />
                <label
                  htmlFor={`withdraw-reason-${tracking.id}`}
                  className="block font-medium text-[#171717]"
                >
                  Reason for withdrawing this buyback request *
                </label>
                <input
                  id={`withdraw-reason-${tracking.id}`}
                  name="reason"
                  type="text"
                  required
                  minLength={3}
                  maxLength={400}
                  placeholder="e.g., Decided to keep the device or already repaired locally"
                  className="w-full rounded-xl border border-[#E8E3DC] bg-white px-3.5 py-2 text-xs text-[#171717] focus:border-[#A83D42] focus:outline-none"
                />
                <div className="flex flex-wrap gap-2">
                  <button
                    type="submit"
                    disabled={cancelPending}
                    className="inline-flex items-center gap-1.5 rounded-full bg-[#A83D42] px-4 py-2 text-xs font-medium text-white hover:bg-[#8E2F34] disabled:opacity-50"
                  >
                    {cancelPending ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                    ) : (
                      <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    <span>Confirm Withdrawal</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowCancelForm(false)}
                    className="rounded-full border border-[#E8E3DC] bg-white px-4 py-2 text-xs font-medium text-[#77736F] hover:border-[#171717] hover:text-[#171717]"
                  >
                    Keep Request
                  </button>
                </div>
              </form>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-[#77736F]">
                  Changed your mind? You can withdraw this request anytime before it is received at
                  our Dhaka recovery hub.
                </p>
                <button
                  type="button"
                  onClick={() => setShowCancelForm(true)}
                  className="shrink-0 rounded-full border border-[#A83D42]/40 bg-white px-4 py-1.5 text-xs font-medium text-[#8E2F34] transition-colors hover:bg-[#A83D42]/8"
                >
                  Withdraw Request
                </button>
              </div>
            )}
          </div>
        )}

        <div className="mt-5 grid grid-cols-1 gap-4 text-xs sm:grid-cols-3">
          <InfoPill label="Condition Summary" value={tracking.conditionSummary} />
          <InfoPill
            label="Hub Receipt"
            value={tracking.hasReceipt ? 'Received at Dhaka Hub' : 'Not yet received'}
          />
          <InfoPill
            label="Inspection Status"
            value={tracking.hasInspection ? 'Technical inspection logged' : 'Pending inspection'}
          />
        </div>

        <div className="mt-5 rounded-2xl border border-[#E8E3DC] bg-[#F8F6F2] p-4 text-xs text-[#242323]">
          <span className="block font-mono text-[10px] uppercase tracking-[0.08em] text-[#77736F]">
            Reported Faults
          </span>
          <p className="mt-1 leading-relaxed">{tracking.faultDescription}</p>
        </div>

        {tracking.images.length > 0 && (
          <div className="mt-5">
            <span className="block font-mono text-[10px] uppercase tracking-[0.08em] text-[#77736F]">
              Submitted Photos (Private Signed URLs)
            </span>
            <div className="mt-2 grid grid-cols-2 gap-3 sm:grid-cols-5">
              {tracking.images.map((img) => (
                <a
                  key={img.id}
                  href={img.url}
                  target="_blank"
                  rel="noreferrer"
                  className="overflow-hidden rounded-xl border border-[#E8E3DC] bg-[#F8F6F2]"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={img.url}
                    alt={img.caption ?? 'Submitted device photo'}
                    className="h-24 w-full object-cover transition-transform duration-300 hover:scale-105"
                  />
                </a>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Quotations & Owner Actions */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="font-serif text-2xl text-[#171717]">Inspection &amp; Quotations</h3>
          {tracking.quotations.length > 0 && (
            <span className="font-mono text-[10.5px] uppercase tracking-[0.08em] text-[#77736F]">
              {tracking.quotations.length} quote{tracking.quotations.length === 1 ? '' : 's'} issued
            </span>
          )}
        </div>

        {tracking.quotations.length === 0 ? (
          <div className="rounded-2xl border border-[#E8E3DC] bg-white p-6 text-xs text-[#77736F]">
            No quotations have been issued yet. Preliminary estimates appear here after manual review
            of your photos and fault notes.
          </div>
        ) : (
          tracking.quotations.map((q) => {
            const canDecide =
              tracking.isOwner &&
              q.stage === 'final' &&
              q.status === 'pending' &&
              !q.decision &&
              tracking.status === 'final_offered';

            return (
              <div
                key={q.id}
                className={`rounded-2xl border bg-white p-6 ${
                  canDecide ? 'border-[#A83D42]/45 ring-1 ring-[#A83D42]/10' : 'border-[#E8E3DC]'
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-[#A83D42]">
                      {q.stage === 'initial'
                        ? 'Initial Estimate (Subject to Inspection)'
                        : 'Final Post-Inspection Offer'}
                    </span>
                    <p className="mt-1 font-mono text-2xl font-semibold text-[#171717]">
                      {formatBdt(q.offeredAmountBdt)}
                    </p>
                    <p className="mt-1 text-[11px] text-[#77736F]">
                      Return shipping if rejected:{' '}
                      <strong className="capitalize text-[#242323]">
                        {q.shippingResponsibility}
                      </strong>
                      {q.validUntil &&
                        ` · Valid until ${new Date(q.validUntil).toLocaleDateString('en-BD', {
                          dateStyle: 'medium',
                        })}`}
                    </p>
                  </div>
                  <span
                    className={`rounded-full border px-3 py-1 font-mono text-[10.5px] font-medium uppercase ${
                      q.status === 'accepted'
                        ? 'border-[#849B83]/45 bg-[#849B83]/20 text-[#2F4430]'
                        : q.status === 'rejected'
                          ? 'border-[#A83D42]/35 bg-[#A83D42]/12 text-[#8E2F34]'
                          : 'border-[#E8E3DC] bg-[#F8F6F2] text-[#77736F]'
                    }`}
                  >
                    {q.status}
                  </span>
                </div>

                {q.inspectionSummary && (
                  <p className="mt-4 rounded-xl bg-[#F8F6F2] p-3.5 text-xs leading-relaxed text-[#242323]">
                    <strong>Inspection Summary:</strong> {q.inspectionSummary}
                  </p>
                )}
                {q.changeExplanation && (
                  <p className="mt-2.5 text-xs leading-relaxed text-[#77736F]">
                    <strong className="text-[#171717]">Price Adjustment Note:</strong>{' '}
                    {q.changeExplanation}
                  </p>
                )}
                {q.quotationNotes && (
                  <p className="mt-2 text-xs leading-relaxed text-[#77736F]">{q.quotationNotes}</p>
                )}

                {q.decision && (
                  <div className="mt-4 flex items-start gap-2 border-t border-[#E8E3DC] pt-3 text-xs text-[#242323]">
                    <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#849B83]" aria-hidden="true" />
                    <span>
                      You <strong>{q.decision.decision}</strong> this offer on{' '}
                      {new Date(q.decision.decidedAt).toLocaleString('en-BD')}
                      {q.decision.rejectionReason ? ` — "${q.decision.rejectionReason}"` : ''}.
                    </span>
                  </div>
                )}

                {canDecide && (
                  <div className="mt-5 space-y-3 border-t border-[#E8E3DC] pt-4">
                    <p className="text-[11.5px] leading-relaxed text-[#77736F]">
                      Accepting queues manual payout verification. Rejecting ensures your device will{' '}
                      <strong className="text-[#171717]">never enter inventory</strong> and follows
                      the return-shipping rule shown above.
                    </p>
                    {rejectQuoteId === q.id ? (
                      <form action={formAction} className="space-y-3">
                        <input type="hidden" name="quotationId" value={q.id} />
                        <input type="hidden" name="buybackRequestId" value={tracking.id} />
                        <input type="hidden" name="decision" value="rejected" />
                        <label
                          htmlFor={`reject-reason-${q.id}`}
                          className="block text-xs font-medium text-[#242323]"
                        >
                          Optional reason for declining this final offer
                        </label>
                        <input
                          id={`reject-reason-${q.id}`}
                          name="rejectionReason"
                          type="text"
                          placeholder="e.g., Price too low, prefer return"
                          className="w-full rounded-xl border border-[#E8E3DC] px-3.5 py-2 text-xs focus:border-[#A83D42] focus:outline-none"
                        />
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="submit"
                            disabled={pending}
                            className="inline-flex items-center gap-1.5 rounded-full bg-[#A83D42] px-5 py-2 text-xs font-medium text-white hover:bg-[#8E2F34] disabled:opacity-50"
                          >
                            {pending ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <XCircle className="h-3.5 w-3.5" />
                            )}
                            <span>Confirm Rejection</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setRejectQuoteId(null)}
                            className="rounded-full border border-[#E8E3DC] px-4 py-2 text-xs font-medium text-[#77736F] hover:border-[#171717] hover:text-[#171717]"
                          >
                            Cancel
                          </button>
                        </div>
                      </form>
                    ) : (
                      <div className="flex flex-wrap gap-2.5">
                        <form action={formAction}>
                          <input type="hidden" name="quotationId" value={q.id} />
                          <input type="hidden" name="buybackRequestId" value={tracking.id} />
                          <input type="hidden" name="decision" value="accepted" />
                          <button
                            type="submit"
                            disabled={pending}
                            className="inline-flex items-center gap-1.5 rounded-full bg-[#2F4430] px-5 py-2.5 text-xs font-medium text-white hover:bg-[#1F3020] disabled:opacity-50"
                          >
                            {pending ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <CheckCircle2 className="h-3.5 w-3.5" />
                            )}
                            <span>Accept Final Offer ({formatBdt(q.offeredAmountBdt)})</span>
                          </button>
                        </form>
                        <button
                          type="button"
                          onClick={() => setRejectQuoteId(q.id)}
                          className="inline-flex items-center gap-1.5 rounded-full border border-[#A83D42]/40 bg-white px-5 py-2.5 text-xs font-medium text-[#A83D42] hover:bg-[#A83D42]/8"
                        >
                          <XCircle className="h-3.5 w-3.5" />
                          <span>Reject Offer</span>
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Status Timeline */}
      <div className="rounded-3xl border border-[#E8E3DC] bg-white p-6 sm:p-8">
        <h3 className="flex items-center gap-2 font-serif text-2xl text-[#171717]">
          <Clock className="h-5 w-5 text-[#A83D42]" aria-hidden="true" />
          <span>Status Timeline</span>
        </h3>
        {tracking.history.length === 0 ? (
          <p className="mt-3 text-xs text-[#77736F]">No status transitions logged yet.</p>
        ) : (
          <ol className="mt-5 space-y-4 border-l border-[#E8E3DC] pl-5">
            {tracking.history.map((h, idx) => (
              <li key={h.id} className="relative">
                <span
                  className={`absolute -left-[25px] top-1 h-2.5 w-2.5 rounded-full border-2 border-white ${
                    idx === tracking.history.length - 1 ? 'bg-[#A83D42]' : 'bg-[#849B83]'
                  }`}
                />
                <p className="text-xs font-semibold text-[#171717]">
                  {BUYBACK_STATUS_LABELS[h.toStatus] ?? h.toStatus}
                </p>
                {h.note && <p className="mt-0.5 text-xs text-[#77736F]">{h.note}</p>}
                <p className="mt-0.5 font-mono text-[10px] text-[#77736F]">
                  {new Date(h.createdAt).toLocaleString('en-BD')}
                </p>
              </li>
            ))}
          </ol>
        )}
      </div>
    </div>
  );
}

function InfoPill({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-[#E8E3DC] bg-[#F8F6F2]/60 p-3.5">
      <span className="block font-mono text-[10px] uppercase tracking-[0.08em] text-[#77736F]">
        {label}
      </span>
      <span className="mt-1 block font-medium text-[#171717]">{value}</span>
    </div>
  );
}
