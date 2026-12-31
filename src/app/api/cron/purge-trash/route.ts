import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { createAdminSupabaseClient } from '@/lib/supabase/admin';
import { isServiceRoleConfigured } from '@/lib/supabase/config';
import { purgeExpiredTrashRecords } from '@/lib/trash/actions';

export const dynamic = 'force-dynamic';

function tokensMatch(expected: string, actual: string): boolean {
  const a = Buffer.from(expected, 'utf8');
  const b = Buffer.from(actual, 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

/**
 * Scheduled 5-day Trash Bin cleanup endpoint (Vercel Cron).
 * Strictly fail-closed: returns 503 if CRON_SECRET is unset, 401 on invalid Bearer token.
 * Financial & legal records are never deleted.
 */
export async function GET(request: Request) {
  const secret = (process.env.CRON_SECRET ?? '').trim();
  if (!secret) {
    return NextResponse.json({ error: 'CRON_SECRET is not configured.' }, { status: 503 });
  }

  const authHeader = request.headers.get('authorization') ?? '';
  const supplied = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  if (!supplied || !tokensMatch(secret, supplied)) {
    return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
  }

  if (!isServiceRoleConfigured()) {
    return NextResponse.json({ error: 'Database service key not configured.' }, { status: 503 });
  }

  try {
    const admin = createAdminSupabaseClient();
    const result = await purgeExpiredTrashRecords(admin, false);
    return NextResponse.json({ ok: true, ...result }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (err) {
    console.error('Cron trash purge failed:', err);
    return NextResponse.json({ error: 'Cleanup failed.' }, { status: 500 });
  }
}
