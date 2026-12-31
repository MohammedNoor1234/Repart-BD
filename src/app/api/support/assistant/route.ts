import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getServerAuthContext } from '@/lib/auth/session';
import {
  detectSensitiveAutonomousAction,
  loadApprovedSupportKnowledge,
} from '@/lib/ai-support/knowledge';
import { generateSupportReply } from '@/lib/ai-support/provider';
import {
  RATE_LIMIT_RULES,
  enforceRateLimit,
  formatRateLimitError,
} from '@/lib/server/rate-limit';

export const dynamic = 'force-dynamic';

const querySchema = z.object({
  message: z.string().trim().min(3, 'Enter at least 3 characters.').max(600),
  history: z
    .array(
      z.object({
        role: z.enum(['user', 'assistant']),
        text: z.string().trim().min(1).max(600),
      })
    )
    .max(8)
    .optional(),
});

export async function POST(request: Request) {
  const limit = await enforceRateLimit(RATE_LIMIT_RULES.aiSupportChat);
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
    return NextResponse.json({ error: 'Invalid JSON request.' }, { status: 400 });
  }

  const parsed = querySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || 'Invalid support message.' },
      { status: 400 }
    );
  }

  // Hard guardrail: refuse autonomous refunds, cancellations, payments, or admin actions.
  const safety = detectSensitiveAutonomousAction(parsed.data.message);
  if (safety.blocked) {
    return NextResponse.json(
      {
        reply: safety.reason,
        citations: [{ type: 'policy', label: 'Return & Refund Policy', href: '/return-refund-policy' }],
        mode: 'knowledge_base',
        escalationRecommended: true,
        blockedAction: true,
      },
      { status: 200, headers: { 'Cache-Control': 'no-store' } }
    );
  }

  const auth = await getServerAuthContext();
  const knowledge = await loadApprovedSupportKnowledge({
    query: parsed.data.message,
    userId: auth.userId,
  });

  const result = await generateSupportReply({
    question: parsed.data.message,
    knowledge,
    history: parsed.data.history,
  });

  return NextResponse.json(result, {
    status: 200,
    headers: { 'Cache-Control': 'no-store' },
  });
}
