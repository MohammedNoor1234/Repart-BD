'use client';

import { useActionState } from 'react';
import { Loader2, Mail, Phone } from 'lucide-react';
import { StatusBanner } from '@/components/shared/StatusBanner';
import { getToneBadgeClasses } from '@/lib/domain/customer-guidance';
import { updateContactMessageAction, type SupportActionState } from '@/lib/support/actions';
import {
  CONTACT_STATUS_LABELS,
  CONTACT_STATUS_VALUES,
  getContactMessageBadgeTone,
} from '@/lib/support/validation';
import type { AdminContactMessageRow } from '@/lib/support/queries';

const INITIAL_STATE: SupportActionState = { status: 'idle' };

export function AdminMessageCard({ item }: { item: AdminContactMessageRow }) {
  const [state, action, pending] = useActionState(updateContactMessageAction, INITIAL_STATE);

  return (
    <article className="rounded-2xl border border-[#E8E3DC] bg-white p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-medium ${getToneBadgeClasses(
                getContactMessageBadgeTone(item.status)
              )}`}
            >
              {CONTACT_STATUS_LABELS[item.status] ?? item.status}
            </span>
            <span className="font-mono text-[10.5px] text-[#77736F]">
              {new Date(item.createdAt).toLocaleString('en-BD')}
            </span>
          </div>
          <h2 className="mt-2 text-base font-semibold text-[#171717]">{item.subject}</h2>
          <p className="mt-1 flex flex-wrap items-center gap-3 text-xs text-[#77736F]">
            <strong className="font-medium text-[#242323]">{item.name}</strong>
            <span className="inline-flex items-center gap-1">
              <Mail className="h-3 w-3" aria-hidden="true" />
              {item.email}
            </span>
            {item.phone && (
              <span className="inline-flex items-center gap-1 font-mono">
                <Phone className="h-3 w-3" aria-hidden="true" />
                {item.phone}
              </span>
            )}
          </p>
        </div>
      </div>

      <p className="mt-3 whitespace-pre-wrap rounded-xl bg-[#F8F6F2] p-3.5 text-xs leading-relaxed text-[#242323]">
        {item.message}
      </p>

      <form action={action} className="mt-4 space-y-2.5 border-t border-[#E8E3DC] pt-3.5">
        <input type="hidden" name="messageId" value={item.id} />
        <StatusBanner state={state} size="compact" radius="lg" />
        <div className="grid grid-cols-1 gap-2.5 md:grid-cols-12">
          <div className="md:col-span-3">
            <label htmlFor={`msg-status-${item.id}`} className="sr-only">
              Status for {item.subject}
            </label>
            <select
              id={`msg-status-${item.id}`}
              name="status"
              defaultValue={item.status}
              className="w-full rounded-xl border border-[#E8E3DC] bg-white px-3 py-2 text-xs text-[#171717]"
            >
              {CONTACT_STATUS_VALUES.map((s) => (
                <option key={s} value={s}>
                  {CONTACT_STATUS_LABELS[s]}
                </option>
              ))}
            </select>
          </div>
          <div className="md:col-span-6">
            <label htmlFor={`msg-notes-${item.id}`} className="sr-only">
              Internal staff notes for {item.subject}
            </label>
            <input
              id={`msg-notes-${item.id}`}
              name="adminNotes"
              defaultValue={item.adminNotes}
              placeholder="Private staff notes (never shown publicly)..."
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
    </article>
  );
}
