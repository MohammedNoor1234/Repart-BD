import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  userId: 'cust-1' as string | null,
  from: vi.fn(),
  rpc: vi.fn(),
  revalidatePath: vi.fn(),
}));

vi.mock('next/cache', () => ({
  revalidatePath: mocks.revalidatePath,
  unstable_cache: (fn: unknown) => fn,
}));

vi.mock('@/lib/supabase/config', () => ({
  isSupabaseConfigured: () => true,
}));

vi.mock('@/lib/auth/session', () => ({
  getServerAuthContext: async () => ({
    configured: true,
    userId: mocks.userId,
    isStaff: false,
    isAdmin: false,
    roles: ['customer'],
  }),
}));

vi.mock('@/lib/auth/staff', () => ({
  getVerifiedStaffContext: async () => null,
}));

vi.mock('@/lib/supabase/server', () => ({
  createServerSupabaseClient: async () => ({
    from: mocks.from,
    rpc: mocks.rpc,
  }),
}));

import {
  createConversationThreadAction,
  markConversationReadAction,
} from '@/lib/messages/actions';
import { resolveVerifiedThreadEntity } from '@/lib/messages/validation';
import {
  isoToLocalDateTimeInput,
  localDateTimeInputToIso,
} from '@/lib/cms/announcements';
import { findMatchingBrandIds } from '@/lib/data/repository';
import { resetRateLimitMemoryStoreForTests } from '@/lib/server/rate-limit';

describe('Batch 4.1 — forged entityReference & ownership checks', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    resetRateLimitMemoryStoreForTests();
    mocks.userId = 'cust-1';
  });

  it('always clears entityId and entityReference when general or missing ID', () => {
    expect(
      resolveVerifiedThreadEntity({
        entityType: 'general',
        entityId: '11111111-1111-4111-8111-111111111111',
        verifiedReference: 'RPO-FORGED',
      })
    ).toEqual({
      entityType: 'general',
      entityId: null,
      entityReference: null,
    });

    expect(
      resolveVerifiedThreadEntity({
        entityType: 'order',
        entityId: '',
        verifiedReference: 'RPO-FORGED',
      })
    ).toEqual({
      entityType: 'general',
      entityId: null,
      entityReference: null,
    });

    expect(
      resolveVerifiedThreadEntity({
        entityType: 'order',
        entityId: '11111111-1111-4111-8111-111111111111',
        verifiedReference: 'RPO-VERIFIED-01',
      })
    ).toEqual({
      entityType: 'order',
      entityId: '11111111-1111-4111-8111-111111111111',
      entityReference: 'RPO-VERIFIED-01',
    });
  });

  it('ignores client-supplied forged entityReference when entityId is empty', async () => {
    const threadInsert = vi.fn().mockReturnValue({
      select: () => ({ single: async () => ({ data: { id: 't-1' }, error: null }) }),
    });
    const msgInsert = vi.fn().mockResolvedValue({ error: null });

    mocks.from.mockImplementation((table: string) => {
      if (table === 'conversation_threads') return { insert: threadInsert };
      if (table === 'conversation_messages') return { insert: msgInsert };
      return {};
    });

    const fd = new FormData();
    fd.append('entityType', 'order');
    fd.append('entityId', '');
    fd.append('entityReference', 'RPO-OTHER-CUSTOMER');
    fd.append('subject', 'Need help with order');
    fd.append('body', 'Checking forged reference behavior.');

    const res = await createConversationThreadAction({ status: 'idle' }, fd);
    expect(res.status).toBe('success');
    const inserted = threadInsert.mock.calls[0][0];
    expect(inserted.entity_type).toBe('general');
    expect(inserted.entity_id).toBeNull();
    expect(inserted.entity_reference).toBeNull();
  });

  it('blocks attaching another customer order ID (IDOR prevention)', async () => {
    const threadInsert = vi.fn();
    mocks.from.mockImplementation((table: string) => {
      if (table === 'orders') {
        return {
          select: () => ({
            eq: () => ({
              maybeSingle: async () => ({
                data: { id: '11111111-1111-4111-8111-111111111111', user_id: 'other-user', order_number: 'RPO-SECRET' },
              }),
            }),
          }),
        };
      }
      return { insert: threadInsert };
    });

    const fd = new FormData();
    fd.append('entityType', 'order');
    fd.append('entityId', '11111111-1111-4111-8111-111111111111');
    fd.append('subject', 'Unauthorized order test');
    fd.append('body', 'Trying to link someone else order.');

    const res = await createConversationThreadAction({ status: 'idle' }, fd);
    expect(res.status).toBe('error');
    expect(threadInsert).not.toHaveBeenCalled();
  });
});

describe('Batch 4.1 — scoped mark-as-read RPC', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.userId = 'cust-1';
  });

  it('calls mark_thread_messages_read RPC instead of direct table UPDATE and rejects guests', async () => {
    mocks.rpc.mockResolvedValue({ data: 2, error: null });

    const fd = new FormData();
    fd.append('threadId', '22222222-2222-4222-8222-222222222222');

    const ok = await markConversationReadAction({ status: 'idle' }, fd);
    expect(ok.status).toBe('success');
    expect(mocks.rpc).toHaveBeenCalledWith('mark_thread_messages_read', {
      p_thread_id: '22222222-2222-4222-8222-222222222222',
    });
    expect(mocks.from).not.toHaveBeenCalled();

    mocks.userId = null;
    const unauth = await markConversationReadAction({ status: 'idle' }, fd);
    expect(unauth.status).toBe('error');
  });
});

describe('Batch 4.1 — announcement datetime-local timezone round-trip', () => {
  it('stays invariant across repeated edit/save cycles with zero timezone drift', () => {
    let iso: string | null = localDateTimeInputToIso('2026-12-30T14:30');
    expect(iso).not.toBeNull();
    const initialIso = iso;

    for (let i = 0; i < 5; i += 1) {
      const local = isoToLocalDateTimeInput(iso);
      expect(local).toBe('2026-12-30T14:30');
      iso = localDateTimeInputToIso(local);
      expect(iso).toBe(initialIso);
    }

    expect(isoToLocalDateTimeInput(null)).toBe('');
    expect(localDateTimeInputToIso('')).toBeNull();
    expect(localDateTimeInputToIso('not-a-date')).toBeNull();
  });
});

describe('Batch 4.1 — partial brand matching with sanitization', () => {
  const brands = [
    { id: 'b-dell', name: 'Dell', slug: 'dell' },
    { id: 'b-dell-pro', name: 'Dell Pro', slug: 'dell-pro' },
    { id: 'b-samsung', name: 'Samsung', slug: 'samsung' },
  ];

  it('matches partial text ("del") and prefers exact matches when present', () => {
    expect(findMatchingBrandIds(brands, 'del')).toEqual(['b-dell', 'b-dell-pro']);
    expect(findMatchingBrandIds(brands, 'dell')).toEqual(['b-dell']);
    expect(findMatchingBrandIds(brands, 'sam')).toEqual(['b-samsung']);
    expect(findMatchingBrandIds(brands, 'zzznone')).toEqual([]);
    expect(findMatchingBrandIds(brands, '*,()%\\')).toEqual([]);
  });
});
