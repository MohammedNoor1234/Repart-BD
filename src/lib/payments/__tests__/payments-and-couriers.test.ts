import crypto from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  adminFrom: vi.fn(),
  writeAuditLog: vi.fn(),
  writeUserNotification: vi.fn(),
}));

vi.mock('@/lib/supabase/config', () => ({
  isSupabaseConfigured: () => true,
  isServiceRoleConfigured: () => true,
}));

vi.mock('@/lib/supabase/admin', () => ({
  createAdminSupabaseClient: () => ({ from: mocks.adminFrom }),
}));

vi.mock('@/lib/server/audit', () => ({
  writeAuditLog: mocks.writeAuditLog,
}));

vi.mock('@/lib/server/notifications', () => ({
  writeUserNotification: mocks.writeUserNotification,
}));

import { bkashPaymentAdapter } from '../providers/bkash';
import { nagadPaymentAdapter } from '../providers/nagad';
import {
  buildPaymentIdempotencyKey,
  verifyAndSyncOnlinePayment,
  verifyPaymentWebhookSignature,
} from '../service';
import {
  mapSteadfastStatus,
  steadfastCourierAdapter,
} from '@/lib/couriers/providers/steadfast';
import { mapPathaoStatus, pathaoCourierAdapter } from '@/lib/couriers/providers/pathao';

describe('Phase 12 — Payments & Couriers adapters', () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    vi.clearAllMocks();
    for (const key of [
      'BKASH_APP_KEY',
      'BKASH_APP_SECRET',
      'BKASH_USERNAME',
      'BKASH_PASSWORD',
      'BKASH_MODE',
      'NAGAD_MERCHANT_ID',
      'NAGAD_PRIVATE_KEY',
      'NAGAD_PUBLIC_KEY',
      'PAYMENT_WEBHOOK_SECRET',
      'STEADFAST_API_KEY',
      'STEADFAST_SECRET_KEY',
      'PATHAO_CLIENT_ID',
      'PATHAO_CLIENT_SECRET',
      'PATHAO_USERNAME',
      'PATHAO_PASSWORD',
      'PATHAO_STORE_ID',
    ]) {
      delete process.env[key];
    }
  });

  afterEach(() => {
    process.env = { ...originalEnv };
    vi.unstubAllGlobals();
  });

  it('reports unconfigured gateways and couriers honestly without faking success', async () => {
    expect(bkashPaymentAdapter.getConfigStatus().mode).toBe('unconfigured');
    expect(nagadPaymentAdapter.getConfigStatus().mode).toBe('unconfigured');
    expect(steadfastCourierAdapter.getConfigStatus().mode).toBe('unconfigured');
    expect(pathaoCourierAdapter.getConfigStatus().mode).toBe('unconfigured');

    const bkashInit = await bkashPaymentAdapter.initiatePayment({
      orderId: 'ord-1',
      orderNumber: 'RPO-100',
      amountBdt: 1500,
      currency: 'BDT',
      customerPhone: '01711111111',
      callbackUrl: 'https://example.com/cb',
      idempotencyKey: 'idem',
    });
    expect(bkashInit.ok).toBe(false);
    expect(bkashInit.status).toBe('unconfigured');

    const sfCreate = await steadfastCourierAdapter.createShipment({
      invoice: 'RPO-100',
      recipientName: 'Test',
      recipientPhone: '01711111111',
      recipientAddress: 'Dhaka',
      codAmountBdt: 1500,
    });
    expect(sfCreate.ok).toBe(false);
    expect(sfCreate.status).toBe('unconfigured');
  });

  it('verifies bKash payment strictly on Completed status, exact BDT amount, and matching invoice', async () => {
    process.env.BKASH_APP_KEY = 'k';
    process.env.BKASH_APP_SECRET = 's';
    process.env.BKASH_USERNAME = 'u';
    process.env.BKASH_PASSWORD = 'p';

    const makeFetch = (execBody: Record<string, string>) =>
      vi
        .fn()
        .mockResolvedValueOnce({ ok: true, json: async () => ({ id_token: 'tok-1' }) })
        .mockResolvedValueOnce({ ok: true, json: async () => execBody });

    vi.stubGlobal(
      'fetch',
      makeFetch({
        transactionStatus: 'Completed',
        trxID: 'TRX999',
        amount: '1500.00',
        currency: 'BDT',
        merchantInvoiceNumber: 'RPO-100',
      })
    );
    const okRes = await bkashPaymentAdapter.verifyPayment({
      providerPaymentId: 'PAY1',
      orderNumber: 'RPO-100',
      expectedAmountBdt: 1500,
    });
    expect(okRes).toMatchObject({ ok: true, status: 'paid', transactionId: 'TRX999' });

    // Amount mismatch MUST fail verification
    vi.stubGlobal(
      'fetch',
      makeFetch({
        transactionStatus: 'Completed',
        trxID: 'TRX999',
        amount: '100.00',
        currency: 'BDT',
        merchantInvoiceNumber: 'RPO-100',
      })
    );
    const mismatchRes = await bkashPaymentAdapter.verifyPayment({
      providerPaymentId: 'PAY1',
      orderNumber: 'RPO-100',
      expectedAmountBdt: 1500,
    });
    expect(mismatchRes.ok).toBe(false);
    expect(mismatchRes.status).toBe('failed');
  });

  it('enforces HMAC-SHA256 webhook signatures and deterministic idempotency keys', () => {
    const k1 = buildPaymentIdempotencyKey('ord-1', 'bkash', 1500);
    const k2 = buildPaymentIdempotencyKey('ord-1', 'bkash', 1500);
    const k3 = buildPaymentIdempotencyKey('ord-1', 'bkash', 1500.5);
    expect(k1).toBe(k2);
    expect(k1).not.toBe(k3);

    const payload = JSON.stringify({ orderId: 'ord-1', providerPaymentId: 'PAY1' });
    expect(verifyPaymentWebhookSignature(payload, null)).toEqual({
      ok: false,
      reason: 'unconfigured',
    });

    process.env.PAYMENT_WEBHOOK_SECRET = 'super-secret-webhook-key';
    const validSig = crypto
      .createHmac('sha256', process.env.PAYMENT_WEBHOOK_SECRET)
      .update(payload, 'utf8')
      .digest('hex');

    expect(verifyPaymentWebhookSignature(payload, validSig)).toEqual({ ok: true });
    expect(verifyPaymentWebhookSignature(payload, `sha256=${validSig}`)).toEqual({ ok: true });
    expect(verifyPaymentWebhookSignature(payload, '0'.repeat(64))).toEqual({
      ok: false,
      reason: 'invalid',
    });
  });

  it('does not double-update or double-notify when payment is already paid', async () => {
    const updateMock = vi.fn();
    mocks.adminFrom.mockReturnValue({
      select: () => ({
        eq: () => ({
          maybeSingle: vi.fn().mockResolvedValue({
            data: {
              id: 'ord-1',
              user_id: 'user-1',
              order_number: 'RPO-100',
              total_bdt: 1500,
              status: 'confirmed',
              payments: [{ id: 'pay-1', status: 'paid', notes: '', manual_reference: 'TRX1' }],
            },
          }),
        }),
      }),
      update: updateMock,
    });

    const outcome = await verifyAndSyncOnlinePayment({
      provider: 'bkash',
      orderId: 'ord-1',
      providerPaymentId: 'PAY1',
      source: 'webhook',
    });
    expect(outcome.ok).toBe(true);
    expect(outcome.outcome).toBe('already_paid');
    expect(updateMock).not.toHaveBeenCalled();
    expect(mocks.writeUserNotification).not.toHaveBeenCalled();
  });

  it('maps Steadfast and Pathao statuses to RePart shipment states cleanly', () => {
    expect(mapSteadfastStatus('delivered')).toBe('delivered');
    expect(mapSteadfastStatus('cancelled_approval_pending')).toBe('returned');
    expect(mapSteadfastStatus('in_review')).toBe('dispatched');
    expect(mapPathaoStatus('Delivered')).toBe('delivered');
    expect(mapPathaoStatus('Pickup_Requested')).toBe('dispatched');
    expect(mapPathaoStatus('Return')).toBe('returned');
    expect(mapPathaoStatus('Delivery_Failed')).toBe('failed');
  });
});
