'use client';

import { useActionState, useState } from 'react';
import { AlertTriangle, ChevronDown, ChevronUp } from 'lucide-react';
import { FilterSelect } from '@/components/marketplace/FilterSelect';
import { submitDisputeAction, type DisputeActionState } from '@/lib/disputes/actions';
import { DISPUTE_CATEGORY_LABELS } from '@/lib/disputes/validation';

const CATEGORIES_BY_ENTITY = {
  order: ['delivery_issue', 'payment_mismatch', 'item_quality', 'other'],
  buyback_request: ['buyback_valuation', 'delivery_issue', 'payment_mismatch', 'other'],
  repair_job: ['repair_quality', 'delivery_issue', 'payment_mismatch', 'other'],
  seller_payout: ['seller_settlement', 'payment_mismatch', 'other'],
} as const;

const INITIAL_STATE: DisputeActionState = { status: 'idle' };

export function CustomerDisputeForm({
  entityType,
  entityId,
  referenceLabel,
}: {
  entityType: keyof typeof CATEGORIES_BY_ENTITY;
  entityId: string;
  referenceLabel: string;
}) {
  const [open, setOpen] = useState(false);
  const [state, formAction, pending] = useActionState(submitDisputeAction, INITIAL_STATE);
  const allowedCategories = CATEGORIES_BY_ENTITY[entityType];

  return (
    <section className="rounded-3xl border border-[#E8E3DC] bg-white p-5 sm:p-6">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="flex w-full items-center justify-between gap-3 text-left"
      >
        <div className="flex items-center gap-2.5">
          <AlertTriangle className="h-4 w-4 text-[#A83D42]" aria-hidden="true" />
          <div>
            <h2 className="text-sm font-semibold text-[#171717]">Report an Issue or Dispute</h2>
            <p className="text-[11px] text-[#77736F]">
              Escalate a problem with {referenceLabel} directly to our Dhaka operations team.
            </p>
          </div>
        </div>
        {open ? (
          <ChevronUp className="h-4 w-4 shrink-0 text-[#77736F]" aria-hidden="true" />
        ) : (
          <ChevronDown className="h-4 w-4 shrink-0 text-[#77736F]" aria-hidden="true" />
        )}
      </button>

      {open && (
        <form action={formAction} className="mt-4 space-y-3 border-t border-[#E8E3DC] pt-4">
          <input type="hidden" name="entityType" value={entityType} />
          <input type="hidden" name="entityId" value={entityId} />

          <div>
            <label htmlFor={`dispute-cat-${entityId}`} className="block text-xs font-medium text-[#242323]">
              Issue Category
            </label>
            <div className="mt-1">
              <FilterSelect
                id={`dispute-cat-${entityId}`}
                name="category"
                ariaLabel="Select issue category"
                variant="field"
                defaultValue={allowedCategories[0]}
                options={allowedCategories.map((cat) => ({
                  value: cat,
                  label: DISPUTE_CATEGORY_LABELS[cat],
                }))}
              />
            </div>
          </div>

          <div>
            <label htmlFor={`dispute-sum-${entityId}`} className="block text-xs font-medium text-[#242323]">
              Describe the Issue (10–1,500 characters)
            </label>
            <textarea
              id={`dispute-sum-${entityId}`}
              name="summary"
              rows={3}
              required
              minLength={10}
              maxLength={1500}
              placeholder="Explain what went wrong so our team can investigate..."
              className="mt-1 w-full rounded-xl border border-[#E8E3DC] bg-[#F8F6F2]/50 px-3 py-2 text-xs text-[#171717] focus:border-[#A83D42] focus:bg-white focus:outline-none"
            />
          </div>

          {state.status !== 'idle' && state.message && (
            <p
              role="status"
              className={`rounded-xl p-2.5 text-[11px] ${
                state.status === 'success'
                  ? 'bg-[#849B83]/15 text-[#2F4430]'
                  : 'bg-[#A83D42]/10 text-[#8E2F34]'
              }`}
            >
              {state.message}
            </p>
          )}

          <button
            type="submit"
            disabled={pending || state.status === 'success'}
            className="rounded-full bg-[#171717] px-5 py-2 text-xs font-medium text-[#F8F6F2] transition-colors hover:bg-[#A83D42] disabled:opacity-50"
          >
            {pending ? 'Submitting...' : state.status === 'success' ? 'Escalated' : 'Submit Escalation'}
          </button>
        </form>
      )}
    </section>
  );
}
