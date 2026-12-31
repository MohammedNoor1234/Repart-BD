import crypto from 'node:crypto';
import { headers } from 'next/headers';

export interface RateLimitRule {
  id: string;
  limit: number;
  windowSeconds: number;
}

export interface RateLimitResult {
  allowed: boolean;
  retryAfterSeconds: number;
  provider: 'upstash' | 'memory';
}

export const RATE_LIMIT_RULES = {
  contactSubmit: { id: 'contact_submit', limit: 5, windowSeconds: 600 },
  partRequestSubmit: { id: 'part_request_submit', limit: 8, windowSeconds: 600 },
  repairBookingSubmit: { id: 'repair_booking_submit', limit: 6, windowSeconds: 600 },
  sellerApply: { id: 'seller_apply', limit: 3, windowSeconds: 3600 },
  partnerApply: { id: 'partner_apply', limit: 3, windowSeconds: 3600 },
  authLogin: { id: 'auth_login', limit: 10, windowSeconds: 900 },
  authSignup: { id: 'auth_signup', limit: 5, windowSeconds: 3600 },
  authResendConfirmation: { id: 'auth_resend', limit: 3, windowSeconds: 900 },
  paymentInitiate: { id: 'payment_initiate', limit: 10, windowSeconds: 600 },
  aiSupportChat: { id: 'ai_support_chat', limit: 15, windowSeconds: 600 },
  reviewSubmit: { id: 'review_submit', limit: 5, windowSeconds: 600 },
  couponPreview: { id: 'coupon_preview', limit: 20, windowSeconds: 300 },
  disputeSubmit: { id: 'dispute_submit', limit: 5, windowSeconds: 600 },
  wishlistSync: { id: 'wishlist_sync', limit: 30, windowSeconds: 300 },
  preferencesUpdate: { id: 'preferences_update', limit: 15, windowSeconds: 300 },
} as const satisfies Record<string, RateLimitRule>;

interface MemoryBucket {
  count: number;
  resetAt: number;
}

const MAX_MEMORY_BUCKETS = 2000;
const EXTERNAL_REQUEST_TIMEOUT_MS = 4000;
const memoryStore = new Map<string, MemoryBucket>();
let warnedNoRedis = false;

function hashIdentifier(value: string): string {
  return crypto.createHash('sha256').update(value.trim().toLowerCase()).digest('hex').slice(0, 24);
}

function extractRightmostIp(headerValue: string | null): string | null {
  if (!headerValue) return null;
  const parts = headerValue
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean);
  return parts.length > 0 ? parts[parts.length - 1] : null;
}

/**
 * Resolves the client IP safely from edge-managed request headers:
 * 1. `x-vercel-forwarded-for` (Vercel edge-injected; rightmost hop if comma-separated)
 * 2. `x-real-ip` (Vercel/reverse-proxy single client IP)
 * 3. `x-forwarded-for` (rightmost proxy-appended hop; never trusts client-controlled first hop)
 */
export function extractClientIp(hdrs: Pick<Headers, 'get'>): string {
  const vercelForwardedFor = extractRightmostIp(hdrs.get('x-vercel-forwarded-for'));
  if (vercelForwardedFor) return vercelForwardedFor;

  const realIp = hdrs.get('x-real-ip')?.trim();
  if (realIp) return realIp;

  const forwardedFor = extractRightmostIp(hdrs.get('x-forwarded-for'));
  if (forwardedFor) return forwardedFor;

  return 'unknown';
}

async function getClientIp(): Promise<string> {
  try {
    const hdrs = await headers();
    return extractClientIp(hdrs);
  } catch {
    // Non-request context (e.g., unit tests)
  }
  return 'unknown';
}

function checkMemoryLimit(key: string, rule: RateLimitRule): RateLimitResult {
  const now = Date.now();
  const existing = memoryStore.get(key);

  if (!existing || existing.resetAt <= now) {
    if (memoryStore.size >= MAX_MEMORY_BUCKETS) {
      for (const [k, v] of memoryStore) {
        if (v.resetAt <= now) memoryStore.delete(k);
      }
      if (memoryStore.size >= MAX_MEMORY_BUCKETS) {
        const oldestKey = memoryStore.keys().next().value;
        if (oldestKey) memoryStore.delete(oldestKey);
      }
    }
    memoryStore.set(key, { count: 1, resetAt: now + rule.windowSeconds * 1000 });
    return { allowed: true, retryAfterSeconds: 0, provider: 'memory' };
  }

  existing.count += 1;
  if (existing.count > rule.limit) {
    return {
      allowed: false,
      retryAfterSeconds: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
      provider: 'memory',
    };
  }

  return { allowed: true, retryAfterSeconds: 0, provider: 'memory' };
}

async function checkUpstashLimit(
  key: string,
  rule: RateLimitRule,
  url: string,
  token: string
): Promise<RateLimitResult> {
  const endpoint = `${url.replace(/\/$/, '')}/pipeline`;
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify([
      ['INCR', key],
      ['EXPIRE', key, String(rule.windowSeconds), 'NX'],
      ['TTL', key],
    ]),
    cache: 'no-store',
    signal: AbortSignal.timeout(EXTERNAL_REQUEST_TIMEOUT_MS),
  });

  if (!res.ok) {
    throw new Error(`Upstash pipeline HTTP ${res.status}`);
  }

  const body = (await res.json()) as { result?: number }[];
  const count = Number(body?.[0]?.result ?? 1);
  const ttl = Number(body?.[2]?.result ?? rule.windowSeconds);

  if (count > rule.limit) {
    return {
      allowed: false,
      retryAfterSeconds: Math.max(1, ttl > 0 ? ttl : rule.windowSeconds),
      provider: 'upstash',
    };
  }

  return { allowed: true, retryAfterSeconds: 0, provider: 'upstash' };
}

/**
 * Enforces sliding/fixed-window rate limiting across public forms and auth actions.
 * Uses distributed Upstash Redis REST when `UPSTASH_REDIS_REST_URL` and
 * `UPSTASH_REDIS_REST_TOKEN` are configured; otherwise falls back to a bounded
 * per-instance in-memory window (sufficient for local dev, not multi-region prod).
 * Identifiers are SHA-256 hashed so raw IPs and emails are never stored in keys.
 */
export async function enforceRateLimit(
  rule: RateLimitRule,
  extraIdentifier?: string | null
): Promise<RateLimitResult> {
  const ip = await getClientIp();
  const keySeed = extraIdentifier ? `${ip}|${extraIdentifier}` : ip;
  const key = `rl:${rule.id}:${hashIdentifier(keySeed)}`;

  const redisUrl = process.env.UPSTASH_REDIS_REST_URL;
  const redisToken = process.env.UPSTASH_REDIS_REST_TOKEN;

  if (redisUrl && redisToken) {
    try {
      return await checkUpstashLimit(key, rule, redisUrl, redisToken);
    } catch (err) {
      console.error('Upstash rate limit error; falling back to local memory window:', err);
      return checkMemoryLimit(key, rule);
    }
  }

  if (process.env.NODE_ENV === 'production' && !warnedNoRedis) {
    warnedNoRedis = true;
    console.warn(
      'UPSTASH_REDIS_REST_URL/TOKEN not configured; using single-instance in-memory rate limiting.'
    );
  }

  return checkMemoryLimit(key, rule);
}

export function formatRateLimitError(retryAfterSeconds: number): string {
  const mins = Math.ceil(retryAfterSeconds / 60);
  if (mins <= 1) {
    return `Too many attempts. Please wait ${retryAfterSeconds} second${retryAfterSeconds === 1 ? '' : 's'} and try again.`;
  }
  return `Too many attempts. Please wait about ${mins} minutes and try again.`;
}

/**
 * Optional Cloudflare Turnstile bot-protection verification boundary.
 * Returns `{ ok: true, mode: 'unconfigured' }` until `TURNSTILE_SECRET_KEY` is set.
 * Never invents credentials or fakes verification when a secret is configured.
 */
export async function verifyBotToken(
  token: string | null | undefined
): Promise<{ ok: boolean; mode: 'verified' | 'unconfigured' | 'failed' }> {
  const secret = process.env.TURNSTILE_SECRET_KEY;
  if (!secret) {
    return { ok: true, mode: 'unconfigured' };
  }
  const cleanToken = (token ?? '').trim();
  if (!cleanToken) {
    return { ok: false, mode: 'failed' };
  }

  try {
    const ip = await getClientIp();
    const form = new URLSearchParams({ secret, response: cleanToken });
    if (ip !== 'unknown') form.set('remoteip', ip);

    const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: form.toString(),
      cache: 'no-store',
      signal: AbortSignal.timeout(EXTERNAL_REQUEST_TIMEOUT_MS),
    });
    if (!res.ok) return { ok: false, mode: 'failed' };
    const data = (await res.json()) as { success?: boolean };
    return data.success ? { ok: true, mode: 'verified' } : { ok: false, mode: 'failed' };
  } catch (err) {
    console.error('Turnstile verification failed:', err);
    return { ok: false, mode: 'failed' };
  }
}

/** Test-only helper to clear local in-memory rate-limit buckets between unit tests. */
export function resetRateLimitMemoryStoreForTests(): void {
  memoryStore.clear();
}
