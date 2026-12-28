import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  writeAuditLog: vi.fn(),
  writeUserNotification: vi.fn(),
  getVerifiedStaffContext: vi.fn(),
  getServerAuthContext: vi.fn(),
  createServerSupabaseClient: vi.fn(),
  createAdminSupabaseClient: vi.fn(),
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
vi.mock('@/lib/auth/staff', () => ({
  getVerifiedStaffContext: mocks.getVerifiedStaffContext,
}));
vi.mock('@/lib/auth/session', () => ({
  getServerAuthContext: mocks.getServerAuthContext,
}));
vi.mock('@/lib/supabase/server', () => ({
  createServerSupabaseClient: mocks.createServerSupabaseClient,
}));
vi.mock('@/lib/supabase/admin', () => ({
  createAdminSupabaseClient: mocks.createAdminSupabaseClient,
}));

import {
  addRecoveredComponentAction,
  createQuotationAction,
  createRecoveryRecordAction,
  recordDeviceReceiptAction,
  respondToQuotationAction,
  saveDeviceInspectionAction,
  updateBuybackStatusAction,
} from '../actions';

const REQ_ID = '11111111-1111-4111-8111-111111111111';
const QUOTE_ID = '22222222-2222-4222-8222-222222222222';
const REC_ID = '33333333-3333-4333-8333-333333333333';
const COMP_ID = '44444444-4444-4444-8444-444444444444';
const STAFF_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const CUSTOMER_ID = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';

function makeForm(entries: Record<string, string>): FormData {
  const fd = new FormData();
  for (const [k, v] of Object.entries(entries)) fd.set(k, v);
  return fd;
}

function makeChain(tableResults: Record<string, { data?: unknown; error?: unknown }>) {
  return {
    from(table: string) {
      const res = tableResults[table] ?? { data: null, error: null };
      const chain: Record<string, unknown> = {
        select: () => chain,
        insert: () => chain,
        update: () => chain,
        upsert: () => Promise.resolve({ error: res.error ?? null }),
        eq: () => chain,
        maybeSingle: () => Promise.resolve({ data: res.data ?? null, error: res.error ?? null }),
        single: () => Promise.resolve({ data: res.data ?? null, error: res.error ?? null }),
        then: (resolve: (value: unknown) => unknown) =>
          Promise.resolve({ data: res.data ?? null, error: res.error ?? null }).then(resolve),
      };
      return chain;
    },
  };
}

describe('Buyback audit logging', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.writeAuditLog.mockResolvedValue(undefined);
    mocks.writeUserNotification.mockResolvedValue(undefined);
    mocks.getVerifiedStaffContext.mockResolvedValue({ userId: STAFF_ID, isStaff: true });
    mocks.getServerAuthContext.mockResolvedValue({
      userId: CUSTOMER_ID,
      isStaff: false,
      isAdmin: false,
    });
  });

  it('logs buyback_status_updated once without leaking private notes', async () => {
    mocks.createServerSupabaseClient.mockResolvedValue(
      makeChain({
        buyback_requests: {
          data: {
            id: REQ_ID,
            user_id: CUSTOMER_ID,
            status: 'submitted',
            reference_code: 'RPB-261228-ABCD',
          },
        },
      })
    );

    const res = await updateBuybackStatusAction(
      { status: 'idle' },
      makeForm({
        buybackRequestId: REQ_ID,
        toStatus: 'under_review',
        note: 'Called customer at private phone 01700000000',
      })
    );

    expect(res.status).toBe('success');
    expect(mocks.writeAuditLog).toHaveBeenCalledTimes(1);
    expect(mocks.writeAuditLog).toHaveBeenCalledWith({
      actorId: STAFF_ID,
      action: 'buyback_status_updated',
      entityType: 'buyback_request',
      entityId: REQ_ID,
      oldValues: { status: 'submitted' },
      newValues: {
        status: 'under_review',
        reference_code: 'RPB-261228-ABCD',
        has_note: true,
      },
    });
    expect(JSON.stringify(mocks.writeAuditLog.mock.calls[0][0])).not.toContain('01700000000');
  });

  it('logs buyback_receipt_recorded once even when transitioning to received, omitting tracking/collector strings', async () => {
    mocks.createServerSupabaseClient.mockResolvedValue(
      makeChain({
        buyback_requests: {
          data: {
            id: REQ_ID,
            user_id: CUSTOMER_ID,
            status: 'awaiting_shipment',
            reference_code: 'RPB-261228-ABCD',
          },
        },
      })
    );

    const res = await recordDeviceReceiptAction(
      { status: 'idle' },
      makeForm({
        buybackRequestId: REQ_ID,
        receiptMethod: 'courier',
        courierOrCollector: 'Private Rider Name',
        trackingReference: 'SECRET-TRK-999',
        packageCondition: 'Intact',
      })
    );

    expect(res.status).toBe('success');
    expect(mocks.writeAuditLog).toHaveBeenCalledTimes(1);
    const payload = mocks.writeAuditLog.mock.calls[0][0];
    expect(payload.action).toBe('buyback_receipt_recorded');
    expect(payload.newValues).toMatchObject({
      status: 'received',
      receipt_method: 'courier',
      package_condition: 'Intact',
      has_tracking_reference: true,
    });
    expect(JSON.stringify(payload)).not.toContain('SECRET-TRK-999');
    expect(JSON.stringify(payload)).not.toContain('Private Rider Name');
  });

  it('logs buyback_inspection_saved without IMEI/serial or private technician notes', async () => {
    mocks.createServerSupabaseClient.mockResolvedValue(
      makeChain({
        buyback_requests: {
          data: {
            id: REQ_ID,
            status: 'received',
            reference_code: 'RPB-261228-ABCD',
          },
        },
      })
    );

    const res = await saveDeviceInspectionAction(
      { status: 'idle' },
      makeForm({
        buybackRequestId: REQ_ID,
        receivedCondition: 'Cracked screen',
        powerStatus: 'Boots normally',
        restrictedDeviceIdentifier: 'IMEI-359999999999999',
        ownershipVerified: 'on',
        ownershipVerificationNotes: 'Saw NID copy #99999',
        batterySafetyOk: 'on',
        inspectionNotes: 'Confidential internal remark',
      })
    );

    expect(res.status).toBe('success');
    expect(mocks.writeAuditLog).toHaveBeenCalledTimes(1);
    const payload = mocks.writeAuditLog.mock.calls[0][0];
    expect(payload.action).toBe('buyback_inspection_saved');
    expect(payload.oldValues).toEqual({ status: 'received' });
    expect(payload.newValues).toEqual({
      status: 'inspecting',
      reference_code: 'RPB-261228-ABCD',
      ownership_verified: true,
      battery_safety_ok: true,
      has_restricted_identifier: true,
    });
    const serialized = JSON.stringify(payload);
    expect(serialized).not.toContain('IMEI-359999999999999');
    expect(serialized).not.toContain('NID copy');
    expect(serialized).not.toContain('Confidential internal remark');
  });

  it('logs quotation creation, recovery opening, and component addition once each', async () => {
    mocks.createServerSupabaseClient
      .mockResolvedValueOnce(
        makeChain({
          buyback_requests: {
            data: {
              id: REQ_ID,
              user_id: CUSTOMER_ID,
              status: 'inspecting',
              reference_code: 'RPB-261228-ABCD',
            },
          },
        })
      )
      .mockResolvedValueOnce(
        makeChain({
          buyback_requests: {
            data: { id: REQ_ID, status: 'paid', reference_code: 'RPB-261228-ABCD' },
          },
        })
      )
      .mockResolvedValueOnce(
        makeChain({
          recovered_components: { data: { id: COMP_ID } },
        })
      );

    const qRes = await createQuotationAction(
      { status: 'idle' },
      makeForm({
        buybackRequestId: REQ_ID,
        stage: 'final',
        offeredAmountBdt: '7500',
        shippingResponsibility: 'business',
        validDays: '7',
      })
    );
    expect(qRes.status).toBe('success');

    const rRes = await createRecoveryRecordAction(
      { status: 'idle' },
      makeForm({
        buybackRequestId: REQ_ID,
        acquisitionCostBdt: '7500',
        recoveryLaborCostBdt: '400',
      })
    );
    expect(rRes.status).toBe('success');

    const cRes = await addRecoveredComponentAction(
      { status: 'idle' },
      makeForm({
        recoveryRecordId: REC_ID,
        buybackRequestId: REQ_ID,
        componentName: 'OLED Display',
        quantity: '1',
        conditionGrade: 'B',
        testStatus: 'tested_working',
        allocatedCostBdt: '3000',
      })
    );
    expect(cRes.status).toBe('success');

    expect(mocks.writeAuditLog).toHaveBeenCalledTimes(3);
    expect(mocks.writeAuditLog.mock.calls.map((c) => c[0].action)).toEqual([
      'buyback_quotation_created',
      'buyback_recovery_opened',
      'buyback_recovered_component_added',
    ]);
    expect(mocks.writeAuditLog.mock.calls[2][0].newValues.component_id).toBe(COMP_ID);
  });

  it('logs customer quotation rejection without storing raw rejection text', async () => {
    mocks.createServerSupabaseClient.mockResolvedValue(
      makeChain({
        buyback_requests: {
          data: {
            id: REQ_ID,
            user_id: CUSTOMER_ID,
            status: 'final_offered',
            reference_code: 'RPB-261228-ABCD',
          },
        },
        quotations: {
          data: {
            id: QUOTE_ID,
            buyback_request_id: REQ_ID,
            stage: 'final',
            status: 'pending',
            offered_amount_bdt: 6800,
          },
        },
      })
    );
    mocks.createAdminSupabaseClient.mockReturnValue(makeChain({}));

    const res = await respondToQuotationAction(
      { status: 'idle' },
      makeForm({
        quotationId: QUOTE_ID,
        buybackRequestId: REQ_ID,
        decision: 'rejected',
        rejectionReason: 'Private reason containing personal info',
      })
    );

    expect(res.status).toBe('success');
    expect(mocks.writeAuditLog).toHaveBeenCalledTimes(1);
    const payload = mocks.writeAuditLog.mock.calls[0][0];
    expect(payload.action).toBe('buyback_quotation_rejected');
    expect(payload.actorId).toBe(CUSTOMER_ID);
    expect(payload.newValues.has_rejection_reason).toBe(true);
    expect(JSON.stringify(payload)).not.toContain('personal info');
  });

  it('does not write audit logs when unauthorized or blocked from recovery', async () => {
    mocks.getVerifiedStaffContext.mockResolvedValueOnce(null);
    const unauth = await saveDeviceInspectionAction(
      { status: 'idle' },
      makeForm({
        buybackRequestId: REQ_ID,
        receivedCondition: 'Clean',
        powerStatus: 'On',
      })
    );
    expect(unauth.status).toBe('error');

    mocks.createServerSupabaseClient.mockResolvedValueOnce(
      makeChain({
        buyback_requests: {
          data: { id: REQ_ID, status: 'offer_rejected', reference_code: 'RPB-261228-ABCD' },
        },
      })
    );
    const blocked = await createRecoveryRecordAction(
      { status: 'idle' },
      makeForm({
        buybackRequestId: REQ_ID,
        acquisitionCostBdt: '5000',
        recoveryLaborCostBdt: '0',
      })
    );
    expect(blocked.status).toBe('error');
    expect(mocks.writeAuditLog).not.toHaveBeenCalled();
  });
});
