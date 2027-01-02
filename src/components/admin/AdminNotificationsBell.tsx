'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Bell, CheckCheck, ExternalLink } from 'lucide-react';
import type {
  AdminNotificationItem,
  AdminNotificationsSnapshot,
} from '@/lib/admin/notifications';

interface Props {
  initial: AdminNotificationsSnapshot;
  onSnapshot: (next: AdminNotificationsSnapshot) => void;
}

const POLL_INTERVAL_MS = 30_000;

export function AdminNotificationsBell({ initial, onSnapshot }: Props) {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<AdminNotificationItem[]>(initial.items);
  const [totalUnread, setTotalUnread] = useState(initial.counts.total);
  const [migrationPending, setMigrationPending] = useState(initial.counts.migrationPending);
  const [busy, setBusy] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let active = true;
    const poll = async () => {
      if (document.visibilityState !== 'visible') return;
      try {
        const res = await fetch('/api/admin/notifications', { cache: 'no-store' });
        if (!res.ok) return;
        const data = (await res.json()) as AdminNotificationsSnapshot;
        if (!active) return;
        setItems(data.items);
        setTotalUnread(data.counts.total);
        setMigrationPending(data.counts.migrationPending);
        onSnapshot(data);
      } catch {
        // Silent network retry on next tick
      }
    };

    const timer = window.setInterval(() => {
      void poll();
    }, POLL_INTERVAL_MS);

    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [onSnapshot]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const markRead = async (payload: { id?: string; markAll?: boolean }) => {
    if (migrationPending || busy) return;
    setBusy(true);
    try {
      const res = await fetch('/api/admin/notifications', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        const data = (await res.json()) as AdminNotificationsSnapshot;
        setItems(data.items);
        setTotalUnread(data.counts.total);
        onSnapshot(data);
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-label={`Admin notifications (${totalUnread} unread)`}
        className="relative inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#E5E1D8] bg-white text-[#171717] transition-colors hover:border-[#A83D42] hover:text-[#A83D42]"
      >
        <Bell className="h-4 w-4" aria-hidden="true" />
        {totalUnread > 0 && (
          <span className="absolute -top-0.5 -right-0.5 inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#A83D42] px-1 font-mono text-[9.5px] font-bold text-white">
            {totalUnread > 99 ? '99+' : totalUnread}
          </span>
        )}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Admin notification inbox"
          className="absolute right-0 top-[calc(100%+8px)] z-50 w-[340px] max-w-[92vw] overflow-hidden rounded-2xl border border-[#E5E1D8] bg-white shadow-[0_24px_56px_-14px_rgba(23,23,23,0.22)]"
        >
          <div className="flex items-center justify-between border-b border-[#E8E3DC] bg-[#F8F6F2] px-4 py-3">
            <div>
              <p className="text-xs font-semibold text-[#171717]">Operations Inbox</p>
              <p className="font-mono text-[10px] text-[#77736F]">
                {totalUnread} unread {totalUnread === 1 ? 'alert' : 'alerts'}
              </p>
            </div>
            {!migrationPending && totalUnread > 0 && (
              <button
                type="button"
                disabled={busy}
                onClick={() => void markRead({ markAll: true })}
                className="inline-flex items-center gap-1 rounded-full border border-[#E8E3DC] bg-white px-2.5 py-1 text-[10.5px] font-medium text-[#242323] hover:border-[#A83D42] hover:text-[#A83D42] disabled:opacity-50"
              >
                <CheckCheck className="h-3 w-3" aria-hidden="true" />
                <span>Mark all read</span>
              </button>
            )}
          </div>

          <div className="max-h-[340px] overflow-y-auto divide-y divide-[#E8E3DC]">
            {migrationPending ? (
              <div className="p-4 text-xs text-[#77736F]">
                Live sidebar counts reflect active pending queues. Apply migration{' '}
                <code className="font-mono text-[#171717]">0016_audit_upgrade.sql</code> for
                persistent per-event read tracking.
              </div>
            ) : items.length === 0 ? (
              <div className="p-6 text-center text-xs text-[#77736F]">
                All caught up — no admin notifications yet.
              </div>
            ) : (
              items.map((item) => (
                <div
                  key={item.id}
                  className={`flex items-start justify-between gap-2 px-4 py-3 text-xs ${
                    item.isRead ? 'bg-white opacity-75' : 'bg-[#A83D42]/[0.03]'
                  }`}
                >
                  <Link
                    href={item.href}
                    onClick={() => {
                      if (!item.isRead) void markRead({ id: item.id });
                      setOpen(false);
                    }}
                    className="min-w-0 flex-1"
                  >
                    <p className="flex items-center gap-1.5 font-medium text-[#171717] hover:text-[#A83D42]">
                      {!item.isRead && (
                        <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#A83D42]" />
                      )}
                      <span className="truncate">{item.title}</span>
                    </p>
                    {item.body && (
                      <p className="mt-0.5 line-clamp-2 text-[11px] text-[#77736F]">{item.body}</p>
                    )}
                    <p className="mt-1 font-mono text-[9.5px] text-[#77736F]">
                      {new Date(item.createdAt).toLocaleString('en-BD', {
                        dateStyle: 'short',
                        timeStyle: 'short',
                      })}
                    </p>
                  </Link>
                  <ExternalLink className="mt-1 h-3 w-3 shrink-0 text-[#77736F]" />
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
