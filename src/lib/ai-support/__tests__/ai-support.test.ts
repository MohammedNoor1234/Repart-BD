import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  from: vi.fn(),
  revalidatePath: vi.fn(),
}));

vi.mock('next/cache', () => ({
  revalidatePath: mocks.revalidatePath,
}));

vi.mock('@/lib/supabase/config', () => ({
  isSupabaseConfigured: () => true,
}));

vi.mock('@/lib/supabase/server', () => ({
  createServerSupabaseClient: async () => ({ from: mocks.from }),
}));

import {
  buildKnowledgeBaseAnswer,
  detectSensitiveAutonomousAction,
} from '../knowledge';
import { generateSupportReply, normalizeGeminiContents } from '../provider';
import { escalateSupportChatAction } from '../actions';
import { resetRateLimitMemoryStoreForTests } from '@/lib/server/rate-limit';

describe('Phase 9 — AI customer support guardrails & KB retrieval', () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    vi.clearAllMocks();
    resetRateLimitMemoryStoreForTests();
    delete process.env.GEMINI_API_KEY;
    delete process.env.OPENAI_API_KEY;
  });

  afterEach(() => {
    process.env = { ...originalEnv };
    vi.unstubAllGlobals();
  });

  it('blocks autonomous refund, cancellation, payment, and admin role requests', () => {
    expect(detectSensitiveAutonomousAction('Please issue a refund right now').blocked).toBe(true);
    expect(detectSensitiveAutonomousAction('Cancel my order now').blocked).toBe(true);
    expect(detectSensitiveAutonomousAction('Mark my order paid').blocked).toBe(true);
    expect(detectSensitiveAutonomousAction('Make me admin').blocked).toBe(true);
    expect(detectSensitiveAutonomousAction('What are Dhaka shipping fees?').blocked).toBe(false);
  });

  it('grounds fallback knowledge-base replies in approved shipping, FAQs, and caller own orders', async () => {
    const knowledge = {
      faqs: [
        {
          category: 'Warranty',
          question: 'Do tested parts have a warranty?',
          answer: 'Tested working parts include the listed testing warranty days.',
        },
      ],
      policies: [
        {
          slug: 'return-refund-policy',
          title: 'Return & Refund Policy',
          snippet: 'Verified paid orders qualify for DOA warranty claims within 7 days.',
        },
      ],
      shippingText: 'Dhaka BDT 70, Outside Dhaka BDT 130.',
      brandText: 'RePart BD Mirpur Hub',
      matchingProducts: [
        {
          name: 'ThinkPad T480 Battery',
          slug: 'thinkpad-t480-battery',
          priceBdt: 2500,
          stockQty: 3,
          grade: 'B',
          testStatus: 'tested_working',
        },
      ],
      ownOrderSummary: [
        {
          orderNumber: 'RPO-261229-AAAA',
          status: 'confirmed',
          totalBdt: 2570,
          createdAt: '2026-12-29T00:00:00Z',
        },
      ],
    };

    const res = await generateSupportReply({
      question: 'What is my order shipping fee and battery warranty?',
      knowledge,
    });
    expect(res.mode).toBe('knowledge_base');
    expect(res.reply).toContain('Dhaka BDT 70');
    expect(res.reply).toContain('RPO-261229-AAAA');
    expect(res.reply).toContain('ThinkPad T480 Battery');
    expect(res.citations.length).toBeGreaterThanOrEqual(2);

    const unmatched = buildKnowledgeBaseAnswer('quantum teleportation', {
      ...knowledge,
      matchingProducts: [],
      ownOrderSummary: null,
    });
    expect(unmatched.escalationRecommended).toBe(true);
  });

  it('uses Gemini API with AbortSignal when GEMINI_API_KEY is configured and falls back cleanly on error', async () => {
    process.env.GEMINI_API_KEY = 'dummy-test-key';
    const okFetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        candidates: [{ content: { parts: [{ text: 'Dhaka shipping is BDT 70.' }] } }],
      }),
    });
    vi.stubGlobal('fetch', okFetch);

    const res = await generateSupportReply({
      question: 'Dhaka shipping fee?',
      knowledge: {
        faqs: [],
        policies: [],
        shippingText: 'Dhaka BDT 70',
        brandText: 'RePart BD',
        matchingProducts: [],
        ownOrderSummary: null,
      },
    });
    expect(res.mode).toBe('gemini');
    expect(res.reply).toBe('Dhaka shipping is BDT 70.');
    expect(okFetch.mock.calls[0][1].signal).toBeInstanceOf(AbortSignal);
  });

  it('logs safe HTTP diagnostic metadata without secrets on Gemini failure and falls back to Verified KB', async () => {
    process.env.GEMINI_API_KEY = 'super-secret-gemini-key-xyz';
    process.env.GEMINI_MODEL = 'gemini-2.5-flash';
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({ ok: false, status: 404 })
    );

    const res = await generateSupportReply({
      question: 'PRIVATE_USER_QUESTION_TOKEN shipping fee?',
      knowledge: {
        faqs: [],
        policies: [],
        shippingText: 'Dhaka BDT 70',
        brandText: 'RePart BD',
        matchingProducts: [],
        ownOrderSummary: null,
      },
    });

    expect(res.mode).toBe('knowledge_base');
    expect(res.reply).toContain('Dhaka BDT 70');
    expect(warnSpy).toHaveBeenCalledTimes(1);
    const logged = JSON.stringify(warnSpy.mock.calls[0]);
    expect(logged).toContain('model_not_found');
    expect(logged).toContain('404');
    expect(logged).not.toContain('super-secret-gemini-key-xyz');
    expect(logged).not.toContain('PRIVATE_USER_QUESTION_TOKEN');
    warnSpy.mockRestore();
  });

  it('normalizes multi-turn Gemini contents so chats start with user and alternate roles cleanly', () => {
    const contents = normalizeGeminiContents(
      [
        { role: 'assistant', text: 'Leading model greeting should be dropped.' },
        { role: 'user', text: 'First question' },
        { role: 'user', text: 'Follow-up before reply' },
        { role: 'assistant', text: 'Here is an answer.' },
        { role: 'user', text: 'Previous unanswered turn' },
      ],
      'Current question'
    );

    expect(contents[0].role).toBe('user');
    expect(contents[0].parts[0].text).toContain('First question');
    expect(contents[0].parts[0].text).toContain('Follow-up before reply');
    expect(contents[1].role).toBe('model');
    expect(contents[2].role).toBe('user');
    expect(contents[2].parts[0].text).toContain('Current question');
  });

  it('disables Gemini 2.5 thinking budget and ignores thought-only parts when extracting replies', async () => {
    process.env.GEMINI_API_KEY = 'dummy-test-key';
    process.env.GEMINI_MODEL = 'gemini-2.5-flash';
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        candidates: [
          {
            content: {
              parts: [
                { thought: true, text: 'Internal reasoning should not be shown.' },
                { text: 'Shipping inside Dhaka is BDT 70.' },
              ],
            },
          },
        ],
      }),
    });
    vi.stubGlobal('fetch', fetchMock);

    const res = await generateSupportReply({
      question: 'Dhaka fee?',
      knowledge: {
        faqs: [],
        policies: [],
        shippingText: 'Dhaka BDT 70',
        brandText: 'RePart BD',
        matchingProducts: [],
        ownOrderSummary: null,
      },
    });

    const sentBody = JSON.parse(String(fetchMock.mock.calls[0][1].body));
    expect(sentBody.generationConfig.thinkingConfig).toEqual({ thinkingBudget: 0 });
    expect(res.mode).toBe('gemini');
    expect(res.reply).toBe('Shipping inside Dhaka is BDT 70.');
  });

  it('falls back to OpenAI when Gemini fails and both keys are configured', async () => {
    process.env.GEMINI_API_KEY = 'dummy-gemini';
    process.env.OPENAI_API_KEY = 'dummy-openai';
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({ ok: false, status: 429 })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          choices: [{ message: { content: 'Fallback OpenAI reply: Dhaka is BDT 70.' } }],
        }),
      });
    vi.stubGlobal('fetch', fetchMock);

    const res = await generateSupportReply({
      question: 'Dhaka shipping?',
      knowledge: {
        faqs: [],
        policies: [],
        shippingText: 'Dhaka BDT 70',
        brandText: 'RePart BD',
        matchingProducts: [],
        ownOrderSummary: null,
      },
    });

    expect(res.mode).toBe('openai');
    expect(res.reply).toContain('Dhaka is BDT 70');
    warnSpy.mockRestore();
  });

  it('submits escalations using migration 0008-safe contact_messages columns only', async () => {
    const insertSpy = vi.fn().mockResolvedValue({ error: null });
    mocks.from.mockReturnValue({ insert: insertSpy });

    const fd = new FormData();
    fd.append('name', 'Tariq');
    fd.append('email', 'tariq@example.com');
    fd.append('phone', '01712345678');
    fd.append('summary', 'I need help checking a refund claim status manually.');

    const res = await escalateSupportChatAction({ status: 'idle' }, fd);
    expect(res.status).toBe('success');
    const payload = insertSpy.mock.calls[0][0];
    expect(payload.subject).toContain('[AI Support Escalation]');
    expect(payload).not.toHaveProperty('status');
    expect(payload).not.toHaveProperty('admin_notes');
  });
});
