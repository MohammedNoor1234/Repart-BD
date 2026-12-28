import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  configured: true,
  auth: {
    userId: null as string | null,
    isAdmin: false,
    isStaff: false,
  },
  staff: null as { userId: string; isAdmin: boolean } | null,
  from: vi.fn(),
  writeAuditLog: vi.fn(),
  writeUserNotification: vi.fn(),
  revalidatePath: vi.fn(),
}));

vi.mock('next/cache', () => ({
  revalidatePath: mocks.revalidatePath,
  unstable_noStore: vi.fn(),
}));

vi.mock('@/lib/supabase/config', () => ({
  isSupabaseConfigured: () => mocks.configured,
}));

vi.mock('@/lib/auth/session', () => ({
  getServerAuthContext: async () => mocks.auth,
}));

vi.mock('@/lib/auth/staff', () => ({
  getVerifiedStaffContext: async () => mocks.staff,
}));

vi.mock('@/lib/supabase/server', () => ({
  createServerSupabaseClient: async () => ({
    from: mocks.from,
  }),
}));

vi.mock('@/lib/server/audit', () => ({
  writeAuditLog: mocks.writeAuditLog,
}));

vi.mock('@/lib/server/notifications', () => ({
  writeUserNotification: mocks.writeUserNotification,
}));

import {
  submitContactMessageAction,
  submitPartRequestAction,
  updateContactMessageAction,
  updatePartRequestAction,
} from '@/lib/support/actions';
import {
  getAdminContactMessages,
  getAdminPartRequests,
  getCustomerPartRequests,
} from '@/lib/support/queries';
import {
  submitContactMessageSchema,
  submitPartRequestSchema,
} from '@/lib/support/validation';

function makeFormData(entries: Record<string, string>) {
  const fd = new FormData();
  for (const [k, v] of Object.entries(entries)) fd.append(k, v);
  return fd;
}

describe('Support validation schemas', () => {
  it('validates Bangladeshi phone numbers and rejects invalid contact inputs', () => {
    expect(
      submitContactMessageSchema.safeParse({
        name: 'Ayesha Rahman',
        email: 'ayesha@example.com',
        phone: '01712345678',
        subject: 'Buyback inquiry',
        message: 'Can I sell a Dell Latitude laptop with a cracked screen?',
      }).success
    ).toBe(true);

    expect(
      submitContactMessageSchema.safeParse({
        name: 'Ayesha',
        email: 'bad-email',
        phone: '12345',
        subject: 'Hi',
        message: 'Short',
      }).success
    ).toBe(false);
  });

  it('rejects negative budgets and invalid quantities on part requests', () => {
    expect(
      submitPartRequestSchema.safeParse({
        partName: '14-inch FHD IPS Panel',
        categoryName: 'Displays',
        brandModel: 'Dell Latitude 5400',
        quantity: 1,
        maxBudgetBdt: -100,
        contactName: 'Tariq Hasan',
        contactPhone: '01812345678',
      }).success
    ).toBe(false);

    expect(
      submitPartRequestSchema.safeParse({
        partName: '14-inch FHD IPS Panel',
        categoryName: 'Displays',
        brandModel: 'Dell Latitude 5400',
        quantity: 2,
        maxBudgetBdt: 4500,
        contactName: 'Tariq Hasan',
        contactPhone: '01812345678',
        contactEmail: '',
      }).success
    ).toBe(true);
  });
});

describe('Support server actions & queries', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.configured = true;
    mocks.auth = { userId: null, isAdmin: false, isStaff: false };
    mocks.staff = null;
  });

  it('forces status=new and empty admin_notes on public contact submissions without calling .select()', async () => {
    const insertSpy = vi.fn().mockResolvedValue({ error: null });
    mocks.from.mockReturnValue({ insert: insertSpy });

    const res = await submitContactMessageAction(
      { status: 'idle' },
      makeFormData({
        name: 'Guest User',
        email: 'guest@example.com',
        phone: '01700000001',
        subject: 'Pickup timing',
        message: 'What are your Dhaka hub pickup hours on Thursday?',
        status: 'replied',
        adminNotes: 'Forged note',
      })
    );

    expect(res.status).toBe('success');
    expect(insertSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        status: 'new',
        admin_notes: '',
      })
    );
  });

  it('forces status=submitted, admin_notes="", and user_id=null for guest part requests', async () => {
    const insertSpy = vi.fn().mockResolvedValue({ error: null });
    mocks.from.mockReturnValue({ insert: insertSpy });

    const res = await submitPartRequestAction(
      { status: 'idle' },
      makeFormData({
        partName: 'ThinkPad T480 Battery',
        categoryName: 'Batteries',
        brandModel: 'Lenovo ThinkPad T480',
        quantity: '1',
        maxBudgetBdt: '3000',
        contactName: 'Guest Buyer',
        contactPhone: '01911223344',
        userId: 'forged-user-id',
        status: 'fulfilled',
        adminNotes: 'Forged internal note',
      })
    );

    expect(res.status).toBe('success');
    expect(insertSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        user_id: null,
        status: 'submitted',
        admin_notes: '',
      })
    );
  });

  it('derives user_id from server session for authenticated part requests', async () => {
    mocks.auth = { userId: 'cust-123', isAdmin: false, isStaff: false };
    const insertSpy = vi.fn().mockResolvedValue({ error: null });
    mocks.from.mockReturnValue({ insert: insertSpy });

    const res = await submitPartRequestAction(
      { status: 'idle' },
      makeFormData({
        partName: 'Dell USB-C DC Jack',
        categoryName: 'Charging Ports',
        brandModel: 'Dell XPS 13 9380',
        quantity: '1',
        maxBudgetBdt: '',
        contactName: 'Customer One',
        contactPhone: '01711223344',
        userId: 'other-customer-id',
      })
    );

    expect(res.status).toBe('success');
    expect(insertSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        user_id: 'cust-123',
        max_budget_bdt: null,
        status: 'submitted',
        admin_notes: '',
      })
    );
  });

  it('explicitly omits admin_notes from getCustomerPartRequests projection', async () => {
    const limitMock = vi.fn().mockResolvedValue({ data: [], error: null });
    const orderMock = vi.fn().mockReturnValue({ limit: limitMock });
    const eqMock = vi.fn().mockReturnValue({ order: orderMock });
    const selectMock = vi.fn().mockReturnValue({ eq: eqMock });
    mocks.from.mockReturnValue({ select: selectMock });

    const res = await getCustomerPartRequests('cust-123');
    expect(res.error).toBeNull();
    expect(selectMock).toHaveBeenCalledTimes(1);
    const selectedCols = String(selectMock.mock.calls[0][0]);
    expect(selectedCols).not.toContain('admin_notes');
    expect(eqMock).toHaveBeenCalledWith('user_id', 'cust-123');
  });

  it('blocks non-staff callers from reading admin support queues or mutating items', async () => {
    mocks.staff = null;

    const msgQuery = await getAdminContactMessages({});
    expect(msgQuery.error).toMatch(/unauthorized/i);

    const prQuery = await getAdminPartRequests({});
    expect(prQuery.error).toMatch(/unauthorized/i);

    const msgUpdate = await updateContactMessageAction(
      { status: 'idle' },
      makeFormData({
        messageId: '11111111-1111-4111-8111-111111111111',
        status: 'replied',
      })
    );
    expect(msgUpdate.status).toBe('error');
    expect(msgUpdate.message).toMatch(/unauthorized/i);

    const prUpdate = await updatePartRequestAction(
      { status: 'idle' },
      makeFormData({
        requestId: '22222222-2222-4222-8222-222222222222',
        status: 'quoted',
      })
    );
    expect(prUpdate.status).toBe('error');
    expect(prUpdate.message).toMatch(/unauthorized/i);
    expect(mocks.from).not.toHaveBeenCalled();
  });

  it('writes audit log and notifies linked customer only when part request status changes', async () => {
    mocks.staff = { userId: 'staff-1', isAdmin: false };
    const maybeSingleMock = vi.fn().mockResolvedValue({
      data: {
        id: '22222222-2222-4222-8222-222222222222',
        user_id: 'cust-9',
        part_name: 'Acer Nitro Fan',
        status: 'submitted',
      },
      error: null,
    });
    const eqUpdateMock = vi.fn().mockResolvedValue({ error: null });
    mocks.from.mockReturnValue({
      select: () => ({ eq: () => ({ maybeSingle: maybeSingleMock }) }),
      update: () => ({ eq: eqUpdateMock }),
    });

    const res = await updatePartRequestAction(
      { status: 'idle' },
      makeFormData({
        requestId: '22222222-2222-4222-8222-222222222222',
        status: 'sourcing',
        adminNotes: 'Checking Mirpur partner stock',
      })
    );

    expect(res.status).toBe('success');
    expect(mocks.writeAuditLog).toHaveBeenCalledWith(
      expect.objectContaining({
        actorId: 'staff-1',
        action: 'part_request_updated',
        entityType: 'part_request',
        entityId: '22222222-2222-4222-8222-222222222222',
        newValues: { status: 'sourcing', has_admin_notes: true },
      })
    );
    expect(mocks.writeUserNotification).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: 'cust-9',
        eventType: 'part_request_updated',
        entityType: 'part_request',
        entityId: '22222222-2222-4222-8222-222222222222',
      })
    );

    // Guest request should NOT notify anyone
    vi.clearAllMocks();
    maybeSingleMock.mockResolvedValue({
      data: {
        id: '33333333-3333-4333-8333-333333333333',
        user_id: null,
        part_name: 'USB Board',
        status: 'submitted',
      },
      error: null,
    });

    const guestRes = await updatePartRequestAction(
      { status: 'idle' },
      makeFormData({
        requestId: '33333333-3333-4333-8333-333333333333',
        status: 'quoted',
        adminNotes: 'Called phone',
      })
    );
    expect(guestRes.status).toBe('success');
    expect(mocks.writeAuditLog).toHaveBeenCalledTimes(1);
    expect(mocks.writeUserNotification).not.toHaveBeenCalled();
  });
});
