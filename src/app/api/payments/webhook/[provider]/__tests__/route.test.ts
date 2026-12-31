import crypto from 'node:crypto';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  verifyAndSyncOnlinePayment: vi.fn(),
  createAdminSupabaseClient: vi.fn(),
  isServiceRoleConfigured: vi.fn(() => true),
}));

vi.mock('@/lib/payments/service', async () => {
  const actual = await vi.importActual<typeof import('@/lib/payments/service')>(
    '@/lib/payments/service'
  );
  return {
    ...actual,
    verifyAndSyncOnlinePayment: mocks.verifyAndSyncOnlinePayment,
  };
});

vi.mock('@/lib/supabase/admin', () => ({
  createAdminSupabaseClient: mocks.createAdminSupabaseClient,
}));

vi.mock('@/lib/supabase/config', () => ({
  isServiceRoleConfigured: mocks.isServiceRoleConfigured,
}));

import { POST } from '../route';

const SECRET = 'test-webhook-secret-value';
const ORDER_ID = '11111111-1111-4111-8111-111111111111';

function signedRequest(body: Record<string, unknown>, secret = SECRET): Request {
  const raw = JSON.stringify(body);
  const sig = crypto.createHmac('sha256', secret).update(raw, 'utf8').digest('hex');
  return new Request('https://example.com/api/payments/webhook/bkash', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-repart-signature': sig,
    },
    body: raw,
  });
}

function makeLedgerClient(opts: {
  insertResult?: { data: { id: string } | null; error: { code?: string; message?: string } | null };
  existingRow?: {
    id: string;
    payload_hash: string;
    processing_status: 'processed' | 'ignored' | 'failed';
    received_at: string;
  } | null;
  reclaimResult?: { data: { id: string } | null; error: { message: string } | null };
}) {
  const calls = {
    inserted: [] as Record<string, unknown>[],
    updated: [] as Record<string, unknown>[],
    deletedIds: [] as string[],
  };

  const client = {
    rpc: vi.fn().mockResolvedValue({ data: 0, error: null }),
    from: () => ({
      insert: (payload: Record<string, unknown>) => {
        calls.inserted.push(payload);
        return {
          select: () => ({
            single: async () => opts.insertResult ?? { data: { id: 'evt-row-1' }, error: null },
          }),
        };
      },
      select: () => ({
        eq: () => ({
          eq: () => ({
            maybeSingle: async () => ({ data: opts.existingRow ?? null, error: null }),
          }),
        }),
      }),
      update: (payload: Record<string, unknown>) => {
        calls.updated.push(payload);
        const chain: Record<string, unknown> = {};
        chain.eq = () => chain;
        chain.lt = () => ({
          select: () => ({
            maybeSingle: async () =>
              opts.reclaimResult ?? { data: { id: 'evt-row-1' }, error: null },
          }),
        });
        chain.then = (resolve: (v: { error: null }) => void) => resolve({ error: null });
        return chain;
      },
      delete: () => ({
        eq: (_col: string, val: string) => {
          calls.deletedIds.push(val);
          return {
            eq: async () => ({ error: null }),
          };
        },
      }),
    }),
  };

  return { client, calls };
}

describe('POST /api/payments/webhook/[provider] retry lifecycle', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.PAYMENT_WEBHOOK_SECRET = SECRET;
    mocks.isServiceRoleConfigured.mockReturnValue(true);
  });

  it('rejects unsupported providers, unconfigured secret, and invalid signatures', async () => {
    const r404 = await POST(
      signedRequest({ orderId: ORDER_ID, providerPaymentId: 'PAY-1234' }),
      { params: Promise.resolve({ provider: 'unknown' }) }
    );
    expect(r404.status).toBe(404);

    delete process.env.PAYMENT_WEBHOOK_SECRET;
    const r503 = await POST(
      signedRequest({ orderId: ORDER_ID, providerPaymentId: 'PAY-1234' }),
      { params: Promise.resolve({ provider: 'bkash' }) }
    );
    expect(r503.status).toBe(503);

    process.env.PAYMENT_WEBHOOK_SECRET = SECRET;
    const r401 = await POST(
      signedRequest({ orderId: ORDER_ID, providerPaymentId: 'PAY-1234' }, 'wrong-secret'),
      { params: Promise.resolve({ provider: 'bkash' }) }
    );
    expect(r401.status).toBe(401);
  });

  it('claims as failed first and finalizes to processed only after verified payment', async () => {
    const ledger = makeLedgerClient({});
    mocks.createAdminSupabaseClient.mockReturnValue(ledger.client);
    mocks.verifyAndSyncOnlinePayment.mockResolvedValue({
      ok: true,
      outcome: 'verified',
      message: 'Verified.',
    });

    const res = await POST(
      signedRequest({ orderId: ORDER_ID, providerPaymentId: 'PAY-1234', eventId: 'evt-1' }),
      { params: Promise.resolve({ provider: 'bkash' }) }
    );
    expect(res.status).toBe(200);
    expect(ledger.calls.inserted[0]).toMatchObject({ processing_status: 'failed' });
    expect(ledger.calls.updated[0]).toMatchObject({ processing_status: 'processed' });
    expect(ledger.calls.deletedIds).toHaveLength(0);
  });

  it('releases the claim on transient 503/unconfigured or thrown errors so retries succeed', async () => {
    const ledger1 = makeLedgerClient({});
    mocks.createAdminSupabaseClient.mockReturnValue(ledger1.client);
    mocks.verifyAndSyncOnlinePayment.mockResolvedValue({
      ok: false,
      outcome: 'unconfigured',
      message: 'Gateway unavailable.',
    });

    const r1 = await POST(
      signedRequest({ orderId: ORDER_ID, providerPaymentId: 'PAY-1234', eventId: 'evt-retry' }),
      { params: Promise.resolve({ provider: 'bkash' }) }
    );
    expect(r1.status).toBe(503);
    expect(ledger1.calls.deletedIds).toEqual(['evt-row-1']);
    expect(ledger1.calls.updated).toHaveLength(0);

    const ledger2 = makeLedgerClient({});
    mocks.createAdminSupabaseClient.mockReturnValue(ledger2.client);
    mocks.verifyAndSyncOnlinePayment.mockRejectedValue(new Error('timeout'));

    const r2 = await POST(
      signedRequest({ orderId: ORDER_ID, providerPaymentId: 'PAY-1234', eventId: 'evt-throw' }),
      { params: Promise.resolve({ provider: 'bkash' }) }
    );
    expect(r2.status).toBe(503);
    expect(ledger2.calls.deletedIds).toEqual(['evt-row-1']);
    expect(ledger2.calls.updated).toHaveLength(0);
  });

  it('ignores already processed duplicates and rejects mismatched payloads', async () => {
    const body = { orderId: ORDER_ID, providerPaymentId: 'PAY-1234', eventId: 'evt-dup' };
    const hash = crypto.createHash('sha256').update(JSON.stringify(body), 'utf8').digest('hex');

    const dupLedger = makeLedgerClient({
      insertResult: { data: null, error: { code: '23505', message: 'duplicate key' } },
      existingRow: {
        id: 'evt-row-dup',
        payload_hash: hash,
        processing_status: 'processed',
        received_at: new Date().toISOString(),
      },
    });
    mocks.createAdminSupabaseClient.mockReturnValue(dupLedger.client);

    const dupRes = await POST(signedRequest(body), {
      params: Promise.resolve({ provider: 'bkash' }),
    });
    expect(dupRes.status).toBe(200);
    expect(await dupRes.json()).toMatchObject({ ok: true, outcome: 'duplicate_ignored' });
    expect(mocks.verifyAndSyncOnlinePayment).not.toHaveBeenCalled();

    const mismatchLedger = makeLedgerClient({
      insertResult: { data: null, error: { code: '23505', message: 'duplicate key' } },
      existingRow: {
        id: 'evt-row-dup',
        payload_hash: 'f'.repeat(64),
        processing_status: 'processed',
        received_at: new Date().toISOString(),
      },
    });
    mocks.createAdminSupabaseClient.mockReturnValue(mismatchLedger.client);

    const mmRes = await POST(signedRequest(body), {
      params: Promise.resolve({ provider: 'bkash' }),
    });
    expect(mmRes.status).toBe(409);
    expect(await mmRes.json()).toMatchObject({ ok: false, outcome: 'payload_mismatch' });
  });

  it('blocks concurrent in-flight retries and atomically reclaims stale failed claims', async () => {
    const body = { orderId: ORDER_ID, providerPaymentId: 'PAY-1234', eventId: 'evt-stale' };
    const hash = crypto.createHash('sha256').update(JSON.stringify(body), 'utf8').digest('hex');

    const inFlight = makeLedgerClient({
      insertResult: { data: null, error: { code: '23505', message: 'duplicate key' } },
      existingRow: {
        id: 'evt-row-1',
        payload_hash: hash,
        processing_status: 'failed',
        received_at: new Date().toISOString(),
      },
    });
    mocks.createAdminSupabaseClient.mockReturnValue(inFlight.client);
    const rActive = await POST(signedRequest(body), {
      params: Promise.resolve({ provider: 'bkash' }),
    });
    expect(rActive.status).toBe(409);
    expect(await rActive.json()).toMatchObject({ ok: false, outcome: 'in_progress' });

    const stale = makeLedgerClient({
      insertResult: { data: null, error: { code: '23505', message: 'duplicate key' } },
      existingRow: {
        id: 'evt-row-1',
        payload_hash: hash,
        processing_status: 'failed',
        received_at: new Date(Date.now() - 60_000).toISOString(),
      },
      reclaimResult: { data: { id: 'evt-row-1' }, error: null },
    });
    mocks.createAdminSupabaseClient.mockReturnValue(stale.client);
    mocks.verifyAndSyncOnlinePayment.mockResolvedValue({
      ok: true,
      outcome: 'verified',
      message: 'Verified on retry.',
    });
    const rStale = await POST(signedRequest(body), {
      params: Promise.resolve({ provider: 'bkash' }),
    });
    expect(rStale.status).toBe(200);
    expect(stale.calls.updated[1]).toMatchObject({ processing_status: 'processed' });

    const lostRace = makeLedgerClient({
      insertResult: { data: null, error: { code: '23505', message: 'duplicate key' } },
      existingRow: {
        id: 'evt-row-1',
        payload_hash: hash,
        processing_status: 'failed',
        received_at: new Date(Date.now() - 60_000).toISOString(),
      },
      reclaimResult: { data: null, error: null },
    });
    mocks.createAdminSupabaseClient.mockReturnValue(lostRace.client);
    const rLost = await POST(signedRequest(body), {
      params: Promise.resolve({ provider: 'bkash' }),
    });
    expect(rLost.status).toBe(409);
    expect(await rLost.json()).toMatchObject({ ok: false, outcome: 'in_progress' });
  });

  it('fails closed with 503 when non-duplicate ledger insert error occurs', async () => {
    const ledger = makeLedgerClient({
      insertResult: { data: null, error: { code: '08006', message: 'connection failure' } },
    });
    mocks.createAdminSupabaseClient.mockReturnValue(ledger.client);

    const res = await POST(
      signedRequest({ orderId: ORDER_ID, providerPaymentId: 'PAY-1234', eventId: 'evt-err' }),
      { params: Promise.resolve({ provider: 'bkash' }) }
    );
    expect(res.status).toBe(503);
    expect(mocks.verifyAndSyncOnlinePayment).not.toHaveBeenCalled();
  });
});
