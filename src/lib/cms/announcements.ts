import { z } from 'zod';

export const ANNOUNCEMENT_TYPES = ['info', 'warning', 'promo', 'urgent'] as const;
export type AnnouncementType = (typeof ANNOUNCEMENT_TYPES)[number];

export interface SiteAnnouncement {
  id: string;
  title: string;
  content: string;
  type: AnnouncementType;
  isPublished: boolean;
  startsAt: string | null;
  endsAt: string | null;
  updatedAt: string;
}

export const announcementSchema = z
  .object({
    id: z.string().trim().min(3).max(80),
    title: z.string().trim().min(3, 'Title must be at least 3 characters.').max(120),
    content: z.string().trim().min(5, 'Content must be at least 5 characters.').max(600),
    type: z.enum(ANNOUNCEMENT_TYPES),
    isPublished: z.boolean(),
    startsAt: z.string().trim().nullable().optional(),
    endsAt: z.string().trim().nullable().optional(),
    updatedAt: z.string().trim().optional(),
  })
  .refine(
    (a) => {
      if (!a.startsAt || !a.endsAt) return true;
      const start = Date.parse(a.startsAt);
      const end = Date.parse(a.endsAt);
      return Number.isFinite(start) && Number.isFinite(end) && end >= start;
    },
    { message: 'Expiry date must be on or after the start date.', path: ['endsAt'] }
  );

export const announcementsListSchema = z.array(announcementSchema).max(20);

export function normalizeAnnouncementsSetting(raw: unknown): SiteAnnouncement[] {
  if (!raw || typeof raw !== 'object') return [];
  const items = Array.isArray((raw as { items?: unknown }).items)
    ? (raw as { items: unknown[] }).items
    : Array.isArray(raw)
      ? raw
      : [];

  const out: SiteAnnouncement[] = [];
  for (const entry of items) {
    if (!entry || typeof entry !== 'object') continue;
    const obj = entry as Record<string, unknown>;
    const rawType = String(obj.type ?? 'info');
    const type: AnnouncementType = (ANNOUNCEMENT_TYPES as readonly string[]).includes(rawType)
      ? (rawType as AnnouncementType)
      : 'info';
    const title = String(obj.title ?? '').trim();
    const content = String(obj.content ?? '').trim();
    if (!title || !content) continue;
    out.push({
      id: String(obj.id ?? '').trim() || `ann-${out.length + 1}`,
      title,
      content,
      type,
      isPublished: Boolean(obj.isPublished ?? obj.is_published ?? false),
      startsAt: typeof (obj.startsAt ?? obj.starts_at) === 'string' && String(obj.startsAt ?? obj.starts_at).trim()
        ? String(obj.startsAt ?? obj.starts_at).trim()
        : null,
      endsAt: typeof (obj.endsAt ?? obj.ends_at) === 'string' && String(obj.endsAt ?? obj.ends_at).trim()
        ? String(obj.endsAt ?? obj.ends_at).trim()
        : null,
      updatedAt: String(obj.updatedAt ?? obj.updated_at ?? ''),
    });
  }
  return out;
}

/**
 * Pure visibility predicate: returns ONLY published announcements whose optional
 * start/expiry window includes `nowMs`. Never shows expired or draft items.
 */
export function filterActiveAnnouncements(
  announcements: SiteAnnouncement[],
  nowMs: number = Date.now()
): SiteAnnouncement[] {
  return announcements.filter((a) => {
    if (!a.isPublished) return false;
    if (a.startsAt) {
      const startMs = Date.parse(a.startsAt);
      if (Number.isFinite(startMs) && nowMs < startMs) return false;
    }
    if (a.endsAt) {
      const endMs = Date.parse(a.endsAt);
      if (Number.isFinite(endMs) && nowMs > endMs) return false;
    }
    return true;
  });
}

export function getAnnouncementToneClasses(type: AnnouncementType): string {
  switch (type) {
    case 'urgent':
      return 'border-red-300 bg-red-50 text-red-950';
    case 'warning':
      return 'border-amber-300 bg-amber-50 text-amber-950';
    case 'promo':
      return 'border-[#849B83]/50 bg-[#849B83]/18 text-[#1f3120]';
    default:
      return 'border-blue-300 bg-blue-50 text-blue-950';
  }
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

/**
 * Formats a stored ISO timestamp for `<input type="datetime-local">` using the browser's
 * local timezone (e.g., BST / UTC+6 in Dhaka), preventing 6-hour drift on repeated edits.
 */
export function isoToLocalDateTimeInput(iso: string | null | undefined): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (!Number.isFinite(date.getTime())) return '';
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}T${pad2(
    date.getHours()
  )}:${pad2(date.getMinutes())}`;
}

/**
 * Converts a `<input type="datetime-local">` value (`YYYY-MM-DDTHH:mm` in browser local time)
 * to a canonical UTC ISO-8601 timestamp string. Returns null when blank or invalid.
 */
export function localDateTimeInputToIso(localValue: string): string | null {
  const trimmed = localValue.trim();
  if (!trimmed) return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(trimmed);
  if (!match) return null;
  const [, y, mo, d, h, mi] = match;
  const dt = new Date(
    Number(y),
    Number(mo) - 1,
    Number(d),
    Number(h),
    Number(mi),
    0,
    0
  );
  if (!Number.isFinite(dt.getTime())) return null;
  return dt.toISOString();
}
