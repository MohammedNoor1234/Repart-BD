export interface NotificationItem {
  id: string;
  title: string;
  body: string;
  eventType?: string | null;
  entityType?: string | null;
  entityId?: string | null;
  isRead: boolean;
  createdAt: string;
}

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function countUnreadNotifications(items: readonly { isRead: boolean }[]): number {
  let count = 0;
  for (const item of items) {
    if (!item.isRead) count += 1;
  }
  return count;
}

export function formatNotificationEntityLink(
  entityType?: string | null,
  entityId?: string | null
): { href: string; label: string } | null {
  if (!entityType) return null;

  switch (entityType) {
    case 'order':
      if (entityId && UUID_PATTERN.test(entityId)) {
        return { href: `/orders/${entityId}`, label: 'View order' };
      }
      return null;
    case 'repair_job':
      if (entityId && UUID_PATTERN.test(entityId)) {
        return { href: `/repairs/${entityId}`, label: 'View repair' };
      }
      return { href: '/dashboard?tab=repairs', label: 'View repairs' };
    case 'seller_application':
      return { href: '/seller', label: 'Open seller portal' };
    case 'buyback_request':
      return { href: '/track-request', label: 'Track buyback' };
    case 'partner_application':
      return { href: '/partners', label: 'View partnership' };
    case 'account':
      return { href: '/dashboard?tab=preferences', label: 'View account' };
    default:
      return null;
  }
}
