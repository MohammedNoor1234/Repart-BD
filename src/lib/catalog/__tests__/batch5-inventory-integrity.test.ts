import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  getServerAuthContext: vi.fn(),
  getVerifiedStaffContext: vi.fn(),
  createServerSupabaseClient: vi.fn(),
  createAdminSupabaseClient: vi.fn(),
  isSupabaseConfigured: vi.fn(() => true),
  isServiceRoleConfigured: vi.fn(() => true),
  writeAuditLog: vi.fn(async () => {}),
  writeUserNotification: vi.fn(async () => {}),
  revalidatePath: vi.fn(),
  revalidateTag: vi.fn(),
}));

vi.mock('next/cache', () => ({
  revalidatePath: mocks.revalidatePath,
  revalidateTag: mocks.revalidateTag,
}));
vi.mock('@/lib/auth/session', () => ({ getServerAuthContext: mocks.getServerAuthContext }));
vi.mock('@/lib/auth/staff', () => ({ getVerifiedStaffContext: mocks.getVerifiedStaffContext }));
vi.mock('@/lib/supabase/server', () => ({
  createServerSupabaseClient: mocks.createServerSupabaseClient,
}));
vi.mock('@/lib/supabase/admin', () => ({
  createAdminSupabaseClient: mocks.createAdminSupabaseClient,
}));
vi.mock('@/lib/supabase/config', () => ({
  isSupabaseConfigured: mocks.isSupabaseConfigured,
  isServiceRoleConfigured: mocks.isServiceRoleConfigured,
}));
vi.mock('@/lib/server/audit', () => ({ writeAuditLog: mocks.writeAuditLog }));
vi.mock('@/lib/server/notifications', () => ({ writeUserNotification: mocks.writeUserNotification }));

import { adjustInventoryAction, updateLowStockThresholdAction } from '../actions';
import { getStockAvailability, updateLowStockThresholdSchema } from '../validation';
import { cancelOrderAction, placeOrderAction } from '@/lib/orders/actions';
import { normalizeCartItemsForOrder } from '@/lib/orders/validation';

const STAFF_ID = '11111111-1111-4111-8111-111111111111';
const PROD_A = '22222222-2222-4222-8222-222222222222';
const PROD_B = '33333333-3333-4333-8333-333333333333';
const ORDER_1 = '44444444-4444-4444-8444-444444444444';
const IDEM_KEY = '55555555-5555-4555-8555-555555555555';

describe('Inventory management & stock integrity (Batch 5)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.isSupabaseConfigured.mockReturnValue(true);
    mocks.isServiceRoleConfigured.mockReturnValue(true);
  });

  it('maps customer-facing availability accurately to In stock / Low stock / Out of stock', () => {
    expect(getStockAvailability(0, 2)).toEqual({
      status: 'out_of_stock',
      label: 'Out of stock',
      tone: 'danger',
    });
    expect(getStockAvailability(2, 2)).toEqual({
      status: 'low_stock',
      label: 'Low stock',
      tone: 'pending',
    });
    expect(getStockAvailability(5, 2)).toEqual({
      status: 'in_stock',
      label: 'In stock',
      tone: 'positive',
    });
  });

  it('1. authorized staff can adjust stock and history/audit logs capture actor and reason', async () => {
    mocks.getVerifiedStaffContext.mockResolvedValue({
      userId: STAFF_ID,
      isStaff: true,
      isAdmin: true,
    });
    const rpc = vi.fn().mockResolvedValue({ data: 8, error: null });
    const from = vi.fn(() => ({
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      maybeSingle: vi.fn().mockResolvedValue({
        data: { slug: 'samsung-ram', sku: 'RPB-RAM-001' },
      }),
    }));
    mocks.createServerSupabaseClient.mockResolvedValue({ rpc, from });

    const fd = new FormData();
    fd.set('productId', PROD_A);
    fd.set('direction', 'increase');
    fd.set('quantity', '3');
    fd.set('movementType', 'manual_adjustment');
    fd.set('reason', 'Physical recount verified');

    const res = await adjustInventoryAction({ status: 'idle' }, fd);
    expect(res.status).toBe('success');
    expect(rpc).toHaveBeenCalledWith('adjust_inventory_atomic', {
      p_product_id: PROD_A,
      p_quantity_delta: 3,
      p_movement_type: 'manual_adjustment',
      p_reason: 'Physical recount verified',
      p_unit_cost_bdt: null,
    });
    expect(mocks.writeAuditLog).toHaveBeenCalledWith(
      expect.objectContaining({
        actorId: STAFF_ID,
        action: 'inventory_adjusted',
        newValues: expect.objectContaining({
          delta: 3,
          balance_after: 8,
          reason: 'Physical recount verified',
        }),
      })
    );
  });

  it('2. unauthorized users cannot adjust stock or change low-stock threshold', async () => {
    mocks.getVerifiedStaffContext.mockResolvedValue(null);

    const adjFd = new FormData();
    adjFd.set('productId', PROD_A);
    adjFd.set('direction', 'decrease');
    adjFd.set('quantity', '1');
    adjFd.set('movementType', 'manual_adjustment');
    adjFd.set('reason', 'Unauthorized attempt');

    expect((await adjustInventoryAction({ status: 'idle' }, adjFd)).status).toBe('error');

    const thFd = new FormData();
    thFd.set('productId', PROD_A);
    thFd.set('minStockThreshold', '5');
    expect((await updateLowStockThresholdAction({ status: 'idle' }, thFd)).status).toBe('error');
  });

  it('3. rejects negative stock adjustment returned by atomic RPC', async () => {
    mocks.getVerifiedStaffContext.mockResolvedValue({
      userId: STAFF_ID,
      isStaff: true,
      isAdmin: true,
    });
    mocks.createServerSupabaseClient.mockResolvedValue({
      rpc: vi.fn().mockResolvedValue({
        data: null,
        error: { message: 'Insufficient stock or product not found for product' },
      }),
    });

    const fd = new FormData();
    fd.set('productId', PROD_A);
    fd.set('direction', 'decrease');
    fd.set('quantity', '99');
    fd.set('movementType', 'damaged_writeoff');
    fd.set('reason', 'Excessive writeoff test');

    const res = await adjustInventoryAction({ status: 'idle' }, fd);
    expect(res.status).toBe('error');
    expect(res.message).toMatch(/insufficient stock/i);
  });

  it('4 & 5. out-of-stock/failed orders report error cleanly without fake order creation, and duplicate items merge sorted', async () => {
    const merged = normalizeCartItemsForOrder([
      { productId: PROD_B, quantity: 1 },
      { productId: PROD_A, quantity: 2 },
      { productId: PROD_B, quantity: 3 },
    ]);
    expect(merged).toEqual([
      { productId: PROD_A, quantity: 2 },
      { productId: PROD_B, quantity: 4 },
    ]);

    mocks.getServerAuthContext.mockResolvedValue({
      userId: STAFF_ID,
      email: 'cust@test.bd',
      isStaff: false,
    });
    const rpc = vi.fn().mockResolvedValue({
      data: null,
      error: { message: 'Insufficient stock for Samsung 8GB RAM (available: 0, requested: 1)' },
    });
    mocks.createServerSupabaseClient.mockResolvedValue({ rpc });

    const fd = new FormData();
    fd.set('customerName', 'Karim');
    fd.set('customerPhone', '01712345678');
    fd.set('customerEmail', 'karim@example.com');
    fd.set('division', 'Dhaka');
    fd.set('district', 'Dhaka');
    fd.set('area', 'Mirpur');
    fd.set('streetAddress', 'House 14, Road 6');
    fd.set('paymentMethod', 'cash_on_delivery');
    fd.set('policyAccepted', 'on');
    fd.set('itemsJson', JSON.stringify([{ productId: PROD_A, quantity: 1 }]));

    const res = await placeOrderAction({ status: 'idle' }, fd);
    expect(res.status).toBe('error');
    expect(res.message).toMatch(/insufficient stock/i);
    expect(res.orderId).toBeUndefined();
    expect(mocks.writeUserNotification).not.toHaveBeenCalled();
  });

  it('6. duplicate submission token returns original order without re-invoking create_order_atomic', async () => {
    mocks.getServerAuthContext.mockResolvedValue({
      userId: STAFF_ID,
      email: 'cust@test.bd',
      isStaff: false,
    });
    const rpc = vi.fn().mockResolvedValue({ data: ORDER_1, error: null });
    const from = vi.fn(() => ({
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      maybeSingle: vi.fn().mockResolvedValue({
        data: { order_number: 'RPO-261230-ORIG' },
        error: null,
      }),
    }));
    mocks.createServerSupabaseClient.mockResolvedValue({ rpc, from });

    const makeOrderFd = () => {
      const fd = new FormData();
      fd.set('customerName', 'Karim');
      fd.set('customerPhone', '01712345678');
      fd.set('customerEmail', 'karim@example.com');
      fd.set('division', 'Dhaka');
      fd.set('district', 'Dhaka');
      fd.set('area', 'Mirpur');
      fd.set('streetAddress', 'House 14, Road 6');
      fd.set('paymentMethod', 'cash_on_delivery');
      fd.set('policyAccepted', 'on');
      fd.set('submissionToken', IDEM_KEY);
      fd.set('itemsJson', JSON.stringify([{ productId: PROD_A, quantity: 1 }]));
      return fd;
    };

    const first = await placeOrderAction({ status: 'idle' }, makeOrderFd());
    const second = await placeOrderAction({ status: 'idle' }, makeOrderFd());
    expect(first.status).toBe('success');
    expect(first.orderNumber).toBe('RPO-261230-ORIG');
    expect(second.status).toBe('success');
    expect(second.orderId).toBe(first.orderId);
    expect(second.orderNumber).toBe('RPO-261230-ORIG');
    expect(rpc).toHaveBeenCalledTimes(1);
    // Because the DB returned an already-existing order number different from the generated one,
    // no duplicate order_placed audit log or notification should be emitted.
    expect(mocks.writeAuditLog).not.toHaveBeenCalled();
    expect(mocks.writeUserNotification).not.toHaveBeenCalled();
  });

  it('7. cancellation routes through cancel_order_atomic so already-cancelled orders cannot double-restore stock', async () => {
    mocks.getServerAuthContext.mockResolvedValue({
      userId: STAFF_ID,
      isStaff: false,
    });
    mocks.createAdminSupabaseClient.mockReturnValue({
      rpc: vi.fn().mockResolvedValue({ data: null, error: null }),
    });
    const rpc = vi
      .fn()
      .mockResolvedValueOnce({ data: true, error: null })
      .mockResolvedValueOnce({ data: null, error: { message: 'Order RPO-1 is already cancelled' } });
    mocks.createServerSupabaseClient.mockResolvedValue({ rpc });

    const fd = new FormData();
    fd.set('orderId', ORDER_1);
    fd.set('reason', 'Changed my mind');

    expect((await cancelOrderAction({ status: 'idle' }, fd)).status).toBe('success');
    const second = await cancelOrderAction({ status: 'idle' }, fd);
    expect(second.status).toBe('error');
    expect(second.message).toMatch(/already cancelled/i);
  });

  it('8. validates low-stock threshold bounds (no negative thresholds)', () => {
    expect(
      updateLowStockThresholdSchema.safeParse({ productId: PROD_A, minStockThreshold: 0 }).success
    ).toBe(true);
    expect(
      updateLowStockThresholdSchema.safeParse({ productId: PROD_A, minStockThreshold: -1 }).success
    ).toBe(false);
  });
});
