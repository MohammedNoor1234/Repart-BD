import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  adminFrom: vi.fn(),
  purgeExpiredTrashRecords: vi.fn(),
  revalidatePath: vi.fn(),
  getVerifiedStaffContext: vi.fn(),
}));

vi.mock('next/cache', () => ({
  revalidatePath: mocks.revalidatePath,
  unstable_noStore: vi.fn(),
}));

vi.mock('@/lib/supabase/config', () => ({
  isSupabaseConfigured: () => true,
  isServiceRoleConfigured: () => true,
}));

vi.mock('@/lib/supabase/admin', () => ({
  createAdminSupabaseClient: () => ({ from: mocks.adminFrom }),
}));

vi.mock('@/lib/auth/staff', () => ({
  getVerifiedStaffContext: mocks.getVerifiedStaffContext,
}));

vi.mock('@/lib/trash/actions', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/trash/actions')>();
  return {
    ...actual,
    purgeExpiredTrashRecords: mocks.purgeExpiredTrashRecords,
  };
});

import { adminSignInSchema } from '@/lib/domain/auth-validation';
import {
  computeRemainingRetention,
  isMissingTrashSchemaError,
  TRASH_RETENTION_DAYS,
} from '@/lib/trash/validation';
import { GET as cronPurgeGet } from '@/app/api/cron/purge-trash/route';
import { computeMarketValueSummary } from '@/lib/catalog/market-value';
import { buildKnowledgeBaseAnswer } from '@/lib/ai-support/knowledge';
import { generateSupportReply } from '@/lib/ai-support/provider';

describe('Major System Upgrade — Admin Auth, Trash Bin, Market Value & Chatbot', () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    vi.clearAllMocks();
    process.env = { ...originalEnv };
    delete process.env.CRON_SECRET;
    delete process.env.GEMINI_API_KEY;
    delete process.env.OPENAI_API_KEY;
  });

  afterEach(() => {
    process.env = { ...originalEnv };
    vi.unstubAllGlobals();
  });

  it('accepts valid staff email or username in adminSignInSchema and rejects malformed identifiers', () => {
    expect(adminSignInSchema.safeParse({ identifier: 'RepartBD', password: 'secret' }).success).toBe(true);
    expect(adminSignInSchema.safeParse({ identifier: 'RepartBD2026', password: 'secret' }).success).toBe(true);
    expect(
      adminSignInSchema.safeParse({ identifier: 'staff@example.com', password: 'secret' }).success
    ).toBe(true);
    expect(adminSignInSchema.safeParse({ identifier: 'ab', password: 'secret' }).success).toBe(false);
    expect(
      adminSignInSchema.safeParse({ identifier: 'bad email@', password: 'secret' }).success
    ).toBe(false);
    expect(
      adminSignInSchema.safeParse({ identifier: 'bad user!', password: 'secret' }).success
    ).toBe(false);
    expect(adminSignInSchema.safeParse({ identifier: 'RepartBD', password: '' }).success).toBe(false);
  });

  it('computes 5-day Trash Bin retention accurately and detects missing migration 0015 columns', () => {
    const baseMs = Date.parse('2026-12-31T12:00:00Z');
    const twoDaysAgo = new Date(baseMs - 2 * 24 * 60 * 60 * 1000).toISOString();
    const sixDaysAgo = new Date(baseMs - 6 * 24 * 60 * 60 * 1000).toISOString();

    expect(TRASH_RETENTION_DAYS).toBe(5);

    const active = computeRemainingRetention(twoDaysAgo, baseMs);
    expect(active.expired).toBe(false);
    expect(active.label).toBe('3d 0h left');

    const expired = computeRemainingRetention(sixDaysAgo, baseMs);
    expect(expired.expired).toBe(true);
    expect(expired.remainingHours).toBe(0);
    expect(expired.label).toContain('Expired');

    expect(isMissingTrashSchemaError({ code: '42703', message: 'column deleted_at does not exist' })).toBe(true);
    expect(isMissingTrashSchemaError({ code: 'PGRST204', message: 'could not find deleted_at' })).toBe(true);
    expect(isMissingTrashSchemaError({ code: '23505', message: 'duplicate key' })).toBe(false);
  });

  it('keeps /api/cron/purge-trash strictly fail-closed on missing secret or invalid token', async () => {
    const noSecretRes = await cronPurgeGet(new Request('http://localhost/api/cron/purge-trash'));
    expect(noSecretRes.status).toBe(503);
    expect(mocks.purgeExpiredTrashRecords).not.toHaveBeenCalled();

    process.env.CRON_SECRET = 'top-secret-cron-token-123';
    const missingAuthRes = await cronPurgeGet(new Request('http://localhost/api/cron/purge-trash'));
    expect(missingAuthRes.status).toBe(401);

    const badAuthRes = await cronPurgeGet(
      new Request('http://localhost/api/cron/purge-trash', {
        headers: { authorization: 'Bearer wrong-token' },
      })
    );
    expect(badAuthRes.status).toBe(401);
    expect(mocks.purgeExpiredTrashRecords).not.toHaveBeenCalled();

    mocks.purgeExpiredTrashRecords.mockResolvedValue({ deletedCount: 2, skippedCount: 1 });
    const okRes = await cronPurgeGet(
      new Request('http://localhost/api/cron/purge-trash', {
        headers: { authorization: 'Bearer top-secret-cron-token-123' },
      })
    );
    expect(okRes.status).toBe(200);
    const body = (await okRes.json()) as { ok: boolean; deletedCount: number; skippedCount: number };
    expect(body).toEqual({ ok: true, deletedCount: 2, skippedCount: 1 });
  });

  it('enforces draft migration 0015 safety invariants and excludes financial/audit tables', () => {
    const sqlPath = path.join(process.cwd(), 'supabase', 'migrations', '0015_trash_bin.sql');
    const sql = fs.readFileSync(sqlPath, 'utf8');

    expect(sql).toContain('BEGIN;');
    expect(sql).toContain('COMMIT;');
    expect(sql).toContain('chk_products_trashed_not_published');
    expect(sql).toContain("NOTIFY pgrst, 'reload schema';");
    expect(sql).toContain('ALTER TABLE public.products');
    expect(sql).toContain('ALTER TABLE public.buyback_requests');
    expect(sql).toContain('ALTER TABLE public.part_requests');

    for (const protectedTable of [
      'ALTER TABLE public.orders',
      'ALTER TABLE public.payments',
      'ALTER TABLE public.refunds',
      'ALTER TABLE public.seller_payouts',
      'ALTER TABLE public.loyalty_ledger',
      'ALTER TABLE public.audit_logs',
    ]) {
      expect(sql).not.toContain(protectedTable);
    }
  });

  it('computes honest Market Value stats from real comparables and refuses fabricated data below 2 items', () => {
    const insufficient = computeMarketValueSummary({
      currentPriceBdt: 3500,
      scopeLabel: 'Laptop Displays',
      comparables: [
        {
          id: '1',
          name: 'Single Panel',
          slug: 'single-panel',
          brandName: 'Dell',
          conditionGrade: 'A',
          priceBdt: 4000,
          stockQty: 1,
          updatedAt: '2026-12-30T10:00:00Z',
        },
      ],
    });
    expect(insufficient.sufficientData).toBe(false);
    expect(insufficient.medianPriceBdt).toBeNull();
    expect(insufficient.pricePosition).toBe('insufficient');

    const realStats = computeMarketValueSummary({
      currentPriceBdt: 3200,
      scopeLabel: 'Laptop Displays',
      comparables: [
        {
          id: '1',
          name: 'Panel A',
          slug: 'panel-a',
          brandName: 'Dell',
          conditionGrade: 'A',
          priceBdt: 4500,
          stockQty: 2,
          updatedAt: '2026-12-28T10:00:00Z',
        },
        {
          id: '2',
          name: 'Panel B',
          slug: 'panel-b',
          brandName: 'HP',
          conditionGrade: 'B',
          priceBdt: 3500,
          stockQty: 1,
          updatedAt: '2026-12-30T10:00:00Z',
        },
        {
          id: '3',
          name: 'Panel C',
          slug: 'panel-c',
          brandName: 'Dell',
          conditionGrade: 'B',
          priceBdt: 2500,
          stockQty: 3,
          updatedAt: '2026-12-29T10:00:00Z',
        },
      ],
    });
    expect(realStats.sufficientData).toBe(true);
    expect(realStats.minPriceBdt).toBe(2500);
    expect(realStats.maxPriceBdt).toBe(4500);
    expect(realStats.medianPriceBdt).toBe(3500);
    expect(realStats.pricePosition).toBe('below_median');
    expect(realStats.gradeBreakdown.find((g) => g.grade === 'B')?.averageBdt).toBe(3000);
    expect(realStats.brandComparison.find((b) => b.brandName === 'Dell')?.averageBdt).toBe(3500);
    expect(realStats.lastUpdatedAt).toBe('2026-12-30T10:00:00Z');
  });

  it('passes bounded multi-turn conversation history to Gemini and OpenAI providers', async () => {
    const knowledge = {
      faqs: [],
      policies: [],
      shippingText: 'Dhaka BDT 70, Outside Dhaka BDT 130.',
      brandText: 'RePart BD Mirpur-10 Hub',
      matchingProducts: [],
      ownOrderSummary: null,
    };

    const history = [
      { role: 'user' as const, text: 'I want to sell my broken laptop' },
      { role: 'assistant' as const, text: 'Submit it at /sell-electronics for inspection.' },
    ];

    process.env.GEMINI_API_KEY = 'dummy-gemini';
    const geminiFetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        candidates: [{ content: { parts: [{ text: 'Follow-up answered.' }] } }],
      }),
    });
    vi.stubGlobal('fetch', geminiFetch);

    await generateSupportReply({
      question: 'How long does inspection take?',
      knowledge,
      history,
    });
    const geminiPayload = JSON.parse(String(geminiFetch.mock.calls[0][1].body)) as {
      contents: { role: string; parts: { text: string }[] }[];
    };
    expect(geminiPayload.contents).toHaveLength(3);
    expect(geminiPayload.contents[0].role).toBe('user');
    expect(geminiPayload.contents[1].role).toBe('model');
    expect(geminiPayload.contents[2].parts[0].text).toBe('How long does inspection take?');

    delete process.env.GEMINI_API_KEY;
    process.env.OPENAI_API_KEY = 'dummy-openai';
    const openaiFetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        choices: [{ message: { content: 'OpenAI follow-up.' } }],
      }),
    });
    vi.stubGlobal('fetch', openaiFetch);

    const openAiRes = await generateSupportReply({
      question: 'And what about courier fees?',
      knowledge,
      history,
    });
    expect(openAiRes.mode).toBe('openai');
    const openaiPayload = JSON.parse(String(openaiFetch.mock.calls[0][1].body)) as {
      messages: { role: string; content: string }[];
    };
    expect(openaiPayload.messages).toHaveLength(4);
    expect(openaiPayload.messages[0].role).toBe('system');
    expect(openaiPayload.messages[1].role).toBe('user');
    expect(openaiPayload.messages[2].role).toBe('assistant');
  });

  it('answers all six starter prompt intents accurately in Verified KB fallback mode', () => {
    const knowledge = {
      faqs: [],
      policies: [],
      shippingText: 'Dhaka BDT 70, Outside Dhaka BDT 130.',
      brandText: 'RePart BD — Mirpur-10, Dhaka.',
      matchingProducts: [],
      ownOrderSummary: null,
    };

    expect(buildKnowledgeBaseAnswer('How can I sell my old electronics?', knowledge).reply).toContain(
      '/sell-electronics'
    );
    expect(buildKnowledgeBaseAnswer('How does device inspection work?', knowledge).reply).toContain(
      'Device inspection'
    );
    expect(buildKnowledgeBaseAnswer('How can I track my order?', knowledge).reply).toContain(
      '/track-request'
    );
    expect(buildKnowledgeBaseAnswer('How can I purchase spare parts?', knowledge).reply).toContain(
      '/parts'
    );
    expect(buildKnowledgeBaseAnswer('How does the return process work?', knowledge).reply).toContain(
      'Returns'
    );
    expect(buildKnowledgeBaseAnswer('How can I contact RePartBD?', knowledge).reply).toContain(
      'Mirpur-10'
    );
  });
});
