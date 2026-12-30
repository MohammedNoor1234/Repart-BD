import crypto from 'node:crypto';
import { writeAuditLog } from '@/lib/server/audit';
import { writeUserNotification } from '@/lib/server/notifications';
import { createAdminSupabaseClient } from '@/lib/supabase/admin';
import { isServiceRoleConfigured, isSupabaseConfigured } from '@/lib/supabase/config';
import { bkashPaymentAdapter } from './providers/bkash';
import { cardPaymentAdapter } from './providers/card';
import { nagadPaymentAdapter } from './providers/nagad';
import type {
  OnlinePaymentProviderId,
  PaymentGatewayStatus,
  PaymentProviderAdapter,
  VerifyPaymentResult,
} from './types';

const ADAPTERS: Record<OnlinePaymentProviderId, PaymentProviderAdapter> = {
  bkash: bkashPaymentAdapter,
  nagad: nagadPaymentAdapter,
  card: cardPaymentAdapter,
};

export function isOnlinePaymentProvider(value: string): value is OnlinePaymentProviderId {
  return value === 'bkash' || value === 'nagad' || value === 'card';
}

export function getPaymentAdapter(provider: OnlinePaymentProviderId): PaymentProviderAdapter {
  return ADAPTERS[provider];
}

/**
 * Safe configuration summary for UI/admin badges. Exposes modes and missing
 * variable NAMES only — never secret values.
 */
export function getPaymentGatewayStatuses(): PaymentGatewayStatus[] {
  return [
    bkashPaymentAdapter.getConfigStatus(),
    nagadPaymentAdapter.getConfigStatus(),
    cardPaymentAdapter.getConfigStatus(),
  ];
}

export function buildPaymentIdempotencyKey(
  orderId: string,
  provider: OnlinePaymentProviderId,
  amountBdt: number
): string {
  const paisa = Math.round(amountBdt * 100);
  return crypto
    .createHash('sha256')
    .update(`repart-pay:${orderId}:${provider}:${paisa}`)
    .digest('hex')
    .slice(0, 32);
}

/**
 * Constant-time HMAC-SHA256 verification for server-to-server payment webhooks.
 * Returns `{ ok: false, reason: 'unconfigured' }` when `PAYMENT_WEBHOOK_SECRET` is unset.
 */
export function verifyPaymentWebhookSignature(
  rawBody: string,
  signatureHeader: string | null | undefined
): { ok: boolean; reason?: 'unconfigured' | 'missing' | 'invalid' } {
  const secret = (process.env.PAYMENT_WEBHOOK_SECRET ?? '').trim();
  if (!secret) return { ok: false, reason: 'unconfigured' };

  const provided = (signatureHeader ?? '').trim().replace(/^sha256=/i, '');
  if (!provided || !/^[0-9a-f]{64}$/i.test(provided)) {
    return { ok: false, reason: 'missing' };
  }

  const expected = crypto.createHmac('sha256', secret).update(rawBody, 'utf8').digest('hex');
  const a = Buffer.from(provided, 'hex');
  const b = Buffer.from(expected, 'hex');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return { ok: false, reason: 'invalid' };
  }
  return { ok: true };
}

function appendGatewayNote(existingNotes: string, tag: string): string {
  const trimmed = existingNotes.trim();
  if (trimmed.includes(tag)) return trimmed;
  return trimmed ? `${trimmed} | ${tag}` : tag;
}

export interface InitiateOrderPaymentOutcome {
  ok: boolean;
  httpStatus: number;
  status: 'redirect_required' | 'already_paid' | 'unconfigured' | 'failed';
  provider: OnlinePaymentProviderId;
  redirectUrl?: string;
  providerPaymentId?: string;
  message: string;
}

/**
 * Initiates an online payment session strictly from DB-authoritative order totals.
 * Never accepts client-supplied amounts and never marks an order paid during initiation.
 */
export async function initiateOnlinePaymentForOrder(params: {
  orderId: string;
  userId: string;
  provider: OnlinePaymentProviderId;
  origin: string;
}): Promise<InitiateOrderPaymentOutcome> {
  if (!isSupabaseConfigured() || !isServiceRoleConfigured()) {
    return {
      ok: false,
      httpStatus: 503,
      status: 'unconfigured',
      provider: params.provider,
      message: 'Payment service requires Supabase server configuration.',
    };
  }

  const adapter = getPaymentAdapter(params.provider);
  const cfg = adapter.getConfigStatus();
  if (!cfg.configured) {
    return {
      ok: false,
      httpStatus: 503,
      status: 'unconfigured',
      provider: params.provider,
      message: `${cfg.label} is not configured yet (missing: ${cfg.missingEnvVars.join(', ')}).`,
    };
  }

  const admin = createAdminSupabaseClient();
  const { data: order } = await admin
    .from('orders')
    .select('id, user_id, order_number, customer_phone, total_bdt, status, payments(id, status, notes, manual_reference)')
    .eq('id', params.orderId)
    .maybeSingle();

  if (!order || order.user_id !== params.userId) {
    return {
      ok: false,
      httpStatus: 404,
      status: 'failed',
      provider: params.provider,
      message: 'Order not found or unauthorized.',
    };
  }

  if (order.status === 'cancelled' || order.status === 'refunded') {
    return {
      ok: false,
      httpStatus: 409,
      status: 'failed',
      provider: params.provider,
      message: `Cannot initiate payment for an order in status "${order.status}".`,
    };
  }

  const payments = (Array.isArray(order.payments) ? order.payments : []) as {
    id: string;
    status: string;
    notes: string;
    manual_reference: string | null;
  }[];
  const payment = payments[0] ?? null;

  if (!payment) {
    return {
      ok: false,
      httpStatus: 409,
      status: 'failed',
      provider: params.provider,
      message: 'No payment record found for this order.',
    };
  }

  if (payment.status === 'paid') {
    return {
      ok: true,
      httpStatus: 200,
      status: 'already_paid',
      provider: params.provider,
      message: 'This order is already paid and verified.',
    };
  }

  const amountBdt = Number(order.total_bdt);
  const idempotencyKey = buildPaymentIdempotencyKey(order.id, params.provider, amountBdt);
  const callbackUrl = `${params.origin.replace(/\/$/, '')}/api/payments/callback/${params.provider}?orderId=${encodeURIComponent(order.id)}`;

  const init = await adapter.initiatePayment({
    orderId: order.id,
    orderNumber: order.order_number,
    amountBdt,
    currency: 'BDT',
    customerPhone: order.customer_phone,
    callbackUrl,
    idempotencyKey,
  });

  if (!init.ok || !init.redirectUrl || !init.providerPaymentId) {
    return {
      ok: false,
      httpStatus: init.status === 'unconfigured' ? 503 : 502,
      status: init.status === 'unconfigured' ? 'unconfigured' : 'failed',
      provider: params.provider,
      message: init.message,
    };
  }

  // Persist initiation reference using existing 0001 columns (compatible before migration 0009).
  await admin
    .from('payments')
    .update({
      status: 'processing',
      manual_reference: init.providerPaymentId,
      notes: appendGatewayNote(
        payment.notes ?? '',
        `${params.provider.toUpperCase()}[${cfg.mode}] init:${init.providerPaymentId} idem:${idempotencyKey.slice(0, 12)}`
      ),
    })
    .eq('id', payment.id)
    .eq('order_id', order.id)
    .neq('status', 'paid');

  await writeAuditLog({
    actorId: params.userId,
    action: 'online_payment_initiated',
    entityType: 'order',
    entityId: order.id,
    newValues: {
      provider: params.provider,
      mode: cfg.mode,
      amount_bdt: amountBdt,
      has_provider_payment_id: true,
    },
  });

  return {
    ok: true,
    httpStatus: 200,
    status: 'redirect_required',
    provider: params.provider,
    redirectUrl: init.redirectUrl,
    providerPaymentId: init.providerPaymentId,
    message: init.message,
  };
}

export interface SyncPaymentOutcome {
  ok: boolean;
  outcome: 'verified' | 'already_paid' | 'pending' | 'failed' | 'unconfigured' | 'not_found';
  orderId?: string;
  message: string;
  verifyResult?: VerifyPaymentResult;
}

/**
 * Verifies a payment strictly server-side with the merchant gateway API.
 * NEVER trusts unverified callback query params (`?status=success`) to mark an order paid.
 * Idempotent: duplicate callbacks or webhooks never double-confirm or double-notify.
 */
export async function verifyAndSyncOnlinePayment(params: {
  provider: OnlinePaymentProviderId;
  orderId: string;
  providerPaymentId: string;
  source: 'callback' | 'webhook';
  webhookEventId?: string | null;
}): Promise<SyncPaymentOutcome> {
  if (!isSupabaseConfigured() || !isServiceRoleConfigured()) {
    return { ok: false, outcome: 'unconfigured', message: 'Supabase server config unavailable.' };
  }

  const admin = createAdminSupabaseClient();
  const { data: order } = await admin
    .from('orders')
    .select('id, user_id, order_number, total_bdt, status, payments(id, status, notes, manual_reference)')
    .eq('id', params.orderId)
    .maybeSingle();

  if (!order) {
    return { ok: false, outcome: 'not_found', message: 'Order not found.' };
  }

  const payments = (Array.isArray(order.payments) ? order.payments : []) as {
    id: string;
    status: string;
    notes: string;
    manual_reference: string | null;
  }[];
  const payment = payments[0] ?? null;
  if (!payment) {
    return { ok: false, outcome: 'not_found', orderId: order.id, message: 'Payment row not found.' };
  }

  // Idempotency guard: if already paid, never mutate state or re-send notifications.
  if (payment.status === 'paid') {
    return {
      ok: true,
      outcome: 'already_paid',
      orderId: order.id,
      message: 'Payment was already verified and recorded.',
    };
  }

  const adapter = getPaymentAdapter(params.provider);
  const verified = await adapter.verifyPayment({
    providerPaymentId: params.providerPaymentId,
    orderNumber: order.order_number,
    expectedAmountBdt: Number(order.total_bdt),
  });

  if (verified.status === 'unconfigured') {
    return {
      ok: false,
      outcome: 'unconfigured',
      orderId: order.id,
      message: verified.message,
      verifyResult: verified,
    };
  }

  if (verified.status === 'pending') {
    return {
      ok: false,
      outcome: 'pending',
      orderId: order.id,
      message: verified.message,
      verifyResult: verified,
    };
  }

  if (!verified.ok || verified.status !== 'paid') {
    await admin
      .from('payments')
      .update({
        status: 'failed',
        notes: appendGatewayNote(
          payment.notes ?? '',
          `${params.provider.toUpperCase()} verify failed (${params.source}): ${verified.rawStatus ?? 'unknown'}`
        ),
      })
      .eq('id', payment.id)
      .eq('order_id', order.id)
      .neq('status', 'paid');

    await writeAuditLog({
      actorId: order.user_id,
      action: 'online_payment_verification_failed',
      entityType: 'order',
      entityId: order.id,
      newValues: {
        provider: params.provider,
        source: params.source,
        raw_status: verified.rawStatus ?? 'unknown',
      },
    });

    return {
      ok: false,
      outcome: 'failed',
      orderId: order.id,
      message: verified.message,
      verifyResult: verified,
    };
  }

  // Atomic-safe conditional update (only succeeds if not already 'paid')
  const paidAt = new Date().toISOString();
  const { data: updatedPayment } = await admin
    .from('payments')
    .update({
      status: 'paid',
      paid_at: paidAt,
      manual_reference: verified.transactionId ?? params.providerPaymentId,
      notes: appendGatewayNote(
        payment.notes ?? '',
        `${params.provider.toUpperCase()} verified (${params.source}) trx:${verified.transactionId ?? 'n/a'}`
      ),
    })
    .eq('id', payment.id)
    .eq('order_id', order.id)
    .neq('status', 'paid')
    .select('id')
    .maybeSingle();

  if (!updatedPayment) {
    return {
      ok: true,
      outcome: 'already_paid',
      orderId: order.id,
      message: 'Payment was already verified concurrently.',
    };
  }

  // Synchronize order status from pending_confirmation -> confirmed after verified payment.
  if (order.status === 'pending_confirmation') {
    await admin
      .from('orders')
      .update({ status: 'confirmed' })
      .eq('id', order.id)
      .eq('status', 'pending_confirmation');

    await admin.from('order_status_history').insert({
      order_id: order.id,
      from_status: 'pending_confirmation',
      to_status: 'confirmed',
      note: `Auto-confirmed after server-verified ${params.provider.toUpperCase()} payment.`,
      changed_by: order.user_id,
    });
  }

  await Promise.all([
    writeAuditLog({
      actorId: order.user_id,
      action: 'online_payment_verified',
      entityType: 'order',
      entityId: order.id,
      oldValues: { payment_status: payment.status, order_status: order.status },
      newValues: {
        provider: params.provider,
        source: params.source,
        payment_status: 'paid',
        amount_bdt: verified.amountBdt,
        has_trx_id: Boolean(verified.transactionId),
        has_webhook_event: Boolean(params.webhookEventId),
      },
    }),
    writeUserNotification({
      userId: order.user_id,
      title: `Payment verified (${order.order_number})`,
      body: `Your ${params.provider.toUpperCase()} payment of BDT ${Number(verified.amountBdt ?? order.total_bdt)} has been verified and your order is confirmed.`,
      eventType: 'payment_verified',
      entityType: 'order',
      entityId: order.id,
    }),
  ]);

  return {
    ok: true,
    outcome: 'verified',
    orderId: order.id,
    message: verified.message,
    verifyResult: verified,
  };
}
