import type { SiteAnnouncement } from '@/lib/cms/announcements';
import type { ConditionGrade, ProductCategory, TestStatus } from '@/types/domain';

export type MemberFeedKind = 'news' | 'part' | 'activity';

export interface MemberFreshPart {
  id: string;
  slug: string;
  name: string;
  sku: string;
  categoryName: string;
  categorySlug: string;
  brandName: string | null;
  priceBdt: number;
  stockQty: number;
  conditionGrade: ConditionGrade;
  testStatus: TestStatus;
  primaryImageUrl: string | null;
  createdAt: string;
}

export interface MemberNotificationItem {
  id: string;
  title: string;
  body: string;
  entityType: string;
  entityId: string | null;
  isRead: boolean;
  createdAt: string;
}

export interface MemberContinueItem {
  kind: 'order' | 'buyback' | 'repair';
  refCode: string;
  title: string;
  status: string;
  href: string;
  updatedAt: string;
}

export interface MemberGuideLink {
  slug: string;
  title: string;
  subtitle: string;
  updatedAt: string;
}

export interface MemberFeedEntry {
  id: string;
  kind: MemberFeedKind;
  badge: string;
  badgeTone: 'sage' | 'red' | 'neutral' | 'amber';
  title: string;
  body: string;
  href: string;
  timestamp: string;
  unread?: boolean;
  meta?: string;
  part?: MemberFreshPart;
}

export interface MemberHomeData {
  firstName: string;
  dateLabel: string;
  pulse: {
    unreadNotifications: number;
    activeOrders: number;
    openBuybacks: number;
    activeRepairs: number;
  };
  announcements: SiteAnnouncement[];
  freshParts: MemberFreshPart[];
  notifications: MemberNotificationItem[];
  continueItems: MemberContinueItem[];
  categories: ProductCategory[];
  guides: MemberGuideLink[];
  feed: MemberFeedEntry[];
}

export function isFreshArrival(createdAtIso: string, nowMs: number = Date.now()): boolean {
  const ts = Date.parse(createdAtIso);
  if (!Number.isFinite(ts)) return false;
  return nowMs - ts <= 14 * 24 * 60 * 60 * 1000;
}

function notificationHref(entityType: string, entityId: string | null): string {
  if (entityType === 'order' && entityId) return `/orders/${entityId}`;
  if (entityType === 'repair_job' && entityId) return `/repairs/${entityId}`;
  if (entityType === 'buyback_request') return '/dashboard?tab=buybacks';
  if (entityType === 'part_request') return '/dashboard?tab=requests';
  return '/dashboard?tab=notifications';
}

function announcementBadge(type: SiteAnnouncement['type']): {
  badge: string;
  tone: MemberFeedEntry['badgeTone'];
} {
  switch (type) {
    case 'urgent':
      return { badge: 'URGENT', tone: 'red' };
    case 'warning':
      return { badge: 'NOTICE', tone: 'amber' };
    case 'promo':
      return { badge: 'NEW DROP', tone: 'sage' };
    default:
      return { badge: 'UPDATE', tone: 'neutral' };
  }
}

export function buildUnifiedMemberFeed(params: {
  announcements: SiteAnnouncement[];
  freshParts: MemberFreshPart[];
  notifications: MemberNotificationItem[];
}): MemberFeedEntry[] {
  const entries: MemberFeedEntry[] = [];

  for (const a of params.announcements) {
    const { badge, tone } = announcementBadge(a.type);
    entries.push({
      id: `ann-${a.id}`,
      kind: 'news',
      badge,
      badgeTone: tone,
      title: a.title,
      body: a.content,
      href: '/parts',
      timestamp: a.updatedAt || a.startsAt || '',
      meta: 'RePart BD News',
    });
  }

  for (const p of params.freshParts) {
    entries.push({
      id: `part-${p.id}`,
      kind: 'part',
      badge: `GRADE ${p.conditionGrade}`,
      badgeTone: p.conditionGrade === 'A' ? 'sage' : p.conditionGrade === 'D' ? 'red' : 'neutral',
      title: p.name,
      body: `${p.categoryName}${p.brandName ? ` · ${p.brandName}` : ''} · SKU ${p.sku}`,
      href: `/parts/${p.slug}`,
      timestamp: p.createdAt,
      meta: p.stockQty > 0 ? `${p.stockQty} in stock` : 'Out of stock',
      part: p,
    });
  }

  for (const n of params.notifications) {
    entries.push({
      id: `notif-${n.id}`,
      kind: 'activity',
      badge: n.isRead ? 'ACTIVITY' : 'UNREAD',
      badgeTone: n.isRead ? 'neutral' : 'sage',
      title: n.title,
      body: n.body,
      href: notificationHref(n.entityType, n.entityId),
      timestamp: n.createdAt,
      unread: !n.isRead,
      meta: 'Account update',
    });
  }

  return entries.sort((a, b) => {
    const ta = Date.parse(a.timestamp) || 0;
    const tb = Date.parse(b.timestamp) || 0;
    return tb - ta;
  });
}
