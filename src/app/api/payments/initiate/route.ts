import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getServerAuthContext } from '@/lib/auth/session';
import { initiateOnlinePaymentForOrder } from '@/lib/payments/service';
import {
  RATE_LIMIT_RULES,
  enforceRateLimit,
  formatRateLimitError,
} from '@/lib/server/rate-limit';

export const dynamic = 'force-dynamic';

const requestSchema = z.object({
  orderId: z.string().uuid(),
  provider: z.enum(['bkash', 'nagad']),
});

export async function POST(request: Request) {
  const auth = await getServerAuthContext();
  if (!auth.userId) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
  }

  const limit = await enforceRateLimit(RATE_LIMIT_RULES.paymentInitiate, auth.userId);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: formatRateLimitError(limit.retryAfterSeconds) },
      { status: 429 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }

  const parsed = requestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid orderId or provider.' }, { status: 400 });
  }

  const reqUrl = new URL(request.url);
  const origin = (process.env.NEXT_PUBLIC_SITE_URL || reqUrl.origin).replace(/\/$/, '');

  const result = await initiateOnlinePaymentForOrder({
    orderId: parsed.data.orderId,
    userId: auth.userId,
    provider: parsed.data.provider,
    origin,
  });

  return NextResponse.json(
    {
      ok: result.ok,
      status: result.status,
      provider: result.provider,
      redirectUrl: result.redirectUrl,
      message: result.message,
    },
    {
      status: result.httpStatus,
      headers: { 'Cache-Control': 'no-store' },
    }
  );
}
