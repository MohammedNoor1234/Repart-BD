import { NextResponse } from 'next/server';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { createServerSupabaseClient } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

/**
 * Lightweight, non-sensitive health check endpoint for uptime monitors and deployments.
 * Never exposes environment variables, credentials, URLs, versions, stack traces, or row data.
 */
export async function GET() {
  const timestamp = new Date().toISOString();
  const baseHeaders = { 'Cache-Control': 'no-store, max-age=0' };

  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      {
        status: 'ok',
        service: 'repart-bd',
        checks: { database: 'unconfigured' },
        timestamp,
      },
      { status: 200, headers: baseHeaders }
    );
  }

  try {
    const supabase = await createServerSupabaseClient();
    const { error } = await supabase.from('faqs').select('id').limit(1);

    if (error) {
      console.error('Health check database ping failed:', error.code ?? 'UNKNOWN');
      return NextResponse.json(
        {
          status: 'degraded',
          service: 'repart-bd',
          checks: { database: 'error' },
          timestamp,
        },
        { status: 503, headers: baseHeaders }
      );
    }

    return NextResponse.json(
      {
        status: 'ok',
        service: 'repart-bd',
        checks: { database: 'ok' },
        timestamp,
      },
      { status: 200, headers: baseHeaders }
    );
  } catch {
    return NextResponse.json(
      {
        status: 'degraded',
        service: 'repart-bd',
        checks: { database: 'error' },
        timestamp,
      },
      { status: 503, headers: baseHeaders }
    );
  }
}
