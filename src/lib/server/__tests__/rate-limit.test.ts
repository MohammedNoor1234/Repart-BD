import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const headerMock = vi.hoisted(() => ({
  map: new Map<string, string>(),
}));

vi.mock('next/headers', () => ({
  headers: async () => ({
    get: (k: string) => headerMock.map.get(k.toLowerCase()) ?? null,
  }),
}));

import {
  enforceRateLimit,
  extractClientIp,
  formatRateLimitError,
  resetRateLimitMemoryStoreForTests,
  verifyBotToken,
} from '../rate-limit';

describe('rate-limit server helper', () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    vi.clearAllMocks();
    resetRateLimitMemoryStoreForTests();
    headerMock.map = new Map([['x-forwarded-for', '203.0.113.10, 10.0.0.1']]);
    delete process.env.UPSTASH_REDIS_REST_URL;
    delete process.env.UPSTASH_REDIS_REST_TOKEN;
    delete process.env.TURNSTILE_SECRET_KEY;
  });

  afterEach(() => {
    process.env = { ...originalEnv };
    vi.unstubAllGlobals();
  });

  it('enforces bounded memory window limits and returns retryAfterSeconds', async () => {
    const rule = { id: 'unit_test', limit: 2, windowSeconds: 60 };
    expect((await enforceRateLimit(rule, 'a@example.com')).allowed).toBe(true);
    expect((await enforceRateLimit(rule, 'a@example.com')).allowed).toBe(true);

    const blocked = await enforceRateLimit(rule, 'a@example.com');
    expect(blocked.allowed).toBe(false);
    expect(blocked.provider).toBe('memory');
    expect(blocked.retryAfterSeconds).toBeGreaterThan(0);
    expect(formatRateLimitError(blocked.retryAfterSeconds)).toMatch(/Too many attempts/i);

    // Different email gets its own bucket
    expect((await enforceRateLimit(rule, 'b@example.com')).allowed).toBe(true);
  });

  it('uses Upstash Redis pipeline when configured and hashes identifiers (no raw IP/email in key)', async () => {
    process.env.UPSTASH_REDIS_REST_URL = 'https://redis.example.com';
    process.env.UPSTASH_REDIS_REST_TOKEN = 'test-token';
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => [{ result: 6 }, { result: 1 }, { result: 120 }],
    });
    vi.stubGlobal('fetch', fetchMock);

    const res = await enforceRateLimit(
      { id: 'auth_login', limit: 5, windowSeconds: 900 },
      'alice@example.com'
    );
    expect(res).toEqual({ allowed: false, retryAfterSeconds: 120, provider: 'upstash' });

    const body = String(fetchMock.mock.calls[0][1].body);
    expect(body).not.toContain('alice@example.com');
    expect(body).not.toContain('203.0.113.10');
    expect(body).not.toContain('10.0.0.1');
    expect(fetchMock.mock.calls[0][1].signal).toBeInstanceOf(AbortSignal);
  });

  it('prefers trusted Vercel IP headers and ignores spoofed leftmost x-forwarded-for entries', async () => {
    const makeHeaders = (entries: Record<string, string>) => {
      const m = new Map(Object.entries(entries).map(([k, v]) => [k.toLowerCase(), v]));
      return { get: (k: string) => m.get(k.toLowerCase()) ?? null };
    };

    expect(
      extractClientIp(
        makeHeaders({
          'x-vercel-forwarded-for': '198.51.100.1, 198.51.100.42',
          'x-real-ip': '203.0.113.99',
          'x-forwarded-for': '8.8.8.8, 203.0.113.10',
        })
      )
    ).toBe('198.51.100.42');

    expect(
      extractClientIp(
        makeHeaders({
          'x-real-ip': '203.0.113.99',
          'x-forwarded-for': '8.8.8.8, 203.0.113.10',
        })
      )
    ).toBe('203.0.113.99');

    expect(
      extractClientIp(makeHeaders({ 'x-forwarded-for': '8.8.8.8, 203.0.113.10 ' }))
    ).toBe('203.0.113.10');

    expect(extractClientIp(makeHeaders({ 'x-vercel-forwarded-for': '   ,   ' }))).toBe('unknown');

    // Spoofing the first x-forwarded-for entry cannot evade an IP-keyed limit when x-real-ip is set
    const rule = { id: 'spoof_check', limit: 1, windowSeconds: 60 };
    headerMock.map = new Map([
      ['x-real-ip', '203.0.113.50'],
      ['x-forwarded-for', '1.1.1.1, 203.0.113.50'],
    ]);
    expect((await enforceRateLimit(rule)).allowed).toBe(true);

    headerMock.map = new Map([
      ['x-real-ip', '203.0.113.50'],
      ['x-forwarded-for', '9.9.9.9, 203.0.113.50'],
    ]);
    expect((await enforceRateLimit(rule)).allowed).toBe(false);
  });

  it('falls back to local memory window if Upstash returns an error or times out', async () => {
    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    process.env.UPSTASH_REDIS_REST_URL = 'https://redis.example.com';
    process.env.UPSTASH_REDIS_REST_TOKEN = 'test-token';
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('network down')));

    const res = await enforceRateLimit({ id: 'fallback_test', limit: 1, windowSeconds: 60 });
    expect(res.allowed).toBe(true);
    expect(res.provider).toBe('memory');
    expect(errSpy).toHaveBeenCalledTimes(1);

    const timeoutErr = new DOMException('The operation timed out.', 'TimeoutError');
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(timeoutErr));
    const timedOutRes = await enforceRateLimit({
      id: 'fallback_timeout_test',
      limit: 1,
      windowSeconds: 60,
    });
    expect(timedOutRes.allowed).toBe(true);
    expect(timedOutRes.provider).toBe('memory');
    expect(errSpy).toHaveBeenCalledTimes(2);
    errSpy.mockRestore();
  });

  it('gates Turnstile verification cleanly with timeout handling when configured vs unconfigured', async () => {
    expect(await verifyBotToken('')).toEqual({ ok: true, mode: 'unconfigured' });

    process.env.TURNSTILE_SECRET_KEY = 'turnstile-secret';
    expect(await verifyBotToken('')).toEqual({ ok: false, mode: 'failed' });

    const okFetch = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ success: true }) });
    vi.stubGlobal('fetch', okFetch);
    expect(await verifyBotToken('valid-token')).toEqual({ ok: true, mode: 'verified' });
    expect(okFetch.mock.calls[0][1].signal).toBeInstanceOf(AbortSignal);

    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const timeoutErr = new DOMException('The operation timed out.', 'TimeoutError');
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(timeoutErr));
    expect(await verifyBotToken('valid-token')).toEqual({ ok: false, mode: 'failed' });
    expect(errSpy).toHaveBeenCalledTimes(1);
    errSpy.mockRestore();
  });
});
