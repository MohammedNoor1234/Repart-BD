import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  writeAuditLog: vi.fn(),
  writeUserNotification: vi.fn(),
  getServerAuthContext: vi.fn(),
  getVerifiedStaffContext: vi.fn(),
  createServerSupabaseClient: vi.fn(),
  revalidatePath: vi.fn(),
}));

vi.mock('next/cache', () => ({ revalidatePath: mocks.revalidatePath }));
vi.mock('@/lib/supabase/config', () => ({
  isSupabaseConfigured: () => true,
  isServiceRoleConfigured: () => true,
}));
vi.mock('@/lib/server/audit', () => ({ writeAuditLog: mocks.writeAuditLog }));
vi.mock('@/lib/server/notifications', () => ({
  writeUserNotification: mocks.writeUserNotification,
}));
vi.mock('@/lib/auth/session', () => ({
  getServerAuthContext: mocks.getServerAuthContext,
}));
vi.mock('@/lib/auth/staff', () => ({
  getVerifiedStaffContext: mocks.getVerifiedStaffContext,
}));
vi.mock('@/lib/supabase/server', () => ({
  createServerSupabaseClient: mocks.createServerSupabaseClient,
}));

import { decideRefundAction } from '../actions';
import { calculateRemainingBalanceForDecision } from '../validation';

const REFUND_ID = '11111111-1111-4111-8111-111111111111';
const SIBLING_A = '22222222-2222-4222-8222-222222222222';
const SIBLING_B = '33333333-3333-4333-8333-333333333333';
const SIBLING_C = '44444444-4444-4444-8444-444444444444';
const ORDER_ID = '55555555-5555-4555-8555-555555555555';
const ADMIN_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const USER_ID = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';

function makeForm(entries: Record<string, string>): FormData {
  const fd = new FormData();
  for (const [k, v] of Object.entries(entries)) fd.set(k, v);
  return fd;
}

function makeSupabase(refundRow: unknown) {
  const updateSpy = vi.fn();
  const client = {
    from() {
      const chain: Record<string, unknown> = {
        select: () => chain,
        eq: () => chain,
        maybeSingle: () => Promise.resolve({ data: refundRow, error: null }),
        update: (payload: unknown) => {
          updateSpy(payload);
          return { eq: () => Promise.resolve({ error: null }) };
        },
      };
      return chain;
    },
  };
  return { client, updateSpy };
}

describe('decideRefundAction — approval balance validation', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.writeAuditLog.mockResolvedValue(undefined);
    mocks.writeUserNotification.mockResolvedValue(undefined);
    mocks.getServerAuthContext.mockResolvedValue({
      userId: ADMIN_ID,
      isAdmin: true,
      isStaff: true,
    });
  });

  it('excludes current refund and counts only approved, return_in_progress, refund_processing, and refunded siblings', () => {
    const res = calculateRemainingBalanceForDecision(
      [
        { amountBdt: 5000, status: 'paid' },
        { amountBdt: 1000, status: 'pending' },
      ],
      [
        { id: REFUND_ID, status: 'requested', requestedAmountBdt: 1500, approvedAmountBdt: null },
        { id: SIBLING_A, status: 'approved', requestedAmountBdt: 1200, approvedAmountBdt: 1000 },
        { id: SIBLING_B, status: 'refund_processing', requestedAmountBdt: 800, approvedAmountBdt: null },
        { id: SIBLING_C, status: 'refunded', requestedAmountBdt: 700, approvedAmountBdt: 700 },
        { id: '66666666-6666-4666-8666-666666666666', status: 'requested', requestedAmountBdt: 4000, approvedAmountBdt: null },
        { id: '77777777-7777-4777-8777-777777777777', status: 'rejected', requestedAmountBdt: 900, approvedAmountBdt: null },
      ],
      REFUND_ID
    );
    expect(res).toEqual({
      paidTotalBdt: 5000,
      committedRefundsBdt: 2500,
      remainingBdt: 2500,
    });
  });

  it('rejects approval when approvedAmountBdt exceeds remaining balance after existing approved/processing/completed refunds', async () => {
    const { client, updateSpy } = makeSupabase({
      id: REFUND_ID,
      order_id: ORDER_ID,
      requested_by: USER_ID,
      status: 'requested',
      eligible_max_bdt: 3000,
      requested_amount_bdt: 1500,
      orders: {
        order_number: 'RPO-261228-TEST',
        payments: [{ amount_bdt: 3000, status: 'paid' }],
        refunds: [
          { id: REFUND_ID, status: 'requested', requested_amount_bdt: 1500, approved_amount_bdt: null },
          { id: SIBLING_A, status: 'approved', requested_amount_bdt: 1000, approved_amount_bdt: 1000 },
          { id: SIBLING_B, status: 'refund_processing', requested_amount_bdt: 800, approved_amount_bdt: 800 },
        ],
      },
    });
    mocks.createServerSupabaseClient.mockResolvedValue(client);

    const res = await decideRefundAction(
      { status: 'idle' },
      makeForm({
        refundId: REFUND_ID,
        status: 'approved',
        approvedAmountBdt: '1500',
        shippingResponsibility: 'business',
      })
    );

    expect(res.status).toBe('error');
    expect(res.message).toMatch(/cannot exceed eligible paid amount/i);
    expect(updateSpy).not.toHaveBeenCalled();
    expect(mocks.writeAuditLog).not.toHaveBeenCalled();
  });

  it('uses requested_amount_bdt when approvedAmountBdt is omitted and blocks unpaid order approvals', async () => {
    const { client, updateSpy } = makeSupabase({
      id: REFUND_ID,
      order_id: ORDER_ID,
      requested_by: USER_ID,
      status: 'requested',
      eligible_max_bdt: 0,
      requested_amount_bdt: 1200,
      orders: {
        order_number: 'RPO-261228-UNPD',
        payments: [{ amount_bdt: 1200, status: 'pending' }],
        refunds: [
          { id: REFUND_ID, status: 'requested', requested_amount_bdt: 1200, approved_amount_bdt: null },
        ],
      },
    });
    mocks.createServerSupabaseClient.mockResolvedValue(client);

    const res = await decideRefundAction(
      { status: 'idle' },
      makeForm({
        refundId: REFUND_ID,
        status: 'approved',
        approvedAmountBdt: '',
        shippingResponsibility: 'business',
      })
    );

    expect(res.status).toBe('error');
    expect(res.message).toMatch(/no verified paid payment/i);
    expect(updateSpy).not.toHaveBeenCalled();
  });

  it('allows approving within remaining balance even when another unapproved duplicate request exists', async () => {
    const { client, updateSpy } = makeSupabase({
      id: REFUND_ID,
      order_id: ORDER_ID,
      requested_by: USER_ID,
      status: 'requested',
      eligible_max_bdt: 3000,
      requested_amount_bdt: 1200,
      orders: {
        order_number: 'RPO-261228-OKAY',
        payments: [{ amount_bdt: 3000, status: 'paid' }],
        refunds: [
          { id: REFUND_ID, status: 'requested', requested_amount_bdt: 1200, approved_amount_bdt: null },
          { id: SIBLING_A, status: 'refunded', requested_amount_bdt: 1800, approved_amount_bdt: 1800 },
          { id: SIBLING_B, status: 'requested', requested_amount_bdt: 2000, approved_amount_bdt: null },
        ],
      },
    });
    mocks.createServerSupabaseClient.mockResolvedValue(client);

    const res = await decideRefundAction(
      { status: 'idle' },
      makeForm({
        refundId: REFUND_ID,
        status: 'approved',
        approvedAmountBdt: '1200',
        shippingResponsibility: 'business',
      })
    );

    expect(res.status).toBe('success');
    expect(updateSpy).toHaveBeenCalledTimes(1);
    expect(mocks.writeAuditLog).toHaveBeenCalledTimes(1);
  });

  it('still allows rejecting a refund on an unpaid order', async () => {
    const { client, updateSpy } = makeSupabase({
      id: REFUND_ID,
      order_id: ORDER_ID,
      requested_by: USER_ID,
      status: 'requested',
      eligible_max_bdt: 0,
      requested_amount_bdt: 500,
      orders: {
        order_number: 'RPO-261228-REJ',
        payments: [{ amount_bdt: 500, status: 'pending' }],
        refunds: [
          { id: REFUND_ID, status: 'requested', requested_amount_bdt: 500, approved_amount_bdt: null },
        ],
      },
    });
    mocks.createServerSupabaseClient.mockResolvedValue(client);

    const res = await decideRefundAction(
      { status: 'idle' },
      makeForm({
        refundId: REFUND_ID,
        status: 'rejected',
        approvedAmountBdt: '',
        shippingResponsibility: 'customer',
        adminNotes: 'Unpaid COD order.',
      })
    );

    expect(res.status).toBe('success');
    expect(updateSpy).toHaveBeenCalledTimes(1);
    const auditPayload = mocks.writeAuditLog.mock.calls[0][0];
    expect(auditPayload.newValues.has_admin_notes).toBe(true);
    expect(JSON.stringify(auditPayload)).not.toContain('Unpaid COD order.');
  });

  it('blocks non-admin users before reading or mutating refunds', async () => {
    mocks.getServerAuthContext.mockResolvedValueOnce({
      userId: USER_ID,
      isAdmin: false,
      isStaff: true,
    });

    const res = await decideRefundAction(
      { status: 'idle' },
      makeForm({
        refundId: REFUND_ID,
        status: 'approved',
        approvedAmountBdt: '100',
        shippingResponsibility: 'business',
      })
    );

    expect(res.status).toBe('error');
    expect(mocks.createServerSupabaseClient).not.toHaveBeenCalled();
  });
});
