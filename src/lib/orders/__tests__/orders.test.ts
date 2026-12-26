import { describe, expect, it } from 'vitest';
import {
  calculateRemainingRefundableBdt,
  canAdminCancelOrder,
  canCustomerCancelOrder,
  cancelOrderSchema,
  decideRefundSchema,
  normalizeCartItemsForOrder,
  placeOrderSchema,
  requestRefundSchema,
  updatePaymentStatusSchema,
  updateShipmentSchema,
} from '../validation';
import { generateOrderNumber } from '../order-number';
import { calculateOrderTotals, validateRefundAmount } from '@/lib/domain/pricing';
import { canTransitionOrderStatus } from '@/lib/domain/status';

describe('Phase 6 — Cart, Checkout, Orders, Payments & Refunds', () => {
  it('generates unique properly formatted RPO order numbers', () => {
    const a = generateOrderNumber(new Date('2026-12-26T10:00:00Z'));
    const b = generateOrderNumber(new Date('2026-12-26T10:00:00Z'));
    expect(a).toMatch(/^RPO-261226-[A-HJ-NP-Z2-9]{4}$/);
    expect(b).toMatch(/^RPO-261226-[A-HJ-NP-Z2-9]{4}$/);
    expect(a).not.toBe(b);
  });

  it('deduplicates repeated cart items and rejects invalid quantities', () => {
    const normalized = normalizeCartItemsForOrder([
      { productId: '11111111-1111-4111-8111-111111111111', quantity: 2 },
      { productId: '11111111-1111-4111-8111-111111111111', quantity: 1 },
      { productId: '22222222-2222-4222-8222-222222222222', quantity: 3 },
    ]);
    expect(normalized).toEqual([
      { productId: '11111111-1111-4111-8111-111111111111', quantity: 3 },
      { productId: '22222222-2222-4222-8222-222222222222', quantity: 3 },
    ]);

    expect(() =>
      normalizeCartItemsForOrder([{ productId: 'x', quantity: 0 }])
    ).toThrow();
  });

  it('calculates Dhaka vs outside-Dhaka totals and blocks overselling', () => {
    const dhaka = calculateOrderTotals(
      [{ unitPriceBdt: 1500, quantity: 2, availableStock: 5 }],
      'Dhaka'
    );
    expect(dhaka).toEqual({ subtotalBdt: 3000, deliveryFeeBdt: 70, totalBdt: 3070 });

    const outside = calculateOrderTotals(
      [{ unitPriceBdt: 1500, quantity: 2, availableStock: 5 }],
      'Chattogram'
    );
    expect(outside).toEqual({ subtotalBdt: 3000, deliveryFeeBdt: 130, totalBdt: 3130 });

    const free = calculateOrderTotals(
      [{ unitPriceBdt: 2600, quantity: 2, availableStock: 5 }],
      'Sylhet'
    );
    expect(free).toEqual({ subtotalBdt: 5200, deliveryFeeBdt: 0, totalBdt: 5200 });

    expect(() =>
      calculateOrderTotals([{ unitPriceBdt: 1000, quantity: 4, availableStock: 2 }], 'Dhaka')
    ).toThrow(/exceeds available stock/i);
  });

  it('validates COD checkout and requires reference for manual MFS/bank payments', () => {
    const base = {
      customerName: 'Rahim Uddin',
      customerPhone: '01712345678',
      customerEmail: 'rahim@example.com',
      division: 'Dhaka',
      district: 'Dhaka',
      area: 'Mirpur 10',
      streetAddress: 'House 12, Road 4, Block C',
      paymentMethod: 'cash_on_delivery' as const,
      policyAccepted: true as const,
      items: [{ productId: '11111111-1111-4111-8111-111111111111', quantity: 1 }],
    };

    expect(placeOrderSchema.safeParse(base).success).toBe(true);
    expect(placeOrderSchema.safeParse({ ...base, policyAccepted: false }).success).toBe(false);
    expect(
      placeOrderSchema.safeParse({ ...base, paymentMethod: 'manual_bkash', manualReference: '' }).success
    ).toBe(false);
    expect(
      placeOrderSchema.safeParse({
        ...base,
        paymentMethod: 'manual_bkash',
        manualReference: 'BKX91A2B3C',
      }).success
    ).toBe(true);
  });

  it('enforces cancellation permissions and valid order transitions', () => {
    expect(canCustomerCancelOrder('pending_confirmation')).toBe(true);
    expect(canCustomerCancelOrder('confirmed')).toBe(false);
    expect(canCustomerCancelOrder('shipped')).toBe(false);

    expect(canAdminCancelOrder('pending_confirmation')).toBe(true);
    expect(canAdminCancelOrder('confirmed')).toBe(true);
    expect(canAdminCancelOrder('processing')).toBe(true);
    expect(canAdminCancelOrder('delivered')).toBe(false);
    expect(canAdminCancelOrder('cancelled')).toBe(false);

    expect(canTransitionOrderStatus('pending_confirmation', 'confirmed')).toBe(true);
    expect(canTransitionOrderStatus('cancelled', 'confirmed')).toBe(false);
    expect(
      cancelOrderSchema.safeParse({
        orderId: '11111111-1111-4111-8111-111111111111',
        reason: 'no',
      }).success
    ).toBe(false);
  });

  it('validates payment status updates and prevents refunding unpaid balances', () => {
    expect(
      updatePaymentStatusSchema.safeParse({
        paymentId: '11111111-1111-4111-8111-111111111111',
        orderId: '22222222-2222-4222-8222-222222222222',
        status: 'paid',
        notes: 'Cash collected by courier',
      }).success
    ).toBe(true);

    expect(validateRefundAmount(500, 0).valid).toBe(false);
    expect(validateRefundAmount(1500, 1000).valid).toBe(false);
    expect(validateRefundAmount(1000, 1000).valid).toBe(true);

    expect(
      requestRefundSchema.safeParse({
        orderId: '11111111-1111-4111-8111-111111111111',
        reasonCategory: 'Dead on Arrival (DOA)',
        customerNotes: 'RAM module did not POST on tested board.',
        requestedAmountBdt: 1850,
      }).success
    ).toBe(true);

    expect(
      decideRefundSchema.safeParse({
        refundId: '11111111-1111-4111-8111-111111111111',
        status: 'approved',
        approvedAmountBdt: 1850,
        shippingResponsibility: 'business',
        adminNotes: 'Verified DOA video.',
      }).success
    ).toBe(true);
  });

  it('subtracts active and completed refunds when computing remaining refundable balance', () => {
    const res = calculateRemainingRefundableBdt(
      [
        { amountBdt: 3000, status: 'paid' },
        { amountBdt: 500, status: 'pending' }, // Unpaid payment must not count
      ],
      [
        { status: 'requested', requestedAmountBdt: 600, approvedAmountBdt: null },
        { status: 'approved', requestedAmountBdt: 1000, approvedAmountBdt: 900 },
        { status: 'rejected', requestedAmountBdt: 800, approvedAmountBdt: null }, // Ignored
        { status: 'closed', requestedAmountBdt: 400, approvedAmountBdt: null }, // Ignored
      ]
    );
    expect(res).toEqual({
      paidTotalBdt: 3000,
      committedRefundsBdt: 1500,
      remainingBdt: 1500,
    });
    expect(validateRefundAmount(1600, res.remainingBdt).valid).toBe(false);
    expect(validateRefundAmount(1500, res.remainingBdt).valid).toBe(true);

    // Exhausted balance clamps safely to 0
    const exhausted = calculateRemainingRefundableBdt(
      [{ amountBdt: 1000, status: 'paid' }],
      [{ status: 'refunded', requestedAmountBdt: 1000, approvedAmountBdt: 1000 }]
    );
    expect(exhausted.remainingBdt).toBe(0);
    expect(validateRefundAmount(100, exhausted.remainingBdt).valid).toBe(false);
  });

  it('requires valid UUIDs for both payment/shipment ID and parent orderId', () => {
    expect(
      updatePaymentStatusSchema.safeParse({
        paymentId: '11111111-1111-4111-8111-111111111111',
        orderId: 'not-a-uuid',
        status: 'paid',
      }).success
    ).toBe(false);

    expect(
      updateShipmentSchema.safeParse({
        shipmentId: '11111111-1111-4111-8111-111111111111',
        orderId: 'not-a-uuid',
        status: 'dispatched',
      }).success
    ).toBe(false);
  });
});
