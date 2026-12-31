'use client';

import { useActionState } from 'react';
import { Loader2, Mail, Phone } from 'lucide-react';
import { AdminMoveToTrashButton } from '@/components/admin/AdminMoveToTrashButton';
import { StatusBanner } from '@/components/shared/StatusBanner';
import { getToneBadgeClasses } from '@/lib/domain/customer-guidance';
import { formatBdt } from '@/lib/domain/pricing';
import { updatePartRequestAction, type SupportActionState } from '@/lib/support/actions';
import {
  getPartRequestBadgeTone,
  PART_REQUEST_STATUS_LABELS,
  PART_REQUEST_STATUS_VALUES,
} from '@/lib/support/validation';
import type { AdminPartRequestRow } from '@/lib/support/queries';

const INITIAL_STATE: SupportActionState = { status: 'idle' };

export function AdminPartRequestCard({ item }: { item: AdminPartRequestRow }) {
  const [state, action, pending] = useActionState(updatePartRequestAction, INITIAL_STATE);

  return (
    <article className="rounded-2xl border border-[#E8E3DC] bg-white p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-[10.5px] uppercase tracking-[0.06em] text-[#77736F]">
              {item.categoryName}
            </span>
            <span
              className={`rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-medium ${getToneBadgeClasses(
                getPartRequestBadgeTone(item.status)
              )}`}
            >
              {PART_REQUEST_STATUS_LABELS[item.status] ?? item.status}
            </span>
            {item.userId ? (
              <span className="rounded-full bg-[#849B83]/15 px-2 py-0.5 font-mono text-[9.5px] text-[#2F4430]">
                Account linked (notifies on change)
              </span>
            ) : (
              <span className="rounded-full bg-[#E8E3DC]/70 px-2 py-0.5 font-mono text-[9.5px] text-[#77736F]">
                Guest request
              </span>
            )}
          </div>
          <h2 className="mt-2 text-base font-semibold text-[#171717]">
            {item.partName} <span className="font-normal text-[#77736F]">× {item.quantity}</span>
          </h2>
          <p className="mt-0.5 text-xs text-[#77736F]">
            Compatible: <strong className="text-[#242323]">{item.brandModel}</strong>
            {item.specification && ` · Spec: ${item.specification}`}
            {item.maxBudgetBdt !== null && ` · Max budget: ${formatBdt(item.maxBudgetBdt)}`}
          </p>
          <p className="mt-1 flex flex-wrap items-center gap-3 text-xs text-[#77736F]">
            <strong className="font-medium text-[#242323]">{item.contactName}</strong>
            <span className="inline-flex items-center gap-1 font-mono">
              <Phone className="h-3 w-3" aria-hidden="true" />
              {item.contactPhone}
            </span>
            {item.contactEmail && (
              <span className="inline-flex items-center gap-1">
                <Mail className="h-3 w-3" aria-hidden="true" />
                {item.contactEmail}
              </span>
            )}
          </p>
        </div>
        <span className="font-mono text-[10.5px] text-[#77736F]">
          {new Date(item.createdAt).toLocaleDateString('en-BD', { dateStyle: 'medium' })}
        </span>
      </div>

      {item.notes && (
        <p className="mt-3 rounded-xl bg-[#F8F6F2] p-3 text-xs leading-relaxed text-[#242323]">
          {item.notes}
        </p>
      )}

      <form action={action} className="mt-4 space-y-2.5 border-t border-[#E8E3DC] pt-3.5">
        <input type="hidden" name="requestId" value={item.id} />
        <StatusBanner state={state} size="compact" radius="lg" />
        <div className="grid grid-cols-1 gap-2.5 md:grid-cols-12">
          <div className="md:col-span-3">
            <label htmlFor={`pr-status-${item.id}`} className="sr-only">
              Status for {item.partName}
            </label>
            <select
              id={`pr-status-${item.id}`}
              name="status"
              defaultValue={item.status}
              className="w-full rounded-xl border border-[#E8E3DC] bg-white px-3 py-2 text-xs text-[#171717]"
            >
              {PART_REQUEST_STATUS_VALUES.map((s) => (
                <option key={s} value={s}>
                  {PART_REQUEST_STATUS_LABELS[s]}
                </option>
              ))}
            </select>
          </div>
          <div className="md:col-span-6">
            <label htmlFor={`pr-notes-${item.id}`} className="sr-only">
              Internal staff notes for {item.partName}
            </label>
            <input
              id={`pr-notes-${item.id}`}
              name="adminNotes"
              defaultValue={item.adminNotes}
              placeholder="Private sourcing notes (never shown to customers)..."
              className="w-full rounded-xl border border-[#E8E3DC] px-3 py-2 text-xs text-[#171717] focus:border-[#A83D42] focus:outline-none"
            />
          </div>
          <div className="md:col-span-3">
            <button
              type="submit"
              disabled={pending}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-full bg-[#171717] px-4 py-2 text-xs font-medium text-[#F8F6F2] transition-colors hover:bg-[#A83D42] disabled:opacity-50"
            >
              {pending && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
              <span>Save Update</span>
            </button>
          </div>
        </div>
      </form>

      <div className="mt-3">
        <AdminMoveToTrashButton
          entityType="part_request"
          entityId={item.id}
          label={item.partName}
        />
      </div>
    </article>
  );
}
