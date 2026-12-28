import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  isSupabaseConfigured: vi.fn(),
  getServerAuthContext: vi.fn(),
  createServerSupabaseClient: vi.fn(),
  revalidatePath: vi.fn(),
  select: vi.fn(),
  eqCalls: [] as [string, unknown][],
  updatePayload: null as Record<string, unknown> | null,
}));

vi.mock('next/cache', () => ({
  revalidatePath: mocks.revalidatePath,
}));

vi.mock('@/lib/supabase/config', () => ({
  isSupabaseConfigured: mocks.isSupabaseConfigured,
}));

vi.mock('@/lib/auth/session', () => ({
  getServerAuthContext: mocks.getServerAuthContext,
}));

vi.mock('@/lib/supabase/server', () => ({
  createServerSupabaseClient: mocks.createServerSupabaseClient,
}));

import {
  markAllNotificationsReadAction,
  markNotificationReadAction,
} from '@/lib/notifications/actions';
import {
  countUnreadNotifications,
  formatNotificationEntityLink,
} from '@/lib/notifications/helpers';

const VALID_UUID = '11111111-1111-4111-8111-111111111111';

describe('notification helpers', () => {
  it('counts only unread notifications accurately', () => {
    expect(countUnreadNotifications([])).toBe(0);
    expect(
      countUnreadNotifications([
        { isRead: false },
        { isRead: true },
        { isRead: false },
      ])
    ).toBe(2);
  });

  it('builds safe internal entity links and rejects invalid IDs or unknown types', () => {
    expect(formatNotificationEntityLink('order', VALID_UUID)).toEqual({
      href: `/orders/${VALID_UUID}`,
      label: 'View order',
    });
    expect(formatNotificationEntityLink('order', 'not-a-uuid')).toBeNull();
    expect(formatNotificationEntityLink('buyback_request', VALID_UUID)).toEqual({
      href: '/track-request',
      label: 'Track buyback',
    });
    expect(formatNotificationEntityLink('partner_application', VALID_UUID)).toEqual({
      href: '/partners',
      label: 'View partnership',
    });
    expect(formatNotificationEntityLink('unknown_type', VALID_UUID)).toBeNull();
    expect(formatNotificationEntityLink(null, null)).toBeNull();
  });
});

describe('notification server actions', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.eqCalls = [];
    mocks.updatePayload = null;
    mocks.isSupabaseConfigured.mockReturnValue(true);
    mocks.getServerAuthContext.mockResolvedValue({ userId: 'user-123' });
    mocks.select.mockResolvedValue({ data: [{ id: VALID_UUID }], error: null });

    const builder = {
      update(payload: Record<string, unknown>) {
        mocks.updatePayload = payload;
        return builder;
      },
      eq(col: string, val: unknown) {
        mocks.eqCalls.push([col, val]);
        return builder;
      },
      select: mocks.select,
    };

    mocks.createServerSupabaseClient.mockResolvedValue({
      from: (table: string) => {
        expect(table).toBe('notifications');
        return builder;
      },
    });
  });

  it('rejects invalid UUID and unauthenticated single mark-as-read', async () => {
    const badId = await markNotificationReadAction('bad-id');
    expect(badId.status).toBe('error');
    expect(mocks.createServerSupabaseClient).not.toHaveBeenCalled();

    mocks.getServerAuthContext.mockResolvedValueOnce({ userId: null });
    const unauth = await markNotificationReadAction(VALID_UUID);
    expect(unauth.status).toBe('error');
    expect(mocks.createServerSupabaseClient).not.toHaveBeenCalled();
  });

  it('marks only the authenticated user own unread notification as read', async () => {
    const res = await markNotificationReadAction(VALID_UUID);
    expect(res).toEqual({ status: 'success', updatedCount: 1, message: 'Marked as read.' });
    expect(mocks.updatePayload).toEqual({ is_read: true });
    expect(mocks.eqCalls).toEqual([
      ['id', VALID_UUID],
      ['user_id', 'user-123'],
      ['is_read', false],
    ]);
    expect(mocks.revalidatePath).toHaveBeenCalledWith('/dashboard');
  });

  it('returns error state when Supabase update fails', async () => {
    mocks.select.mockResolvedValueOnce({ data: null, error: { message: 'RLS denied' } });
    const res = await markNotificationReadAction(VALID_UUID);
    expect(res).toEqual({ status: 'error', message: 'RLS denied' });
  });

  it('marks all unread notifications owned by current user as read', async () => {
    mocks.select.mockResolvedValueOnce({
      data: [{ id: 'a' }, { id: 'b' }],
      error: null,
    });
    const res = await markAllNotificationsReadAction();
    expect(res).toEqual({
      status: 'success',
      updatedCount: 2,
      message: 'Marked 2 notifications as read.',
    });
    expect(mocks.eqCalls).toEqual([
      ['user_id', 'user-123'],
      ['is_read', false],
    ]);
    expect(mocks.revalidatePath).toHaveBeenCalledWith('/dashboard');
  });
});
