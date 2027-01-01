import { describe, expect, it } from 'vitest';
import { buildUnifiedMemberFeed, isFreshArrival } from '@/lib/home/member-feed-helpers';

describe('Signed-in Member Home feed & arrival helpers', () => {
  it('marks items created within 14 days as fresh arrivals', () => {
    const now = Date.parse('2027-01-01T12:00:00Z');
    expect(isFreshArrival('2026-12-25T12:00:00Z', now)).toBe(true);
    expect(isFreshArrival('2026-12-10T12:00:00Z', now)).toBe(false);
    expect(isFreshArrival('invalid-date', now)).toBe(false);
  });

  it('merges real announcements, fresh parts, and notifications in newest-first order with accurate badges', () => {
    const feed = buildUnifiedMemberFeed({
      announcements: [
        {
          id: 'a1',
          title: 'Dhaka Hub Holiday Hours',
          content: 'Open Saturday to Thursday.',
          type: 'warning',
          isPublished: true,
          startsAt: null,
          endsAt: null,
          updatedAt: '2026-12-30T08:00:00Z',
        },
      ],
      freshParts: [
        {
          id: 'p1',
          slug: 'dell-5420-screen',
          name: 'Dell Latitude 5420 Panel',
          sku: 'RP-1',
          categoryName: 'Displays',
          categorySlug: 'displays',
          brandName: 'Dell',
          priceBdt: 3400,
          stockQty: 2,
          conditionGrade: 'A',
          testStatus: 'tested_working',
          primaryImageUrl: null,
          createdAt: '2027-01-01T09:00:00Z',
        },
      ],
      notifications: [
        {
          id: 'n1',
          title: 'Order confirmed',
          body: 'RPO-101 is being packed.',
          entityType: 'order',
          entityId: 'ord-1',
          isRead: false,
          createdAt: '2026-12-31T10:00:00Z',
        },
      ],
    });

    expect(feed).toHaveLength(3);
    expect(feed[0].id).toBe('part-p1');
    expect(feed[0].badge).toBe('GRADE A');
    expect(feed[1].id).toBe('notif-n1');
    expect(feed[1].badge).toBe('UNREAD');
    expect(feed[1].href).toBe('/orders/ord-1');
    expect(feed[2].id).toBe('ann-a1');
    expect(feed[2].badge).toBe('NOTICE');
  });
});
