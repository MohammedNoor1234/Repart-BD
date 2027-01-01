'use client';

import { useEffect, useRef, useState, useTransition } from 'react';
import Link from 'next/link';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, Bell, Check, CheckCheck } from 'lucide-react';
import { CONCEPT_EASE } from '@/components/concept/motion/ConceptMotion';
import {
  markAllNotificationsReadAction,
  markNotificationReadAction,
} from '@/lib/notifications/actions';
import type { HeaderNotificationPreview } from '@/lib/notifications/header-preview';

interface HeaderNotificationBellProps {
  initialItems: HeaderNotificationPreview[];
  initialUnreadCount: number;
  iconBtnClassName: string;
  isDarkChrome: boolean;
}

function formatRelativeTime(iso: string): string {
  const ts = Date.parse(iso);
  if (!Number.isFinite(ts)) return '';
  const diffMin = Math.floor((Date.now() - ts) / 60_000);
  if (diffMin < 1) return 'Just now';
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  try {
    return new Intl.DateTimeFormat('en-BD', {
      month: 'short',
      day: 'numeric',
    }).format(new Date(ts));
  } catch {
    return '';
  }
}

export function HeaderNotificationBell({
  initialItems,
  initialUnreadCount,
  iconBtnClassName,
  isDarkChrome,
}: HeaderNotificationBellProps) {
  const [open, setOpen] = useState(false);
  const [filter, setFilter] = useState<'all' | 'unread'>('all');
  const [items, setItems] = useState<HeaderNotificationPreview[]>(initialItems);
  const [unreadCount, setUnreadCount] = useState<number>(initialUnreadCount);
  const [isPending, startTransition] = useTransition();
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setItems(initialItems);
    setUnreadCount(initialUnreadCount);
  }, [initialItems, initialUnreadCount]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    const onClickOutside = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('mousedown', onClickOutside);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('mousedown', onClickOutside);
    };
  }, [open]);

  const visibleItems =
    filter === 'unread' ? items.filter((item) => !item.isRead) : items;

  const handleMarkOne = (id: string) => {
    const target = items.find((i) => i.id === id);
    if (!target || target.isRead) return;
    setItems((prev) => prev.map((i) => (i.id === id ? { ...i, isRead: true } : i)));
    setUnreadCount((c) => Math.max(0, c - 1));
    startTransition(async () => {
      const res = await markNotificationReadAction(id);
      if (res.status === 'error') {
        setItems((prev) => prev.map((i) => (i.id === id ? { ...i, isRead: false } : i)));
        setUnreadCount((c) => c + 1);
      }
    });
  };

  const handleMarkAll = () => {
    if (unreadCount === 0) return;
    const prevItems = items;
    const prevCount = unreadCount;
    setItems((prev) => prev.map((i) => ({ ...i, isRead: true })));
    setUnreadCount(0);
    startTransition(async () => {
      const res = await markAllNotificationsReadAction();
      if (res.status === 'error') {
        setItems(prevItems);
        setUnreadCount(prevCount);
      }
    });
  };

  const panelClass = isDarkChrome
    ? 'border-white/[0.12] bg-[#161714] text-[#F6F4EF] shadow-[0_22px_54px_-14px_rgba(0,0,0,0.65)]'
    : 'border-[#E5E1D8] bg-white text-[#20211F] shadow-[0_20px_48px_-14px_rgba(23,23,23,0.16)]';
  const dividerClass = isDarkChrome ? 'border-white/[0.08]' : 'border-[#E5E1D8]';
  const mutedClass = isDarkChrome ? 'text-[#F6F4EF]/58' : 'text-[#64635E]';
  const hoverRowClass = isDarkChrome ? 'hover:bg-white/[0.04]' : 'hover:bg-[#F8F6F2]';

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-label={`Open notifications (${unreadCount} unread)`}
        title="Notifications & Updates"
        className={`relative inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border transition-colors duration-150 ${iconBtnClassName}`}
      >
        <Bell className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        {unreadCount > 0 && (
          <span className="absolute -top-0.5 -right-0.5 inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#A83D42] px-1 font-mono text-[9.5px] font-semibold text-white">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            role="dialog"
            aria-label="Recent notifications"
            initial={{ opacity: 0, y: 8, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 6, scale: 0.98 }}
            transition={{ duration: 0.18, ease: CONCEPT_EASE }}
            className={`fixed top-[72px] right-3 left-3 z-50 overflow-hidden rounded-2xl border sm:absolute sm:top-full sm:right-0 sm:left-auto sm:mt-2.5 sm:w-[360px] ${panelClass}`}
          >
            {/* Header */}
            <div className={`flex items-center justify-between gap-2 border-b px-4 py-3 ${dividerClass}`}>
              <div className="flex items-center gap-2">
                <p className="text-[13px] font-semibold tracking-[-0.01em]">Notifications</p>
                {unreadCount > 0 && (
                  <span className="rounded-full bg-[#A83D42]/15 px-2 py-0.5 font-mono text-[10px] font-semibold text-[#D0666B]">
                    {unreadCount} unread
                  </span>
                )}
              </div>
              {unreadCount > 0 && (
                <button
                  type="button"
                  disabled={isPending}
                  onClick={handleMarkAll}
                  className={`inline-flex items-center gap-1 rounded-full px-2 py-1 text-[11px] font-medium transition-colors disabled:opacity-50 ${
                    isDarkChrome
                      ? 'text-[#A5B49D] hover:bg-white/[0.06]'
                      : 'text-[#344430] hover:bg-[#F8F6F2]'
                  }`}
                >
                  <CheckCheck className="h-3 w-3" aria-hidden="true" />
                  <span>Mark all read</span>
                </button>
              )}
            </div>

            {/* All / Unread Toggle */}
            <div className={`flex items-center gap-1.5 border-b px-4 py-2 ${dividerClass}`}>
              {(['all', 'unread'] as const).map((tab) => {
                const active = filter === tab;
                return (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setFilter(tab)}
                    className={`rounded-full px-3 py-1 text-[11px] font-medium capitalize transition-colors ${
                      active
                        ? isDarkChrome
                          ? 'bg-[#F6F4EF] text-[#171717]'
                          : 'bg-[#171717] text-[#F8F6F2]'
                        : mutedClass
                    }`}
                  >
                    {tab === 'all' ? `All (${items.length})` : `Unread (${unreadCount})`}
                  </button>
                );
              })}
            </div>

            {/* List */}
            <div className="max-h-[340px] overflow-y-auto">
              {visibleItems.length === 0 ? (
                <div className="px-4 py-10 text-center">
                  <p className="text-[13px] font-medium">
                    {filter === 'unread' ? 'All caught up' : 'No notifications yet'}
                  </p>
                  <p className={`mt-1 text-[12px] ${mutedClass}`}>
                    {filter === 'unread'
                      ? 'You have no unread updates right now.'
                      : 'Order, buyback, repair, and message alerts will show up here.'}
                  </p>
                </div>
              ) : (
                <ul className={`divide-y ${dividerClass}`}>
                  {visibleItems.map((item) => (
                    <li
                      key={item.id}
                      className={`group flex items-start gap-2.5 px-4 py-3 transition-colors ${hoverRowClass}`}
                    >
                      <span
                        className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${
                          item.isRead
                            ? isDarkChrome
                              ? 'bg-white/20'
                              : 'bg-[#D6D1C8]'
                            : 'bg-[#A83D42]'
                        }`}
                        aria-hidden="true"
                      />
                      <Link
                        href={item.href}
                        onClick={() => {
                          if (!item.isRead) handleMarkOne(item.id);
                          setOpen(false);
                        }}
                        className="min-w-0 flex-1"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <p
                            className={`truncate text-[12.5px] ${
                              item.isRead ? 'font-normal opacity-80' : 'font-semibold'
                            }`}
                          >
                            {item.title}
                          </p>
                          <span className={`shrink-0 font-mono text-[10px] ${mutedClass}`}>
                            {formatRelativeTime(item.createdAt)}
                          </span>
                        </div>
                        <p className={`mt-0.5 line-clamp-2 text-[11.5px] leading-snug ${mutedClass}`}>
                          {item.body}
                        </p>
                      </Link>
                      {!item.isRead && (
                        <button
                          type="button"
                          onClick={() => handleMarkOne(item.id)}
                          aria-label={`Mark "${item.title}" as read`}
                          title="Mark as read"
                          className={`mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full border transition-colors ${
                            isDarkChrome
                              ? 'border-white/15 text-[#A5B49D] hover:border-[#A5B49D]'
                              : 'border-[#E5E1D8] text-[#64635E] hover:border-[#A83D42] hover:text-[#A83D42]'
                          }`}
                        >
                          <Check className="h-3 w-3" aria-hidden="true" />
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* Footer Link to full inbox */}
            <div className={`flex items-center justify-between border-t px-4 py-2.5 ${dividerClass}`}>
              <Link
                href="/dashboard?tab=notifications"
                onClick={() => setOpen(false)}
                className={`inline-flex w-full items-center justify-between text-[12px] font-medium transition-colors ${
                  isDarkChrome
                    ? 'text-[#A5B49D] hover:text-[#F6F4EF]'
                    : 'text-[#A83D42] hover:text-[#8E2F34]'
                }`}
              >
                <span>Open full inbox</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
