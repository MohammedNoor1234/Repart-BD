import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  isSupabaseConfigured: vi.fn(),
  isServiceRoleConfigured: vi.fn(),
  getServerAuthContext: vi.fn(),
  createAdminSupabaseClient: vi.fn(),
  insert: vi.fn(),
  from: vi.fn(),
}));

vi.mock('@/lib/supabase/config', () => ({
  isSupabaseConfigured: mocks.isSupabaseConfigured,
  isServiceRoleConfigured: mocks.isServiceRoleConfigured,
}));

vi.mock('@/lib/auth/session', () => ({
  getServerAuthContext: mocks.getServerAuthContext,
  getAdminServerAuthContext: mocks.getServerAuthContext,
}));

vi.mock('@/lib/supabase/admin', () => ({
  createAdminSupabaseClient: mocks.createAdminSupabaseClient,
}));

import { getVerifiedStaffContext } from '@/lib/auth/staff';
import { writeAuditLog } from '@/lib/server/audit';
import { writeUserNotification } from '@/lib/server/notifications';

describe('getVerifiedStaffContext', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.isSupabaseConfigured.mockReturnValue(true);
  });

  it('returns null when Supabase is not configured without resolving session', async () => {
    mocks.isSupabaseConfigured.mockReturnValue(false);
    await expect(getVerifiedStaffContext()).resolves.toBeNull();
    expect(mocks.getServerAuthContext).not.toHaveBeenCalled();
  });

  it('returns null for unauthenticated or non-staff users', async () => {
    mocks.getServerAuthContext.mockResolvedValueOnce({
      configured: true,
      userId: null,
      email: null,
      profile: null,
      roles: [],
      isStaff: false,
      isAdmin: false,
    });
    await expect(getVerifiedStaffContext()).resolves.toBeNull();

    mocks.getServerAuthContext.mockResolvedValueOnce({
      configured: true,
      userId: 'user-1',
      email: 'cust@example.com',
      profile: null,
      roles: ['customer'],
      isStaff: false,
      isAdmin: false,
    });
    await expect(getVerifiedStaffContext()).resolves.toBeNull();
  });

  it('returns the verified auth context for staff users', async () => {
    const staffCtx = {
      configured: true,
      userId: 'staff-1',
      email: 'admin@example.com',
      profile: null,
      roles: ['admin'],
      isStaff: true,
      isAdmin: true,
    };
    mocks.getServerAuthContext.mockResolvedValueOnce(staffCtx);
    await expect(getVerifiedStaffContext()).resolves.toEqual(staffCtx);
  });
});

describe('writeAuditLog', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.isServiceRoleConfigured.mockReturnValue(true);
    mocks.insert.mockResolvedValue({ error: null });
    mocks.from.mockReturnValue({ insert: mocks.insert });
    mocks.createAdminSupabaseClient.mockReturnValue({ from: mocks.from });
  });

  it('skips silently when service role is not configured', async () => {
    mocks.isServiceRoleConfigured.mockReturnValue(false);
    await writeAuditLog({
      actorId: 'staff-1',
      action: 'product_created',
      entityType: 'product',
      entityId: 'p-1',
    });
    expect(mocks.createAdminSupabaseClient).not.toHaveBeenCalled();
  });

  it('inserts audit record with nullable old/new values defaulted to null', async () => {
    await writeAuditLog({
      actorId: 'staff-1',
      action: 'product_created',
      entityType: 'product',
      entityId: 'p-1',
      newValues: { sku: 'SKU-1' },
    });
    expect(mocks.from).toHaveBeenCalledWith('audit_logs');
    expect(mocks.insert).toHaveBeenCalledWith({
      actor_id: 'staff-1',
      action: 'product_created',
      entity_type: 'product',
      entity_id: 'p-1',
      old_values: null,
      new_values: { sku: 'SKU-1' },
    });
  });

  it('logs and swallows both Supabase error responses and thrown exceptions', async () => {
    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    mocks.insert.mockResolvedValueOnce({ error: { message: 'db error' } });
    await expect(
      writeAuditLog({
        actorId: 'staff-1',
        action: 'a',
        entityType: 'order',
        entityId: 'o-1',
      })
    ).resolves.toBeUndefined();

    mocks.insert.mockRejectedValueOnce(new Error('network down'));
    await expect(
      writeAuditLog({
        actorId: 'staff-1',
        action: 'a',
        entityType: 'order',
        entityId: 'o-1',
      })
    ).resolves.toBeUndefined();

    expect(errSpy).toHaveBeenCalledTimes(2);
    errSpy.mockRestore();
  });
});

describe('writeUserNotification', () => {
  const limitMock = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    mocks.isServiceRoleConfigured.mockReturnValue(true);
    mocks.insert.mockResolvedValue({ error: null });
    limitMock.mockResolvedValue({ data: [], error: null });
    const dedupeChain = {
      eq: () => dedupeChain,
      gte: () => dedupeChain,
      limit: limitMock,
    };
    mocks.from.mockReturnValue({
      insert: mocks.insert,
      select: () => dedupeChain,
    });
    mocks.createAdminSupabaseClient.mockReturnValue({ from: mocks.from });
  });

  it('suppresses duplicate identical notifications inside the dedupe window', async () => {
    limitMock.mockResolvedValueOnce({ data: [{ id: 'existing-1' }], error: null });
    await writeUserNotification({
      userId: 'user-1',
      title: 'Order confirmed',
      body: 'Your order is confirmed.',
      eventType: 'order_status_updated',
      entityType: 'order',
      entityId: 'o-1',
    });
    expect(mocks.insert).not.toHaveBeenCalled();
  });

  it('skips when userId is missing or service role is unconfigured', async () => {
    await writeUserNotification({
      userId: null,
      title: 'T',
      body: 'B',
      eventType: 'e',
      entityType: 'order',
      entityId: 'o-1',
    });
    mocks.isServiceRoleConfigured.mockReturnValue(false);
    await writeUserNotification({
      userId: 'user-1',
      title: 'T',
      body: 'B',
      eventType: 'e',
      entityType: 'order',
      entityId: 'o-1',
    });
    expect(mocks.createAdminSupabaseClient).not.toHaveBeenCalled();
  });

  it('inserts notification with exact database column mapping', async () => {
    await writeUserNotification({
      userId: 'user-1',
      title: 'Order confirmed',
      body: 'Your order is confirmed.',
      eventType: 'order_status_updated',
      entityType: 'order',
      entityId: 'o-1',
    });
    expect(mocks.from).toHaveBeenCalledWith('notifications');
    expect(mocks.insert).toHaveBeenCalledWith({
      user_id: 'user-1',
      title: 'Order confirmed',
      body: 'Your order is confirmed.',
      event_type: 'order_status_updated',
      entity_type: 'order',
      entity_id: 'o-1',
    });
  });

  it('logs and swallows Supabase error responses and thrown exceptions', async () => {
    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    mocks.insert.mockResolvedValueOnce({ error: { message: 'insert failed' } });
    await expect(
      writeUserNotification({
        userId: 'user-1',
        title: 'T',
        body: 'B',
        eventType: 'e',
        entityType: 'buyback_request',
        entityId: 'b-1',
      })
    ).resolves.toBeUndefined();

    mocks.insert.mockRejectedValueOnce(new Error('timeout'));
    await expect(
      writeUserNotification({
        userId: 'user-1',
        title: 'T',
        body: 'B',
        eventType: 'e',
        entityType: 'buyback_request',
        entityId: 'b-1',
      })
    ).resolves.toBeUndefined();

    expect(errSpy).toHaveBeenCalledTimes(2);
    errSpy.mockRestore();
  });
});
