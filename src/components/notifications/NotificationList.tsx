'use client';

import { useState, useTransition } from 'react';
import Link from 'next/link';
import { ArrowRight, Bell, Check, CheckCheck, Loader2 } from 'lucide-react';
import { EmptyState } from '@/components/shared/EmptyState';
import { StatusBanner } from '@/components/shared/StatusBanner';
import {
  markAllNotificationsReadAction,
  markNotificationReadAction,
  type NotificationActionState,
} from '@/lib/notifications/actions';
import {
  countUnreadNotifications,
  formatNotificationEntityLink,
  type NotificationItem,
} from '@/lib/notifications/helpers';

interface NotificationListProps {
  items: NotificationItem[];
}

export function NotificationList({ items }: NotificationListProps) {
  const [filter, setFilter] = useState<'all' | 'unread'>('all');
  const [readIds, setReadIds] = useState<string[]>([]);
  const [actionState, setActionState] = useState<NotificationActionState>({ status: 'idle' });
  const [activeId, setActiveId] = useState<string | null>(null);
  const [markingAll, startMarkAll] = useTransition();
  const [markingOne, startMarkOne] = useTransition();

  const merged = items.map((item) =>
    readIds.includes(item.id) ? { ...item, isRead: true } : item
  );
  const unreadCount = countUnreadNotifications(merged);
  const visible = filter === 'unread' ? merged.filter((n) => !n.isRead) : merged;

  const handleMarkOne = (id: string) => {
    setActiveId(id);
    setActionState({ status: 'idle' });
    startMarkOne(async () => {
      const res = await markNotificationReadAction(id);
      setActionState(res);
      if (res.status === 'success') {
        setReadIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
      }
      setActiveId(null);
    });
  };

  const handleMarkAll = () => {
    setActionState({ status: 'idle' });
    startMarkAll(async () => {
      const res = await markAllNotificationsReadAction();
      setActionState(res);
      if (res.status === 'success') {
        const unreadIds = merged.filter((n) => !n.isRead).map((n) => n.id);
        setReadIds((prev) => Array.from(new Set([...prev, ...unreadIds])));
      }
    });
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-serif text-2xl text-[#171717]">Account Notifications</h2>
          <p className="text-xs text-[#77736F]">
            Updates from buyback reviews, orders, refunds, and partnership applications.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-full border border-[#E8E3DC] bg-white p-0.5 text-[11px]">
            <button
              type="button"
              onClick={() => setFilter('all')}
              className={`rounded-full px-3 py-1 font-medium transition-colors ${
                filter === 'all' ? 'bg-[#171717] text-[#F8F6F2]' : 'text-[#77736F] hover:text-[#171717]'
              }`}
            >
              All ({merged.length})
            </button>
            <button
              type="button"
              onClick={() => setFilter('unread')}
              className={`rounded-full px-3 py-1 font-medium transition-colors ${
                filter === 'unread'
                  ? 'bg-[#A83D42] text-white'
                  : 'text-[#77736F] hover:text-[#171717]'
              }`}
            >
              Unread ({unreadCount})
            </button>
          </div>

          {unreadCount > 0 && (
            <button
              type="button"
              disabled={markingAll}
              onClick={handleMarkAll}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#E8E3DC] bg-white px-3.5 py-1.5 text-[11.5px] font-medium text-[#171717] transition-colors hover:border-[#849B83] hover:text-[#2F4430] disabled:opacity-50"
            >
              {markingAll ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <CheckCheck className="h-3.5 w-3.5 text-[#849B83]" aria-hidden="true" />
              )}
              <span>Mark all read</span>
            </button>
          )}
        </div>
      </div>

      <StatusBanner state={actionState} radius="xl" />

      {visible.length === 0 ? (
        <EmptyState
          icon={Bell}
          title={filter === 'unread' ? 'You are all caught up' : 'No notifications yet'}
          description={
            filter === 'unread'
              ? 'All of your account notifications have been marked as read.'
              : 'Quotation offers, order status updates, and partnership decisions will appear here automatically.'
          }
        />
      ) : (
        <div className="divide-y divide-[#E8E3DC] overflow-hidden rounded-2xl border border-[#E8E3DC] bg-white">
          {visible.map((n) => {
            const entityLink = formatNotificationEntityLink(n.entityType, n.entityId);
            const busy = markingOne && activeId === n.id;

            return (
              <div
                key={n.id}
                className={`p-4 text-xs transition-colors sm:p-5 ${!n.isRead ? 'bg-[#F8F6F2]/70' : ''}`}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    {!n.isRead && (
                      <span
                        className="h-2 w-2 shrink-0 rounded-full bg-[#A83D42]"
                        aria-label="Unread notification"
                      />
                    )}
                    <strong className="text-sm font-medium text-[#171717]">{n.title}</strong>
                  </div>
                  <span className="font-mono text-[10px] text-[#77736F]">
                    {new Date(n.createdAt).toLocaleDateString('en-BD', { dateStyle: 'medium' })}
                  </span>
                </div>

                <p className="mt-1.5 leading-relaxed text-[#77736F]">{n.body}</p>

                <div className="mt-3 flex flex-wrap items-center gap-3">
                  {entityLink && (
                    <Link
                      href={entityLink.href}
                      className="inline-flex items-center gap-1 font-medium text-[#A83D42] hover:underline"
                    >
                      <span>{entityLink.label}</span>
                      <ArrowRight className="h-3 w-3" aria-hidden="true" />
                    </Link>
                  )}

                  {!n.isRead ? (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleMarkOne(n.id)}
                      className="inline-flex items-center gap-1 rounded-full border border-[#E8E3DC] bg-white px-2.5 py-1 text-[11px] font-medium text-[#171717] transition-colors hover:border-[#849B83] hover:text-[#2F4430] disabled:opacity-50"
                    >
                      {busy ? (
                        <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
                      ) : (
                        <Check className="h-3 w-3 text-[#849B83]" aria-hidden="true" />
                      )}
                      <span>Mark as read</span>
                    </button>
                  ) : (
                    <span className="font-mono text-[10px] uppercase tracking-[0.06em] text-[#77736F]">
                      Read
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
