'use client';

import { useActionState } from 'react';
import Link from 'next/link';
import { AlertCircle, Loader2, Send } from 'lucide-react';
import { StatusBanner } from '@/components/shared/StatusBanner';
import { postStaffReplyAction, type MessageActionState } from '@/lib/messages/actions';
import type { ConversationThreadView, MessagingLoadResult } from '@/lib/messages/queries';

const INITIAL_STATE: MessageActionState = { status: 'idle' };

export function AdminConversationThreadsPanel({ result }: { result: MessagingLoadResult }) {
  return (
    <section className="space-y-4">
      <div>
        <h2 className="font-serif text-2xl text-[#171717]">Customer Order &amp; Buyback Threads</h2>
        <p className="text-xs text-[#77736F]">
          Two-way customer conversations (separate from private <code className="font-mono">admin_notes</code>).
          Refresh to check for new replies (not real-time).
        </p>
      </div>

      {result.migrationPending ? (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-900"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>
            Unapplied draft{' '}
            <code className="font-mono">supabase/migrations/0011_customer_messages.sql</code> is
            pending approval/application before two-way threads are stored in PostgreSQL.
          </span>
        </div>
      ) : result.error ? (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-2xl border border-red-300 bg-red-50 p-4 text-xs text-red-900"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Failed to load threads: {result.error}</span>
        </div>
      ) : result.threads.length === 0 ? (
        <div className="rounded-2xl border border-[#E8E3DC] bg-white p-8 text-center text-xs text-[#77736F]">
          No authenticated customer threads yet.
        </div>
      ) : (
        <div className="space-y-3">
          {result.threads.map((thread) => (
            <AdminThreadCard key={thread.id} thread={thread} />
          ))}
        </div>
      )}
    </section>
  );
}

function AdminThreadCard({ thread }: { thread: ConversationThreadView }) {
  const [state, action, pending] = useActionState(postStaffReplyAction, INITIAL_STATE);
  const linkedHref =
    thread.entityType === 'order' && thread.entityId
      ? `/admin/orders/${thread.entityId}`
      : thread.entityType === 'buyback' && thread.entityId
        ? `/admin/buybacks/${thread.entityId}`
        : null;

  return (
    <div className="rounded-2xl border border-[#E8E3DC] bg-white p-5 text-xs">
      <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[#E8E3DC] pb-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-sm font-semibold text-[#171717]">{thread.subject}</h3>
            {thread.entityReference && (
              linkedHref ? (
                <Link
                  href={linkedHref}
                  className="rounded-full bg-[#F8F6F2] px-2.5 py-0.5 font-mono text-[10px] font-medium text-[#A83D42] hover:underline"
                >
                  {thread.entityType.toUpperCase()}: {thread.entityReference}
                </Link>
              ) : (
                <span className="rounded-full bg-[#F8F6F2] px-2.5 py-0.5 font-mono text-[10px] text-[#77736F]">
                  {thread.entityReference}
                </span>
              )
            )}
            {thread.unreadCount > 0 && (
              <span className="rounded-full bg-amber-100 border border-amber-300 px-2 py-0.5 font-mono text-[10px] font-semibold text-amber-900">
                {thread.unreadCount} awaiting reply
              </span>
            )}
          </div>
          <p className="mt-0.5 text-[11px] text-[#77736F]">
            Customer: <strong className="text-[#242323]">{thread.customerName}</strong> · Updated{' '}
            {new Date(thread.lastMessageAt).toLocaleString('en-BD')}
          </p>
        </div>
      </div>

      <div className="mt-3 space-y-2">
        {thread.messages.map((m) => (
          <div
            key={m.id}
            className={`rounded-xl px-3.5 py-2 ${
              m.senderRole === 'staff'
                ? 'border border-blue-200 bg-blue-50/70 text-blue-950'
                : 'border border-[#E8E3DC] bg-[#F8F6F2] text-[#171717]'
            }`}
          >
            <div className="mb-0.5 flex items-center justify-between font-mono text-[10px] uppercase text-[#77736F]">
              <span>{m.senderRole === 'staff' ? 'Staff Reply' : thread.customerName}</span>
              <span>{new Date(m.createdAt).toLocaleString('en-BD')}</span>
            </div>
            <p className="whitespace-pre-line">{m.body}</p>
          </div>
        ))}
      </div>

      <form action={action} className="mt-3 space-y-2 border-t border-[#E8E3DC] pt-3">
        <StatusBanner state={state} radius="xl" />
        <input type="hidden" name="threadId" value={thread.id} />
        <div className="flex gap-2">
          <input
            name="body"
            type="text"
            required
            minLength={2}
            placeholder="Write a customer-facing reply (never paste internal notes)..."
            className="flex-1 rounded-full border border-[#E8E3DC] bg-[#F8F6F2]/50 px-4 py-2 text-xs text-[#171717] focus:border-[#A83D42] focus:bg-white focus:outline-none"
          />
          <button
            type="submit"
            disabled={pending}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[#171717] px-4 py-2 text-xs font-medium text-[#F8F6F2] hover:bg-[#A83D42] disabled:opacity-50"
          >
            {pending ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <Send className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span>Send Reply</span>
          </button>
        </div>
      </form>
    </div>
  );
}
