'use client';

import { useActionState } from 'react';
import { adminUpdateDisputeAction, type DisputeActionState } from '@/lib/disputes/actions';
import type { AdminDisputeRow } from '@/lib/disputes/queries';
import {
  DISPUTE_CATEGORY_LABELS,
  DISPUTE_PRIORITIES,
  DISPUTE_STATUSES,
  DISPUTE_STATUS_LABELS,
} from '@/lib/disputes/validation';

const INITIAL: DisputeActionState = { status: 'idle' };

function DisputeCard({ dispute }: { dispute: AdminDisputeRow }) {
  const [state, formAction, pending] = useActionState(adminUpdateDisputeAction, INITIAL);

  return (
    <div className="rounded-2xl border border-[#E8E3DC] bg-white p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono text-xs font-semibold text-[#171717]">
            {dispute.referenceCode || dispute.entityType}
          </span>
          <span className="rounded-full bg-[#F8F6F2] px-2.5 py-0.5 font-mono text-[10px] uppercase text-[#77736F]">
            {DISPUTE_CATEGORY_LABELS[dispute.category as keyof typeof DISPUTE_CATEGORY_LABELS] ??
              dispute.category}
          </span>
          <span
            className={`rounded-full px-2.5 py-0.5 font-mono text-[10px] font-medium ${
              dispute.status === 'resolved'
                ? 'bg-[#849B83]/20 text-[#2F4430]'
                : dispute.status === 'dismissed'
                  ? 'bg-[#E8E3DC] text-[#77736F]'
                  : 'bg-[#A83D42]/12 text-[#8E2F34]'
            }`}
          >
            {DISPUTE_STATUS_LABELS[dispute.status]}
          </span>
        </div>
        <span className="font-mono text-[10.5px] text-[#77736F]">
          {new Date(dispute.createdAt).toLocaleString('en-BD', {
            dateStyle: 'medium',
            timeStyle: 'short',
          })}
        </span>
      </div>

      <p className="mt-2.5 text-xs leading-relaxed text-[#242323]">{dispute.summary}</p>

      <form action={formAction} className="mt-4 grid grid-cols-1 gap-3 border-t border-[#E8E3DC] pt-3 sm:grid-cols-4">
        <input type="hidden" name="disputeId" value={dispute.id} />
        <select
          name="status"
          defaultValue={dispute.status}
          className="rounded-xl border border-[#E8E3DC] bg-white px-3 py-2 text-xs"
        >
          {DISPUTE_STATUSES.map((s) => (
            <option key={s} value={s}>
              {DISPUTE_STATUS_LABELS[s]}
            </option>
          ))}
        </select>
        <select
          name="priority"
          defaultValue={dispute.priority}
          className="rounded-xl border border-[#E8E3DC] bg-white px-3 py-2 text-xs"
        >
          {DISPUTE_PRIORITIES.map((p) => (
            <option key={p} value={p}>
              Priority: {p}
            </option>
          ))}
        </select>
        <input
          name="resolutionNote"
          defaultValue={dispute.resolutionNote}
          placeholder="Customer-visible resolution note..."
          maxLength={1500}
          className="rounded-xl border border-[#E8E3DC] bg-[#F8F6F2]/50 px-3 py-2 text-xs sm:col-span-2"
        />
        <input
          name="adminNotes"
          defaultValue={dispute.adminNotes}
          placeholder="Private internal note (never exposed to customers)..."
          maxLength={1500}
          className="rounded-xl border border-[#E8E3DC] bg-[#F8F6F2]/50 px-3 py-2 text-xs sm:col-span-3"
        />
        <button
          type="submit"
          disabled={pending}
          className="rounded-full bg-[#171717] px-4 py-2 text-xs font-medium text-[#F8F6F2] hover:bg-[#A83D42] disabled:opacity-50"
        >
          {pending ? 'Saving...' : 'Save Update'}
        </button>
      </form>
      {state.status !== 'idle' && state.message && (
        <p className={`mt-2 text-[11px] ${state.status === 'success' ? 'text-[#2F4430]' : 'text-[#A83D42]'}`}>
          {state.message}
        </p>
      )}
    </div>
  );
}

export function AdminDisputesClient({ rows }: { rows: AdminDisputeRow[] }) {
  if (rows.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-[#E8E3DC] bg-white p-10 text-center text-xs text-[#77736F]">
        No operational disputes or exceptions logged in this queue.
      </div>
    );
  }
  return (
    <div className="space-y-4">
      {rows.map((d) => (
        <DisputeCard key={d.id} dispute={d} />
      ))}
    </div>
  );
}
