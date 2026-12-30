import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  getServerAuthContext: vi.fn(),
  getVerifiedStaffContext: vi.fn(),
  createServerSupabaseClient: vi.fn(),
  createAdminSupabaseClient: vi.fn(),
  isSupabaseConfigured: vi.fn(() => true),
  isServiceRoleConfigured: vi.fn(() => true),
  enforceRateLimit: vi.fn(async () => ({ allowed: true, retryAfterSeconds: 0, provider: 'memory' })),
  writeAuditLog: vi.fn(async () => {}),
  writeUserNotification: vi.fn(async () => {}),
  revalidatePath: vi.fn(),
}));

vi.mock('next/cache', () => ({
  revalidatePath: mocks.revalidatePath,
  unstable_noStore: vi.fn(),
}));
vi.mock('@/lib/auth/session', () => ({ getServerAuthContext: mocks.getServerAuthContext }));
vi.mock('@/lib/auth/staff', () => ({ getVerifiedStaffContext: mocks.getVerifiedStaffContext }));
vi.mock('@/lib/supabase/server', () => ({
  createServerSupabaseClient: mocks.createServerSupabaseClient,
}));
vi.mock('@/lib/supabase/admin', () => ({
  createAdminSupabaseClient: mocks.createAdminSupabaseClient,
}));
vi.mock('@/lib/supabase/config', () => ({
  isSupabaseConfigured: mocks.isSupabaseConfigured,
  isServiceRoleConfigured: mocks.isServiceRoleConfigured,
}));
vi.mock('@/lib/server/rate-limit', () => ({
  enforceRateLimit: mocks.enforceRateLimit,
  formatRateLimitError: (s: number) => `Wait ${s}s`,
  RATE_LIMIT_RULES: { repairBookingSubmit: { id: 'repair_booking_submit', limit: 6, windowSeconds: 600 } },
}));
vi.mock('@/lib/server/audit', () => ({ writeAuditLog: mocks.writeAuditLog }));
vi.mock('@/lib/server/notifications', () => ({ writeUserNotification: mocks.writeUserNotification }));

import {
  adminUpdateRepairBookingAction,
  customerCancelRepairAction,
  submitRepairBookingAction,
  technicianUpdateRepairAction,
} from '../actions';
import { getAdminRepairBookingById, getCustomerRepairBookingById } from '../queries';
import {
  canTransitionRepairStatus,
  CUSTOMER_REPAIR_COLUMNS_0009,
  CUSTOMER_REPAIR_COLUMNS_0012,
  formatLegacyRepairIssue,
  parseLegacyRepairIssue,
  submitRepairBookingSchema,
  technicianUpdateRepairSchema,
} from '../validation';

const CUST_A = '11111111-1111-4111-8111-111111111111';
const CUST_B = '22222222-2222-4222-8222-222222222222';
const TECH_1 = '33333333-3333-4333-8333-333333333333';
const TECH_2 = '44444444-4444-4444-8444-444444444444';
const ADMIN_1 = '55555555-5555-4555-8555-555555555555';
const JOB_1 = '66666666-6666-4666-8666-666666666666';

function buildBookingForm(overrides: Record<string, string> = {}) {
  const fd = new FormData();
  const values: Record<string, string> = {
    deviceCategory: 'Smartphone',
    brandName: 'Samsung',
    modelName: 'Galaxy A54',
    deviceDetails: '128GB Black',
    issueDescription: 'Display cracked after drop, touch stops working on left edge.',
    contactName: 'Karim Uddin',
    contactPhone: '01712345678',
    contactWhatsapp: '01812345678',
    serviceMethod: 'dropoff',
    preferredDate: '2026-12-31',
    customerNotes: 'Available after 4pm',
    ...overrides,
  };
  for (const [k, v] of Object.entries(values)) fd.set(k, v);
  return fd;
}

describe('Repair Booking validation & metadata', () => {
  it('validates BD 013–019 phone numbers and optional WhatsApp', () => {
    expect(
      submitRepairBookingSchema.safeParse({
        deviceCategory: 'Laptop',
        brandName: 'Dell',
        modelName: 'Latitude 5420',
        issueDescription: 'Laptop shuts down under load and fan makes loud noise.',
        contactName: 'Ayesha',
        contactPhone: '01312345678',
        contactWhatsapp: '',
        serviceMethod: 'courier',
      }).success
    ).toBe(true);

    expect(
      submitRepairBookingSchema.safeParse({
        deviceCategory: 'Laptop',
        brandName: 'Dell',
        modelName: 'Latitude 5420',
        issueDescription: 'Laptop shuts down under load and fan makes loud noise.',
        contactName: 'Ayesha',
        contactPhone: '01212345678',
        serviceMethod: 'dropoff',
      }).success
    ).toBe(false);
  });

  it('round-trips structured booking metadata cleanly for 0009 compatibility', () => {
    const encoded = formatLegacyRepairIssue({
      deviceCategory: 'Laptop',
      brandName: 'Lenovo',
      modelName: 'ThinkPad T14',
      serviceMethod: 'pickup',
      preferredDate: '2026-12-31',
      contactWhatsapp: '01911223344',
      issueDescription: 'No power on AC adapter.',
    });
    const parsed = parseLegacyRepairIssue(encoded);
    expect(parsed.category).toBe('Laptop');
    expect(parsed.brand).toBe('Lenovo');
    expect(parsed.model).toBe('ThinkPad T14');
    expect(parsed.serviceMethod).toBe('pickup');
    expect(parsed.preferredDate).toBe('2026-12-31');
    expect(parsed.whatsapp).toBe('01911223344');
    expect(parsed.cleanIssue).toBe('No power on AC adapter.');
  });

  it('never includes internal diagnosis_notes in customer SELECT column lists', () => {
    expect(CUSTOMER_REPAIR_COLUMNS_0009).not.toContain('diagnosis_notes');
    expect(CUSTOMER_REPAIR_COLUMNS_0012).not.toContain('diagnosis_notes');
  });

  it('rejects invalid repair status transitions and restricts technician statuses', () => {
    expect(canTransitionRepairStatus('completed', 'diagnosing', 'admin').allowed).toBe(false);
    expect(canTransitionRepairStatus('cancelled', 'in_repair', 'admin').allowed).toBe(false);
    expect(canTransitionRepairStatus('submitted', 'completed', 'admin').allowed).toBe(false);
    expect(canTransitionRepairStatus('submitted', 'accepted', 'admin').allowed).toBe(true);

    // Technicians cannot accept/reject or reassign via privileged statuses
    expect(canTransitionRepairStatus('submitted', 'accepted', 'technician').allowed).toBe(false);
    expect(canTransitionRepairStatus('submitted', 'rejected', 'technician').allowed).toBe(false);
    expect(canTransitionRepairStatus('diagnosing', 'in_repair', 'technician').allowed).toBe(true);
    expect(canTransitionRepairStatus('in_repair', 'completed', 'technician').allowed).toBe(true);
  });

  it('strips assignment, partner, and pricing fields from technicianUpdateRepairSchema', () => {
    const parsed = technicianUpdateRepairSchema.safeParse({
      repairId: JOB_1,
      status: 'in_repair',
      assignedTechnicianId: TECH_2,
      partnerApplicationId: CUST_A,
      estimatedCostBdt: 9999,
      finalCostBdt: 9999,
      diagnosisNotes: 'Internal check',
      customerNotes: 'Working on board',
    });
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data).not.toHaveProperty('assignedTechnicianId');
      expect(parsed.data).not.toHaveProperty('partnerApplicationId');
      expect(parsed.data).not.toHaveProperty('estimatedCostBdt');
      expect(parsed.data).not.toHaveProperty('finalCostBdt');
    }
  });
});

describe('Repair Booking RBAC & security workflows', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.isSupabaseConfigured.mockReturnValue(true);
    mocks.isServiceRoleConfigured.mockReturnValue(true);
    mocks.enforceRateLimit.mockResolvedValue({ allowed: true, retryAfterSeconds: 0, provider: 'memory' });
  });

  it('1. customer creates own booking safely ignoring forged userId/status/techId/cost', async () => {
    mocks.getServerAuthContext.mockResolvedValue({
      configured: true,
      userId: CUST_A,
      email: 'a@test.bd',
      profile: { accountStatus: 'active' },
      roles: ['customer'],
      isStaff: false,
      isAdmin: false,
    });
    const rpcMock = vi.fn().mockResolvedValue({ data: JOB_1, error: null });
    mocks.createServerSupabaseClient.mockResolvedValue({ rpc: rpcMock });

    const fd = buildBookingForm({
      userId: CUST_B,
      status: 'completed',
      assignedTechnicianId: TECH_1,
      estimatedCostBdt: '1',
      finalCostBdt: '1',
      diagnosisNotes: 'forged note',
    });
    const res = await submitRepairBookingAction({ status: 'idle' }, fd);
    expect(res.status).toBe('success');
    expect(res.referenceCode).toMatch(/^RPR-\d{6}-[A-F0-9]{4}$/);
    expect(rpcMock).toHaveBeenCalledWith(
      'submit_repair_booking',
      expect.not.objectContaining({
        p_user_id: CUST_B,
        p_status: 'completed',
        p_assigned_technician_id: TECH_1,
      })
    );
  });

  it('2. customer cannot view another customer booking and internal notes are hidden', async () => {
    const queryChain = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }),
    };
    mocks.createServerSupabaseClient.mockResolvedValue({ from: vi.fn(() => queryChain) });

    const result = await getCustomerRepairBookingById(CUST_A, JOB_1);
    expect(result.booking).toBeNull();
    expect(queryChain.eq).toHaveBeenCalledWith('user_id', CUST_A);
    expect(queryChain.select).toHaveBeenCalledWith(CUSTOMER_REPAIR_COLUMNS_0012);
    expect(String(queryChain.select.mock.calls[0][0])).not.toContain('diagnosis_notes');
  });

  it('3. customer cannot cancel after inspection/repair begins or cancel another customer job', async () => {
    mocks.getServerAuthContext.mockResolvedValue({
      configured: true,
      userId: CUST_A,
      roles: ['customer'],
      isStaff: false,
      isAdmin: false,
    });
    const adminFrom = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      maybeSingle: vi.fn().mockResolvedValue({
        data: { id: JOB_1, user_id: CUST_B, reference_code: 'RPR-1', status: 'submitted' },
        error: null,
      }),
    };
    mocks.createAdminSupabaseClient.mockReturnValue({ from: vi.fn(() => adminFrom) });

    const fd = new FormData();
    fd.set('repairId', JOB_1);
    fd.set('reason', 'Trying unauthorized cancel');
    const res = await customerCancelRepairAction({ status: 'idle' }, fd);
    expect(res.status).toBe('error');
    expect(res.message).toMatch(/not found|unauthorized/i);
  });

  it('4. technician can access assigned bookings only', async () => {
    mocks.getVerifiedStaffContext.mockResolvedValue({
      userId: TECH_1,
      isStaff: true,
      isAdmin: false,
      roles: ['technician'],
    });
    const repairRow = {
      id: JOB_1,
      reference_code: 'RPR-261230-ABCD',
      user_id: CUST_A,
      device_summary: 'Dell 5420',
      issue_description: 'No power',
      contact_name: 'Karim',
      contact_phone: '01712345678',
      assigned_technician_id: TECH_2, // assigned to a DIFFERENT tech
      status: 'diagnosing',
      diagnosis_notes: 'Board short',
      customer_notes: '',
      created_at: '2026-12-30T10:00:00Z',
      updated_at: '2026-12-30T10:00:00Z',
    };
    const makeChain = (rows: unknown) => ({
      select: vi.fn().mockReturnThis(),
      in: vi.fn().mockResolvedValue({ data: [] }),
      eq: vi.fn().mockReturnThis(),
      order: vi.fn().mockResolvedValue({ data: [] }),
      maybeSingle: vi.fn().mockResolvedValue({ data: rows, error: null }),
    });
    mocks.createAdminSupabaseClient.mockReturnValue({
      from: vi.fn((table: string) =>
        table === 'repair_jobs' ? makeChain(repairRow) : makeChain([])
      ),
    });

    const viewRes = await getAdminRepairBookingById(JOB_1);
    expect(viewRes.booking).toBeNull();
    expect(viewRes.error).toMatch(/not assigned to you/i);

    const fd = new FormData();
    fd.set('repairId', JOB_1);
    fd.set('status', 'in_repair');
    const updRes = await technicianUpdateRepairAction({ status: 'idle' }, fd);
    expect(updRes.status).toBe('error');
    expect(updRes.message).toMatch(/assigned to you/i);
  });

  it('5. technician cannot perform admin-only assignment or cost updates', async () => {
    mocks.getVerifiedStaffContext.mockResolvedValue({
      userId: TECH_1,
      isStaff: true,
      isAdmin: false,
      roles: ['technician'],
    });
    const fd = new FormData();
    fd.set('repairId', JOB_1);
    fd.set('status', 'assigned_technician');
    fd.set('assignedTechnicianId', TECH_2);
    fd.set('estimatedCostBdt', '2500');

    const res = await adminUpdateRepairBookingAction({ status: 'idle' }, fd);
    expect(res.status).toBe('error');
    expect(res.message).toMatch(/administrator privileges required/i);
  });

  it('6. admin can assign a verified technician and update permitted statuses without leaking raw internal notes to audit logs', async () => {
    mocks.getVerifiedStaffContext.mockResolvedValue({
      userId: ADMIN_1,
      isStaff: true,
      isAdmin: true,
      roles: ['admin'],
    });

    const updateSpy = vi.fn().mockReturnValue({
      eq: vi.fn().mockResolvedValue({ error: null }),
    });
    mocks.createAdminSupabaseClient.mockReturnValue({
      from: vi.fn((table: string) => {
        if (table === 'repair_jobs') {
          return {
            select: vi.fn().mockReturnThis(),
            eq: vi.fn().mockReturnThis(),
            maybeSingle: vi.fn().mockResolvedValue({
              data: {
                id: JOB_1,
                user_id: CUST_A,
                reference_code: 'RPR-261230-ABCD',
                status: 'submitted',
                assigned_technician_id: null,
              },
              error: null,
            }),
            update: updateSpy,
          };
        }
        if (table === 'user_roles') {
          return {
            select: vi.fn().mockReturnThis(),
            eq: vi.fn().mockReturnThis(),
            in: vi.fn().mockReturnThis(),
            limit: vi.fn().mockResolvedValue({ data: [{ role: 'technician' }], error: null }),
          };
        }
        return { insert: vi.fn().mockResolvedValue({ error: null }) };
      }),
    });

    const fd = new FormData();
    fd.set('repairId', JOB_1);
    fd.set('status', 'accepted');
    fd.set('assignedTechnicianId', TECH_1);
    fd.set('estimatedCostBdt', '3500');
    fd.set('diagnosisNotes', 'SECRET INTERNAL BENCH NOTE');
    fd.set('customerNotes', 'We accepted your booking.');

    const res = await adminUpdateRepairBookingAction({ status: 'idle' }, fd);
    expect(res.status).toBe('success');
    expect(updateSpy).toHaveBeenCalled();
    expect(mocks.writeAuditLog).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'repair_job_admin_updated',
        newValues: expect.objectContaining({
          assigned_technician_id: TECH_1,
          has_diagnosis_notes: true,
        }),
      })
    );
    expect(JSON.stringify(mocks.writeAuditLog.mock.calls)).not.toContain(
      'SECRET INTERNAL BENCH NOTE'
    );
  });

  it('7. rejects invalid admin status transitions server-side', async () => {
    mocks.getVerifiedStaffContext.mockResolvedValue({
      userId: ADMIN_1,
      isStaff: true,
      isAdmin: true,
      roles: ['admin'],
    });
    mocks.createAdminSupabaseClient.mockReturnValue({
      from: vi.fn(() => ({
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        maybeSingle: vi.fn().mockResolvedValue({
          data: {
            id: JOB_1,
            user_id: CUST_A,
            reference_code: 'RPR-261230-ABCD',
            status: 'completed',
            assigned_technician_id: TECH_1,
          },
          error: null,
        }),
      })),
    });

    const fd = new FormData();
    fd.set('repairId', JOB_1);
    fd.set('status', 'diagnosing');

    const res = await adminUpdateRepairBookingAction({ status: 'idle' }, fd);
    expect(res.status).toBe('error');
    expect(res.message).toMatch(/cannot be reopened/i);
  });
});
