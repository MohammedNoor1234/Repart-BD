import { NextResponse } from 'next/server';
import { isOnlinePaymentProvider, verifyAndSyncOnlinePayment } from '@/lib/payments/service';

export const dynamic = 'force-dynamic';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Browser redirect landing route for bKash/Nagad callbacks.
 * Security rule: NEVER marks an order paid from query string parameters alone.
 * Always executes server-side verification against the merchant gateway API.
 */
export async function GET(
  request: Request,
  context: { params: Promise<{ provider: string }> }
) {
  const { provider } = await context.params;
  const url = new URL(request.url);
  const origin = (process.env.NEXT_PUBLIC_SITE_URL || url.origin).replace(/\/$/, '');
  const orderId = (url.searchParams.get('orderId') ?? '').trim();

  if (!isOnlinePaymentProvider(provider) || !UUID_REGEX.test(orderId)) {
    return NextResponse.redirect(`${origin}/dashboard?payment=invalid`);
  }

  const providerPaymentId = (
    url.searchParams.get('paymentID') ||
    url.searchParams.get('payment_ref_id') ||
    ''
  ).trim();

  if (!providerPaymentId) {
    return NextResponse.redirect(`${origin}/orders/${orderId}?payment=cancelled`);
  }

  const result = await verifyAndSyncOnlinePayment({
    provider,
    orderId,
    providerPaymentId,
    source: 'callback',
  });

  const code =
    result.outcome === 'verified' || result.outcome === 'already_paid'
      ? 'verified'
      : result.outcome === 'pending'
        ? 'pending'
        : result.outcome === 'unconfigured'
          ? 'unconfigured'
          : 'failed';

  return NextResponse.redirect(`${origin}/orders/${orderId}?payment=${code}`);
}
