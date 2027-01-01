'use client';

import { useActionState, useState } from 'react';
import { AlertCircle, Loader2, MessageSquare, Plus, Send } from 'lucide-react';
import { FilterSelect } from '@/components/marketplace/FilterSelect';
import { StatusBanner } from '@/components/shared/StatusBanner';
import {
  createConversationThreadAction,
  markConversationReadAction,
  postCustomerReplyAction,
  type MessageActionState,
} from '@/lib/messages/actions';
import type { ConversationThreadView, MessagingLoadResult } from '@/lib/messages/queries';

const INITIAL_STATE: MessageActionState = { status: 'idle' };

interface LinkedEntityOption {
  type: 'order' | 'buyback';
  id: string;
  label: string;
}

export function CustomerMessagesPanel({
  result,
  orderOptions,
  buybackOptions,
}: {
  result: MessagingLoadResult;
  orderOptions: LinkedEntityOption[];
  buybackOptions: LinkedEntityOption[];
}) {
  const [showNew, setShowNew] = useState(false);
  const [selectedEntity, setSelectedEntity] = useState('');
  const [createState, createAction, creating] = useActionState(
    createConversationThreadAction,
    INITIAL_STATE
  );

  const entityChoice = selectedEntity ? selectedEntity.split('|') : ['general', ''];
  const entityType = entityChoice[0] === 'order' || entityChoice[0] === 'buyback' ? entityChoice[0] : 'general';
  const entityId = entityChoice[1] ?? '';

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-serif text-2xl text-[#171717]">Messages</h2>
          <p className="text-xs text-[#77736F]">
            Two-way conversations linked to your own orders and buyback requests. Refresh this page
            to check for new staff replies (not real-time).
          </p>
        </div>
        {!result.migrationPending && (
          <button
            type="button"
            onClick={() => setShowNew((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#A83D42] px-4 py-2 text-xs font-medium text-white hover:bg-[#8E2F34]"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{showNew ? 'Cancel' : 'New Message'}</span>
          </button>
        )}
      </div>

      {result.migrationPending ? (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-2xl border border-amber-300 bg-amber-50 p-5 text-xs text-amber-900"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <div>
            <p className="font-semibold">Support messaging is temporarily unavailable</p>
            <p className="mt-1">
              Two-way order and buyback reply threads are not active right now. In the meantime,
              please reach our team via <code className="font-mono">/contact</code> or the Support
              assistant.
            </p>
          </div>
        </div>
      ) : result.error ? (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-2xl border border-red-300 bg-red-50 p-4 text-xs text-red-900"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Unable to load conversations: {result.error}</span>
        </div>
      ) : (
        <>
          {showNew && (
            <form
              action={createAction}
              className="space-y-3 rounded-2xl border border-[#E8E3DC] bg-white p-5 text-xs"
            >
              <StatusBanner state={createState} radius="xl" />
              <input type="hidden" name="entityType" value={entityType} />
              <input type="hidden" name="entityId" value={entityId} />
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="msg-subject" className="block font-medium text-[#242323]">
                    Subject *
                  </label>
                  <input
                    id="msg-subject"
                    name="subject"
                    type="text"
                    required
                    minLength={4}
                    placeholder="Question about delivery or offer"
                    className="mt-1 w-full rounded-xl border border-[#E8E3DC] px-3 py-2 text-xs text-[#171717]"
                  />
                </div>
                <div>
                  <label htmlFor="msg-link" className="block font-medium text-[#242323]">
                    Link to Order / Buyback (Optional)
                  </label>
                  <div className="mt-1">
                    <FilterSelect
                      id="msg-link"
                      name="linkedEntity"
                      ariaLabel="Link to order or buyback"
                      variant="field"
                      value={selectedEntity}
                      onChangeValue={setSelectedEntity}
                      options={[
                        { value: '', label: 'General Inquiry' },
                        ...orderOptions.map((o) => ({
                          value: `order|${o.id}`,
                          label: `Order: ${o.label}`,
                        })),
                        ...buybackOptions.map((b) => ({
                          value: `buyback|${b.id}`,
                          label: `Buyback: ${b.label}`,
                        })),
                      ]}
                    />
                  </div>
                </div>
              </div>
              <div>
                <label htmlFor="msg-body" className="block font-medium text-[#242323]">
                  Message *
                </label>
                <textarea
                  id="msg-body"
                  name="body"
                  rows={3}
                  required
                  minLength={3}
                  placeholder="Write your question for our Dhaka support team..."
                  className="mt-1 w-full rounded-xl border border-[#E8E3DC] px-3 py-2 text-xs text-[#171717]"
                />
              </div>
              <button
                type="submit"
                disabled={creating}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#171717] px-5 py-2 text-xs font-medium text-[#F8F6F2] hover:bg-[#A83D42] disabled:opacity-50"
              >
                {creating ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <Send className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>Send Message</span>
              </button>
            </form>
          )}

          {result.threads.length === 0 ? (
            <div className="rounded-2xl border border-[#E8E3DC] bg-white p-10 text-center text-xs text-[#77736F]">
              <MessageSquare className="mx-auto h-6 w-6 text-[#77736F]/70" aria-hidden="true" />
              <p className="mt-2 font-medium text-[#171717]">No conversations yet</p>
              <p className="mt-1">Start a thread above to message our team about an order or buyback.</p>
            </div>
          ) : (
            <div className="space-y-4">
              {result.threads.map((thread) => (
                <CustomerThreadCard key={thread.id} thread={thread} />
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}

function CustomerThreadCard({ thread }: { thread: ConversationThreadView }) {
  const [replyState, replyAction, replying] = useActionState(
    postCustomerReplyAction,
    INITIAL_STATE
  );
  const [readState, readAction, markingRead] = useActionState(
    markConversationReadAction,
    INITIAL_STATE
  );

  return (
    <div className="rounded-2xl border border-[#E8E3DC] bg-white p-5 text-xs">
      <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[#E8E3DC] pb-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-sm font-semibold text-[#171717]">{thread.subject}</h3>
            {thread.entityReference && (
              <span className="rounded-full bg-[#F8F6F2] px-2 py-0.5 font-mono text-[10px] text-[#77736F]">
                {thread.entityType.toUpperCase()}: {thread.entityReference}
              </span>
            )}
            {thread.unreadCount > 0 && (
              <span className="rounded-full bg-[#A83D42] px-2 py-0.5 font-mono text-[10px] font-semibold text-white">
                {thread.unreadCount} new
              </span>
            )}
          </div>
          <p className="mt-0.5 text-[11px] text-[#77736F]">
            Updated {new Date(thread.lastMessageAt).toLocaleString('en-BD')} · Status: {thread.status}
          </p>
        </div>
        {thread.unreadCount > 0 && (
          <form action={readAction}>
            <input type="hidden" name="threadId" value={thread.id} />
            <button
              type="submit"
              disabled={markingRead}
              className="rounded-full border border-[#E8E3DC] bg-[#F8F6F2] px-3 py-1 text-[11px] font-medium text-[#171717] hover:border-[#A83D42] hover:text-[#A83D42] disabled:opacity-50"
            >
              {markingRead ? 'Marking...' : 'Mark read'}
            </button>
          </form>
        )}
      </div>
      {readState.status === 'error' && (
        <div className="mt-2">
          <StatusBanner state={readState} radius="xl" />
        </div>
      )}

      <div className="mt-3 space-y-2.5">
        {thread.messages.map((m) => (
          <div
            key={m.id}
            className={`rounded-xl px-3.5 py-2.5 ${
              m.senderRole === 'staff'
                ? 'border border-blue-200 bg-blue-50/70 text-blue-950'
                : 'border border-[#E8E3DC] bg-[#F8F6F2] text-[#171717]'
            }`}
          >
            <div className="mb-1 flex items-center justify-between gap-2 font-mono text-[10px] uppercase text-[#77736F]">
              <span>{m.senderRole === 'staff' ? 'RePart BD Staff' : 'You'}</span>
              <span>{new Date(m.createdAt).toLocaleString('en-BD')}</span>
            </div>
            <p className="whitespace-pre-line">{m.body}</p>
          </div>
        ))}
      </div>

      {thread.status === 'open' && (
        <form action={replyAction} className="mt-3 space-y-2 border-t border-[#E8E3DC] pt-3">
          <StatusBanner state={replyState} radius="xl" />
          <input type="hidden" name="threadId" value={thread.id} />
          <div className="flex gap-2">
            <input
              name="body"
              type="text"
              required
              minLength={2}
              placeholder="Write a reply..."
              aria-label="Reply to conversation"
              className="flex-1 rounded-full border border-[#E8E3DC] bg-[#F8F6F2]/50 px-4 py-2 text-xs text-[#171717] focus:border-[#A83D42] focus:bg-white focus:outline-none"
            />
            <button
              type="submit"
              disabled={replying}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[#171717] px-4 py-2 text-xs font-medium text-[#F8F6F2] hover:bg-[#A83D42] disabled:opacity-50"
            >
              {replying ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <Send className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>Reply</span>
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
