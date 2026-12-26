'use client';

import { useActionState, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Loader2,
  Search,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { respondToQuotationAction, type BuybackActionState } from '@/lib/buyback/actions';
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
  const [state, formAction, pending] = useActionState(respondToQuotationAction, INITIAL_STATE);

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
          Check that the <code className="font-mono">RPB-</code> reference code is spelled correctly and that you are signed into the account that submitted it. Private buyback details are never exposed to other accounts.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {state.status === 'success' && state.message && (
        <div className="flex items-start gap-2 rounded-2xl border border-[#849B83]/45 bg-[#849B83]/15 p-4 text-xs text-[#2F4430]">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{state.message}</span>
        </div>
      )}
      {state.status === 'error' && state.message && (
        <div className="flex items-start gap-2 rounded-2xl border border-[#A83D42]/35 bg-[#A83D42]/[0.06] p-4 text-xs text-[#8E2F34]">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{state.message}</span>
        </div>
      )}

      {/* Header Summary Card */}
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
              Submitted {new Date(tracking.createdAt).toLocaleDateString('en-BD', { dateStyle: 'medium' })} ·{' '}
              Collection: <span className="uppercase">{tracking.pickupPreference}</span>
            </p>
          </div>
          <span className="rounded-full border border-[#A83D42]/30 bg-[#A83D42]/10 px-3.5 py-1.5 font-mono text-[11px] font-semibold text-[#8E2F34]">
            {BUYBACK_STATUS_LABELS[tracking.status] ?? tracking.status}
          </span>
        </div>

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
                    className="h-24 w-full object-cover"
                  />
                </a>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Quotations & Owner Actions */}
      {tracking.quotations.length > 0 && (
        <div className="space-y-4">
          <h3 className="font-serif text-2xl text-[#171717]">Quotations &amp; Offers</h3>
          {tracking.quotations.map((q) => {
            const canDecide =
              tracking.isOwner &&
              q.stage === 'final' &&
              q.status === 'pending' &&
              !q.decision &&
              tracking.status === 'final_offered';

            return (
              <div key={q.id} className="rounded-2xl border border-[#E8E3DC] bg-white p-6">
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
                      Return shipping if rejected: <strong className="capitalize text-[#242323]">{q.shippingResponsibility}</strong>
                      {q.validUntil &&
                        ` · Valid until ${new Date(q.validUntil).toLocaleDateString('en-BD', { dateStyle: 'medium' })}`}
                    </p>
                  </div>
                  <span
                    className={`rounded-full px-3 py-1 font-mono text-[10.5px] font-medium uppercase ${
                      q.status === 'accepted'
                        ? 'bg-[#849B83]/20 text-[#2F4430]'
                        : q.status === 'rejected'
                          ? 'bg-[#A83D42]/12 text-[#8E2F34]'
                          : 'bg-[#F8F6F2] text-[#77736F]'
                    }`}
                  >
                    {q.status}
                  </span>
                </div>

                {q.inspectionSummary && (
                  <p className="mt-3 rounded-xl bg-[#F8F6F2] p-3 text-xs text-[#242323]">
                    <strong>Inspection Summary:</strong> {q.inspectionSummary}
                  </p>
                )}
                {q.changeExplanation && (
                  <p className="mt-2 text-xs text-[#77736F]">
                    <strong className="text-[#171717]">Price Adjustment Note:</strong> {q.changeExplanation}
                  </p>
                )}
                {q.quotationNotes && (
                  <p className="mt-2 text-xs text-[#77736F]">{q.quotationNotes}</p>
                )}

                {q.decision && (
                  <div className="mt-4 flex items-center gap-2 border-t border-[#E8E3DC] pt-3 text-xs text-[#242323]">
                    <ShieldCheck className="h-4 w-4 text-[#849B83]" aria-hidden="true" />
                    <span>
                      You <strong>{q.decision.decision}</strong> this offer on{' '}
                      {new Date(q.decision.decidedAt).toLocaleString('en-BD')}
                      {q.decision.rejectionReason ? ` — "${q.decision.rejectionReason}"` : ''}.
                    </span>
                  </div>
                )}

                {canDecide && (
                  <div className="mt-5 border-t border-[#E8E3DC] pt-4">
                    {rejectQuoteId === q.id ? (
                      <form action={formAction} className="space-y-3">
                        <input type="hidden" name="quotationId" value={q.id} />
                        <input type="hidden" name="buybackRequestId" value={tracking.id} />
                        <input type="hidden" name="decision" value="rejected" />
                        <label className="block text-xs font-medium text-[#242323]">
                          Optional reason for declining this final offer
                        </label>
                        <input
                          name="rejectionReason"
                          type="text"
                          placeholder="e.g., Price too low, prefer return"
                          className="w-full rounded-xl border border-[#E8E3DC] px-3.5 py-2 text-xs focus:border-[#A83D42] focus:outline-none"
                        />
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="submit"
                            disabled={pending}
                            className="inline-flex items-center gap-1.5 rounded-full bg-[#A83D42] px-5 py-2 text-xs font-medium text-white hover:bg-[#8E2F34]"
                          >
                            {pending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <XCircle className="h-3.5 w-3.5" />}
                            <span>Confirm Rejection</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setRejectQuoteId(null)}
                            className="rounded-full border border-[#E8E3DC] px-4 py-2 text-xs font-medium text-[#77736F]"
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
                            className="inline-flex items-center gap-1.5 rounded-full bg-[#849B83] px-5 py-2.5 text-xs font-medium text-white hover:bg-[#6E856D]"
                          >
                            {pending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CheckCircle2 className="h-3.5 w-3.5" />}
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
          })}
        </div>
      )}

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
            {tracking.history.map((h) => (
              <li key={h.id} className="relative">
                <span className="absolute -left-[25px] top-1 h-2.5 w-2.5 rounded-full border-2 border-white bg-[#A83D42]" />
                <p className="text-xs font-semibold text-[#171717]">
                  {BUYBACK_STATUS_LABELS[h.toStatus] ?? h.toStatus}
                </p>
                <p className="mt-0.5 text-xs text-[#77736F]">{h.note}</p>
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
