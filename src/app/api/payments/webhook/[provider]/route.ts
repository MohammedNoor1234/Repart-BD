import { NextResponse } from 'next/server';
import { z } from 'zod';
import {
  isOnlinePaymentProvider,
  verifyAndSyncOnlinePayment,
  verifyPaymentWebhookSignature,
} from '@/lib/payments/service';

export const dynamic = 'force-dynamic';

const webhookSchema = z.object({
  orderId: z.string().uuid(),
  providerPaymentId: z.string().trim().min(4).max(160),
  eventId: z.string().trim().min(1).max(160).optional(),
});

/**
 * Signed server-to-server payment webhook endpoint (HMAC-SHA256).
 * Fails closed: returns 503 if `PAYMENT_WEBHOOK_SECRET` is unset, 401 on bad signature.
 * Re-verifies transaction status directly with the provider API before marking paid.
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

  const result = await verifyAndSyncOnlinePayment({
    provider,
    orderId: parsed.data.orderId,
    providerPaymentId: parsed.data.providerPaymentId,
    source: 'webhook',
    webhookEventId: parsed.data.eventId ?? null,
  });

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
