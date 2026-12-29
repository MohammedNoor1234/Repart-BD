import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  configured: true,
  limitResult: { error: null as { code?: string; message?: string } | null },
}));

vi.mock('@/lib/supabase/config', () => ({
  isSupabaseConfigured: () => mocks.configured,
}));

vi.mock('@/lib/supabase/server', () => ({
  createServerSupabaseClient: async () => ({
    from: () => ({
      select: () => ({
        limit: async () => mocks.limitResult,
      }),
    }),
  }),
}));

import { GET } from '@/app/api/health/route';

describe('GET /api/health', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.configured = true;
    mocks.limitResult = { error: null };
  });

  it('returns 200 ok with database unconfigured when env vars are absent', async () => {
    mocks.configured = false;
    const res = await GET();
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(res.headers.get('Cache-Control')).toContain('no-store');
    expect(json.status).toBe('ok');
    expect(json.service).toBe('repart-bd');
    expect(json.checks.database).toBe('unconfigured');
  });

  it('returns 200 ok when database ping succeeds without leaking internals', async () => {
    const res = await GET();
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json).toMatchObject({
      status: 'ok',
      service: 'repart-bd',
      checks: { database: 'ok' },
    });
    expect(Object.keys(json).sort()).toEqual(['checks', 'service', 'status', 'timestamp']);
  });

  it('returns 503 degraded without exposing database error text on failure', async () => {
    mocks.limitResult = {
      error: { code: '08006', message: 'postgres://secret@internal-host/db failed' },
    };
    const res = await GET();
    const json = await res.json();

    expect(res.status).toBe(503);
    expect(json.status).toBe('degraded');
    expect(json.checks.database).toBe('error');
    expect(JSON.stringify(json)).not.toContain('secret');
    expect(JSON.stringify(json)).not.toContain('internal-host');
  });
});
