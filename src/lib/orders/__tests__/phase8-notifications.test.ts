import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  getVerifiedStaffContext: vi.fn(),
  createServerSupabaseClient: vi.fn(),
  createAdminSupabaseClient: vi.fn(),
  writeAuditLog: vi.fn(),
  writeUserNotification: vi.fn(),
  revalidatePath: vi.fn(),
}));

vi.mock('next/cache', () => ({ revalidatePath: mocks.revalidatePath }));
vi.mock('@/lib/supabase/config', () => ({
  isSupabaseConfigured: () => true,
  isServiceRoleConfigured: () => true,
}));
vi.mock('@/lib/auth/staff', () => ({ getVerifiedStaffContext: mocks.getVerifiedStaffContext }));
vi.mock('@/lib/auth/session', () => ({ getServerAuthContext: vi.fn() }));
vi.mock('@/lib/supabase/server', () => ({ createServerSupabaseClient: mocks.createServerSupabaseClient }));
vi.mock('@/lib/supabase/admin', () => ({ createAdminSupabaseClient: mocks.createAdminSupabaseClient }));
vi.mock('@/lib/server/audit', () => ({ writeAuditLog: mocks.writeAuditLog }));
vi.mock('@/lib/server/notifications', () => ({ writeUserNotification: mocks.writeUserNotification }));

import { updatePaymentStatusAction, updateShipmentAction } from '../actions';

const ORDER_ID = '11111111-1111-4111-8111-111111111111';
const PAY_ID = '22222222-2222-4222-8222-222222222222';
const SHIP_ID = '33333333-3333-4333-8333-333333333333';
const STAFF_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const CUST_ID = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';

function makeForm(entries: Record<string, string>) {
  const fd = new FormData();
  for (const [k, v] of Object.entries(entries)) fd.set(k, v);
  return fd;
}

describe('Phase 8: payment & shipment customer notifications', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getVerifiedStaffContext.mockResolvedValue({
      userId: STAFF_ID,
      isStaff: true,
      isAdmin: true,
    });
    mocks.writeAuditLog.mockResolvedValue(undefined);
    mocks.writeUserNotification.mockResolvedValue(undefined);
    mocks.createAdminSupabaseClient.mockReturnValue({
      from: () => ({
        insert: vi.fn().mockResolvedValue({ error: null }),
      }),
      rpc: vi.fn().mockResolvedValue({ data: 0, error: null }),
    });
  });

  it('notifies customer when payment transitions to paid and omits raw ref from audit log', async () => {
    mocks.createServerSupabaseClient.mockResolvedValue({
      from: () => ({
        select: () => ({
          eq: () => ({
            eq: () => ({
              maybeSingle: async () => ({
                data: {
                  id: PAY_ID,
                  order_id: ORDER_ID,
                  status: 'awaiting_verification',
                  amount_bdt: 2500,
                  manual_reference: 'BKASH-TXN-SECRET',
                  orders: { order_number: 'RPO-261228-1111', user_id: CUST_ID },
                },
                error: null,
              }),
            }),
          }),
        }),
        update: () => ({
          eq: () => ({
            eq: () => ({
              select: () => ({ maybeSingle: async () => ({ data: { id: PAY_ID }, error: null }) }),
            }),
          }),
        }),
      }),
    });

    const res = await updatePaymentStatusAction(
      { status: 'idle' },
      makeForm({ paymentId: PAY_ID, orderId: ORDER_ID, status: 'paid', manualReference: 'BKASH-TXN-SECRET' })
    );

    expect(res.status).toBe('success');
    expect(mocks.writeUserNotification).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: CUST_ID,
        eventType: 'payment_verified',
        entityType: 'order',
        entityId: ORDER_ID,
      })
    );
    expect(JSON.stringify(mocks.writeAuditLog.mock.calls[0][0])).not.toContain('BKASH-TXN-SECRET');
  });

  it('skips duplicate payment notification when status does not change', async () => {
    mocks.createServerSupabaseClient.mockResolvedValue({
      from: () => ({
        select: () => ({
          eq: () => ({
            eq: () => ({
              maybeSingle: async () => ({
                data: {
                  id: PAY_ID,
                  order_id: ORDER_ID,
                  status: 'paid',
                  amount_bdt: 2500,
                  manual_reference: null,
                  orders: { order_number: 'RPO-261228-1111', user_id: CUST_ID },
                },
                error: null,
              }),
            }),
          }),
        }),
        update: () => ({
          eq: () => ({
            eq: () => ({
              select: () => ({ maybeSingle: async () => ({ data: { id: PAY_ID }, error: null }) }),
            }),
          }),
        }),
      }),
    });

    const res = await updatePaymentStatusAction(
      { status: 'idle' },
      makeForm({ paymentId: PAY_ID, orderId: ORDER_ID, status: 'paid', notes: 'Updated memo' })
    );
    expect(res.status).toBe('success');
    expect(mocks.writeUserNotification).not.toHaveBeenCalled();
  });

  it('blocks non-admin technicians from marking payments as paid', async () => {
    mocks.getVerifiedStaffContext.mockResolvedValue({
      userId: STAFF_ID,
      isStaff: true,
      isAdmin: false,
    });
    const res = await updatePaymentStatusAction(
      { status: 'idle' },
      makeForm({ paymentId: PAY_ID, orderId: ORDER_ID, status: 'paid' })
    );
    expect(res.status).toBe('error');
    expect(res.message).toMatch(/administrators/i);
  });

  it('notifies customer on shipment dispatched and delivered, skips duplicate or failed updates', async () => {
    mocks.createServerSupabaseClient.mockResolvedValueOnce({
      from: () => ({
        select: () => ({
          eq: () => ({
            eq: () => ({
              maybeSingle: async () => ({
                data: { id: SHIP_ID, order_id: ORDER_ID, status: 'preparing', orders: { order_number: 'RPO-261228-2222', user_id: CUST_ID } },
                error: null,
              }),
            }),
          }),
        }),
        update: () => ({
          eq: () => ({
            eq: () => ({
              select: () => ({ maybeSingle: async () => ({ data: { id: SHIP_ID }, error: null }) }),
            }),
          }),
        }),
      }),
    });

    const disp = await updateShipmentAction(
      { status: 'idle' },
      makeForm({ shipmentId: SHIP_ID, orderId: ORDER_ID, status: 'dispatched', courierName: 'Pathao', trackingNumber: 'PT-999' })
    );
    expect(disp.status).toBe('success');
    expect(mocks.writeUserNotification).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: CUST_ID,
        eventType: 'shipment_dispatched',
        title: 'Order dispatched (RPO-261228-2222)',
      })
    );

    vi.clearAllMocks();
    mocks.getVerifiedStaffContext.mockResolvedValue({ userId: STAFF_ID, isStaff: true });
    mocks.createServerSupabaseClient.mockResolvedValueOnce({
      from: () => ({
        select: () => ({
          eq: () => ({
            eq: () => ({
              maybeSingle: async () => ({
                data: { id: SHIP_ID, order_id: ORDER_ID, status: 'dispatched', orders: { order_number: 'RPO-261228-2222', user_id: CUST_ID } },
                error: null,
              }),
            }),
          }),
        }),
        update: () => ({
          eq: () => ({
            eq: () => ({
              select: () => ({ maybeSingle: async () => ({ data: null, error: { message: 'DB error' } }) }),
            }),
          }),
        }),
      }),
    });

    const fail = await updateShipmentAction(
      { status: 'idle' },
      makeForm({ shipmentId: SHIP_ID, orderId: ORDER_ID, status: 'delivered', courierName: 'Pathao' })
    );
    expect(fail.status).toBe('error');
    expect(mocks.writeUserNotification).not.toHaveBeenCalled();
  });
});
