'use client';

import { useEffect, useState } from 'react';
import { AlertTriangle, Info, Megaphone, Sparkles, X } from 'lucide-react';
import {
  getAnnouncementToneClasses,
  type SiteAnnouncement,
} from '@/lib/cms/announcements';

const DISMISSED_STORAGE_KEY = 'repart_dismissed_announcements_v1';

function readDismissedIds(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(DISMISSED_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x) => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

function writeDismissedId(id: string) {
  try {
    const existing = new Set(readDismissedIds());
    existing.add(id);
    window.localStorage.setItem(DISMISSED_STORAGE_KEY, JSON.stringify([...existing].slice(-50)));
  } catch {
    // Ignore storage quota / privacy mode failures cleanly
  }
}

function AnnouncementIcon({ type }: { type: SiteAnnouncement['type'] }) {
  switch (type) {
    case 'urgent':
    case 'warning':
      return <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />;
    case 'promo':
      return <Sparkles className="h-4 w-4 shrink-0" aria-hidden="true" />;
    default:
      return <Info className="h-4 w-4 shrink-0" aria-hidden="true" />;
  }
}

/**
 * Non-intrusive, dismissible global banner showing active admin-published announcements.
 * Dismissals persist per announcement ID in localStorage so users are not nagged repeatedly.
 */
export function AnnouncementBanner({
  announcements,
}: {
  announcements: SiteAnnouncement[];
}) {
  const [dismissedIds, setDismissedIds] = useState<string[] | null>(null);

  useEffect(() => {
    setDismissedIds(readDismissedIds());
  }, []);

  // Wait for hydration before deciding visibility to avoid SSR/client mismatch
  if (dismissedIds === null || announcements.length === 0) {
    return null;
  }

  const visible = announcements.filter((a) => !dismissedIds.includes(a.id));
  if (visible.length === 0) return null;

  const active = visible[0];

  const handleDismiss = () => {
    writeDismissedId(active.id);
    setDismissedIds((prev) => [...(prev ?? []), active.id]);
  };

  return (
    <div
      role="region"
      aria-label="Site announcement"
      className={`border-b px-4 py-2.5 text-xs ${getAnnouncementToneClasses(active.type)}`}
    >
      <div className="mx-auto flex max-w-7xl items-start justify-between gap-3 sm:items-center sm:px-2 lg:px-4">
        <div className="flex min-w-0 items-start gap-2 sm:items-center">
          <AnnouncementIcon type={active.type} />
          <p className="min-w-0 leading-snug">
            <span className="mr-1.5 inline-flex items-center gap-1 font-semibold">
              <Megaphone className="hidden h-3 w-3 sm:inline" aria-hidden="true" />
              {active.title}:
            </span>
            <span>{active.content}</span>
          </p>
        </div>
        <button
          type="button"
          onClick={handleDismiss}
          aria-label={`Dismiss announcement: ${active.title}`}
          className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-current/20 opacity-80 transition-opacity hover:opacity-100"
        >
          <X className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
