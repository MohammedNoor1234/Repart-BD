import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  configured: true,
  auth: {
    userId: null as string | null,
    isAdmin: false,
    isStaff: false,
  },
  from: vi.fn(),
  writeAuditLog: vi.fn(),
  revalidatePath: vi.fn(),
}));

vi.mock('next/cache', () => ({
  revalidatePath: mocks.revalidatePath,
  unstable_noStore: vi.fn(),
  unstable_cache: (fn: unknown) => fn,
}));

vi.mock('@/lib/supabase/config', () => ({
  isSupabaseConfigured: () => mocks.configured,
}));

vi.mock('@/lib/auth/session', () => ({
  getServerAuthContext: async () => mocks.auth,
}));

vi.mock('@/lib/supabase/server', () => ({
  createServerSupabaseClient: async () => ({
    from: mocks.from,
  }),
}));

vi.mock('@/lib/server/audit', () => ({
  writeAuditLog: mocks.writeAuditLog,
}));

import {
  createFaqAction,
  deleteFaqAction,
  updateBrandSettingsAction,
  updateContentPageAction,
  updateFaqAction,
  updateShippingRulesAction,
} from '@/lib/cms/actions';
import { getAdminCmsData } from '@/lib/cms/queries';
import {
  brandSettingsSchema,
  contentPageSchema,
  faqSchema,
  sanitizeAuditJson,
  shippingRulesSchema,
} from '@/lib/cms/validation';

function makeFormData(entries: Record<string, string>) {
  const fd = new FormData();
  for (const [k, v] of Object.entries(entries)) fd.append(k, v);
  return fd;
}

describe('CMS validation and audit redaction', () => {
  it('validates FAQ, content page slug, brand settings, and rejects negative shipping fees', () => {
    expect(
      faqSchema.safeParse({
        category: 'Buyback',
        question: 'How long does inspection take?',
        answer: 'Usually within 24 to 48 business hours after Dhaka hub receipt.',
        sortOrder: 1,
        isPublished: true,
      }).success
    ).toBe(true);

    expect(
      contentPageSchema.safeParse({
        slug: 'INVALID SLUG!',
        title: 'Bad',
        bodyMarkdown: 'Some valid body content here.',
        isPublished: true,
      }).success
    ).toBe(false);

    expect(
      brandSettingsSchema.safeParse({
        name: 'RePart BD',
        tagline: 'Old Electronics. Useful Parts. Less Waste.',
        supportingMessage: 'Honest spare parts and device buyback across Bangladesh.',
        hubAddress: 'Mirpur-10, Dhaka',
        supportEmail: 'not-an-email',
        supportPhone: '+880 1700-000000',
        operatingHours: 'Sat-Thu 10am-7pm',
      }).success
    ).toBe(false);

    expect(
      shippingRulesSchema.safeParse({
        dhakaFlatBdt: -10,
        outsideDhakaFlatBdt: 130,
        freeShippingThresholdBdt: 5000,
      }).success
    ).toBe(false);
  });

  it('redacts sensitive keys recursively in sanitizeAuditJson while keeping safe fields', () => {
    const out = sanitizeAuditJson({
      status: 'received',
      sort_order: 2,
      imei: '351234567890123',
      serial_number: 'SN-XYZ',
      restricted_device_identifier: 'ID-99',
      admin_notes: 'Internal call',
      rejection_reason: 'Water damage',
      customer_phone: '01700000000',
      contact_email: 'user@example.com',
      shipping_address: 'House 5',
      api_token: 'tok-abc',
      password_hash: 'hash',
      secret_key: 'sec',
      nested: {
        email: 'nested@example.com',
        is_published: true,
      },
    });

    expect(out).toEqual({
      status: 'received',
      sort_order: 2,
      imei: '[redacted]',
      serial_number: '[redacted]',
      restricted_device_identifier: '[redacted]',
      admin_notes: '[redacted]',
      rejection_reason: '[redacted]',
      customer_phone: '[redacted]',
      contact_email: '[redacted]',
      shipping_address: '[redacted]',
      api_token: '[redacted]',
      password_hash: '[redacted]',
      secret_key: '[redacted]',
      nested: {
        email: '[redacted]',
        is_published: true,
      },
    });
    expect(sanitizeAuditJson(null)).toBeNull();
  });
});

describe('CMS admin-only access enforcement', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.configured = true;
  });

  it('blocks technicians and customers from getAdminCmsData without querying DB', async () => {
    mocks.auth = { userId: 'tech-1', isAdmin: false, isStaff: true };
    const techRes = await getAdminCmsData({});
    expect(techRes.authorized).toBe(false);
    expect(techRes.auditLogs).toEqual([]);
    expect(mocks.from).not.toHaveBeenCalled();

    mocks.auth = { userId: 'cust-1', isAdmin: false, isStaff: false };
    const custRes = await getAdminCmsData({});
    expect(custRes.authorized).toBe(false);
    expect(mocks.from).not.toHaveBeenCalled();
  });

  it('blocks technicians from all six CMS mutations', async () => {
    mocks.auth = { userId: 'tech-1', isAdmin: false, isStaff: true };
    const dummy = makeFormData({ id: '11111111-1111-4111-8111-111111111111' });

    for (const fn of [
      createFaqAction,
      updateFaqAction,
      deleteFaqAction,
      updateContentPageAction,
      updateBrandSettingsAction,
      updateShippingRulesAction,
    ]) {
      const res = await fn({ status: 'idle' }, dummy);
      expect(res.status).toBe('error');
      expect(res.message).toMatch(/administrator/i);
    }

    expect(mocks.from).not.toHaveBeenCalled();
  });

  it('allows admins to create an FAQ and writes an audit log entry', async () => {
    mocks.auth = { userId: 'admin-1', isAdmin: true, isStaff: true };
    const singleMock = vi.fn().mockResolvedValue({
      data: { id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa' },
      error: null,
    });
    const insertMock = vi.fn().mockReturnValue({
      select: () => ({ single: singleMock }),
    });
    mocks.from.mockReturnValue({ insert: insertMock });

    const res = await createFaqAction(
      { status: 'idle' },
      makeFormData({
        category: 'Warranty',
        question: 'Do tested parts include a check warranty?',
        answer: 'Yes, each tested part lists its exact check window on the product page.',
        sortOrder: '5',
        isPublished: 'on',
      })
    );

    expect(res.status).toBe('success');
    expect(mocks.writeAuditLog).toHaveBeenCalledWith(
      expect.objectContaining({
        actorId: 'admin-1',
        action: 'faq_created',
        entityType: 'faq',
        entityId: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
      })
    );
  });
});
