import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import {
  isOnlinePaymentProvider,
  verifyAndSyncOnlinePayment,
  verifyPaymentWebhookSignature,
} from '@/lib/payments/service';
import { isMissingPhase4SchemaError } from '@/lib/preferences/validation';
import { createAdminSupabaseClient } from '@/lib/supabase/admin';
import { isServiceRoleConfigured } from '@/lib/supabase/config';

export const dynamic = 'force-dynamic';

/** Lease window while an in-flight webhook holds a `'failed'` claim before stale reclaim. */
const WEBHOOK_CLAIM_LEASE_MS = 30_000;

const webhookSchema = z.object({
  orderId: z.string().uuid(),
  providerPaymentId: z.string().trim().min(4).max(160),
  eventId: z.string().trim().min(1).max(160).optional(),
});

interface WebhookEventRow {
  id: string;
  payload_hash: string;
  processing_status: 'processed' | 'ignored' | 'failed';
  received_at: string;
}

/**
 * Signed server-to-server payment webhook endpoint (HMAC-SHA256).
 * Fails closed: returns 503 if `PAYMENT_WEBHOOK_SECRET` is unset, 401 on bad signature.
 *
 * Replay-protection lifecycle (compatible with migration 0009 CHECK constraint):
 *   1. Atomically claim `(provider, event_id)` as `'failed'` (never pre-mark `'processed'`).
 *   2. Duplicate `'processed'`/`'ignored'` -> 200 `duplicate_ignored`.
 *   3. Same `event_id` with different `payload_hash` -> 409 `payload_mismatch`.
 *   4. In-flight `'failed'` (< 30s) -> 409 `in_progress`; stale `'failed'` (>= 30s) -> atomic CAS reclaim.
 *   5. Transient `unconfigured`/`pending`/exception -> delete claim so immediate retries succeed.
 *   6. `verified`/`already_paid` -> finalize `'processed'`; `not_found` -> `'ignored'`; `failed` -> keep `'failed'`.
 */
export async function POST(
  request: Request,
  context: { params: Promise<{ provider: string }> }
) {
  const { provider } = await context.params;
  if (!isOnlinePaymentProvider(provider)) {
    return NextResponse.json({ error: 'Unsupported payment provider.' }, { status: 404 });
  }

  const rawBody = await request.text();
  const sigHeader =
    request.headers.get('x-repart-signature') || request.headers.get('x-webhook-signature');
  const sigCheck = verifyPaymentWebhookSignature(rawBody, sigHeader);

  if (!sigCheck.ok) {
    return NextResponse.json(
      {
        error:
          sigCheck.reason === 'unconfigured'
            ? 'PAYMENT_WEBHOOK_SECRET is not configured.'
            : 'Invalid webhook signature.',
      },
      { status: sigCheck.reason === 'unconfigured' ? 503 : 401 }
    );
  }

  let json: unknown;
  try {
    json = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: 'Invalid JSON payload.' }, { status: 400 });
  }

  const parsed = webhookSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Missing required webhook fields.' }, { status: 400 });
  }

  const useLedger =
    Boolean(parsed.data.eventId) &&
    (provider === 'bkash' || provider === 'nagad') &&
    isServiceRoleConfigured();
  const admin = useLedger ? createAdminSupabaseClient() : null;
  let claimedEventId: string | null = null;

  if (admin && parsed.data.eventId) {
    const payloadHash = crypto.createHash('sha256').update(rawBody, 'utf8').digest('hex');
    const nowIso = new Date().toISOString();

    const { data: inserted, error: claimErr } = await admin
      .from('payment_webhook_events')
      .insert({
        provider,
        event_id: parsed.data.eventId,
        order_id: parsed.data.orderId,
        payload_hash: payloadHash,
        processing_status: 'failed',
        received_at: nowIso,
      })
      .select('id')
      .single();

    if (!claimErr && inserted) {
      claimedEventId = String(inserted.id);
    } else if (claimErr?.code === '23505') {
      const { data: existing, error: lookupErr } = await admin
        .from('payment_webhook_events')
        .select('id, payload_hash, processing_status, received_at')
        .eq('provider', provider)
        .eq('event_id', parsed.data.eventId)
        .maybeSingle<WebhookEventRow>();

      if (lookupErr || !existing) {
        return NextResponse.json(
          { ok: false, outcome: 'retry_later', message: 'Webhook ledger temporarily unavailable.' },
          { status: 503 }
        );
      }

      if (existing.payload_hash !== payloadHash) {
        return NextResponse.json(
          {
            ok: false,
            outcome: 'payload_mismatch',
            message: 'Webhook event ID was already received with a different payload.',
          },
          { status: 409 }
        );
      }

      if (
        existing.processing_status === 'processed' ||
        existing.processing_status === 'ignored'
      ) {
        return NextResponse.json(
          { ok: true, outcome: 'duplicate_ignored', message: 'Webhook event already processed.' },
          { status: 200 }
        );
      }

      const staleCutoffIso = new Date(Date.now() - WEBHOOK_CLAIM_LEASE_MS).toISOString();
      const receivedMs = Date.parse(existing.received_at);
      if (Number.isFinite(receivedMs) && receivedMs > Date.now() - WEBHOOK_CLAIM_LEASE_MS) {
        return NextResponse.json(
          {
            ok: false,
            outcome: 'in_progress',
            message: 'Webhook event is already being processed or awaiting retry cooldown.',
          },
          { status: 409 }
        );
      }

      const { data: reclaimed, error: reclaimErr } = await admin
        .from('payment_webhook_events')
        .update({ received_at: nowIso })
        .eq('id', existing.id)
        .eq('processing_status', 'failed')
        .lt('received_at', staleCutoffIso)
        .select('id')
        .maybeSingle();

      if (reclaimErr) {
        return NextResponse.json(
          { ok: false, outcome: 'retry_later', message: 'Webhook ledger temporarily unavailable.' },
          { status: 503 }
        );
      }
      if (!reclaimed) {
        return NextResponse.json(
          {
            ok: false,
            outcome: 'in_progress',
            message: 'Webhook event retry was claimed concurrently.',
          },
          { status: 409 }
        );
      }
      claimedEventId = String(reclaimed.id);
    } else {
      return NextResponse.json(
        { ok: false, outcome: 'ledger_unavailable', message: 'Unable to record webhook event.' },
        { status: 503 }
      );
    }
  }

  let result: Awaited<ReturnType<typeof verifyAndSyncOnlinePayment>>;
  try {
    result = await verifyAndSyncOnlinePayment({
      provider,
      orderId: parsed.data.orderId,
      providerPaymentId: parsed.data.providerPaymentId,
      source: 'webhook',
      webhookEventId: parsed.data.eventId ?? null,
    });
  } catch {
    if (admin && claimedEventId) {
      await admin
        .from('payment_webhook_events')
        .delete()
        .eq('id', claimedEventId)
        .eq('processing_status', 'failed');
    }
    return NextResponse.json(
      { ok: false, outcome: 'transient_error', message: 'Downstream payment verification failed.' },
      { status: 503 }
    );
  }

  if (result.outcome === 'verified' && isServiceRoleConfigured()) {
    try {
      const adminClient = admin ?? createAdminSupabaseClient();
      const { error: earnErr } = await adminClient.rpc('earn_order_loyalty_points', {
        p_order_id: parsed.data.orderId,
      });
      if (earnErr && !isMissingPhase4SchemaError(earnErr, 'earn_order_loyalty_points')) {
        console.error('Webhook loyalty earn RPC failed:', earnErr.message);
      }
    } catch (earnThrow) {
      console.error('Webhook loyalty earn RPC threw:', earnThrow);
    }
  }

  if (admin && claimedEventId) {
    if (result.outcome === 'verified' || result.outcome === 'already_paid') {
      await admin
        .from('payment_webhook_events')
        .update({ processing_status: 'processed' })
        .eq('id', claimedEventId);
    } else if (result.outcome === 'not_found') {
      await admin
        .from('payment_webhook_events')
        .update({ processing_status: 'ignored' })
        .eq('id', claimedEventId);
    } else if (result.outcome === 'unconfigured' || result.outcome === 'pending') {
      await admin
        .from('payment_webhook_events')
        .delete()
        .eq('id', claimedEventId)
        .eq('processing_status', 'failed');
    }
    // `result.outcome === 'failed'` keeps processing_status='failed' (retryable after lease window).
  }

  const status =
    result.outcome === 'verified' || result.outcome === 'already_paid'
      ? 200
      : result.outcome === 'unconfigured'
        ? 503
        : result.outcome === 'not_found'
          ? 404
          : 409;

  return NextResponse.json(
    {
      ok: result.ok,
      outcome: result.outcome,
      message: result.message,
    },
    { status }
  );
}
