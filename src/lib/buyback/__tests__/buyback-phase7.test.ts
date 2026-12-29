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
  cancelBuybackRequestAction,
  removeInspectionEvidenceAction,
  uploadInspectionEvidenceAction,
} from '../actions';
import {
  INSPECTION_EVIDENCE_MAX_BYTES,
  validateInspectionEvidenceMeta,
} from '../validation';

const REQ_ID = '11111111-1111-4111-8111-111111111111';
const OWNER_ID = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const OTHER_ID = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
const STAFF_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';

function makeForm(entries: Record<string, string | File>): FormData {
  const fd = new FormData();
  for (const [k, v] of Object.entries(entries)) fd.set(k, v);
  return fd;
}

describe('Phase 7: customer buyback cancellation', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getServerAuthContext.mockResolvedValue({ userId: OWNER_ID, isStaff: false, isAdmin: false });
    mocks.getVerifiedStaffContext.mockResolvedValue({ userId: STAFF_ID, isStaff: true });
    mocks.writeAuditLog.mockResolvedValue(undefined);
  });

  it('allows owner to cancel pre-receipt request and logs audit event without raw reason', async () => {
    const adminUpdateMaybeSingle = vi.fn().mockResolvedValue({ data: { id: REQ_ID }, error: null });
    const adminInsert = vi.fn().mockResolvedValue({ error: null });

    mocks.createServerSupabaseClient.mockResolvedValue({
      from: () => ({
        select: () => ({
          eq: () => ({
            maybeSingle: async () => ({
              data: { id: REQ_ID, user_id: OWNER_ID, status: 'submitted', reference_code: 'RPB-261228-TEST' },
              error: null,
            }),
          }),
        }),
      }),
    });
    mocks.createAdminSupabaseClient.mockReturnValue({
      from: (table: string) => {
        if (table === 'buyback_requests') {
          return {
            update: () => ({
              eq: () => ({
                eq: () => ({
                  eq: () => ({
                    select: () => ({ maybeSingle: adminUpdateMaybeSingle }),
                  }),
                }),
              }),
            }),
          };
        }
        if (table === 'quotations') {
          return { update: () => ({ eq: () => ({ eq: async () => ({ error: null }) }) }) };
        }
        return { insert: adminInsert };
      },
    });

    const res = await cancelBuybackRequestAction(
      { status: 'idle' },
      makeForm({ buybackRequestId: REQ_ID, reason: 'Personal note 01712345678' })
    );

    expect(res.status).toBe('success');
    expect(adminUpdateMaybeSingle).toHaveBeenCalledTimes(1);
    expect(mocks.writeAuditLog).toHaveBeenCalledWith(
      expect.objectContaining({
        actorId: OWNER_ID,
        action: 'buyback_cancelled_by_customer',
        entityId: REQ_ID,
        oldValues: { status: 'submitted' },
        newValues: { status: 'cancelled', reference_code: 'RPB-261228-TEST', has_reason: true },
      })
    );
    expect(JSON.stringify(mocks.writeAuditLog.mock.calls[0][0])).not.toContain('01712345678');
  });

  it('blocks cancellation after receipt, inspection, offer, or paid stages', async () => {
    for (const status of ['received', 'inspecting', 'final_offered', 'offer_accepted', 'paid', 'recovered']) {
      mocks.createServerSupabaseClient.mockResolvedValueOnce({
        from: () => ({
          select: () => ({
            eq: () => ({
              maybeSingle: async () => ({
                data: { id: REQ_ID, user_id: OWNER_ID, status, reference_code: 'RPB-261228-TEST' },
                error: null,
              }),
            }),
          }),
        }),
      });

      const res = await cancelBuybackRequestAction(
        { status: 'idle' },
        makeForm({ buybackRequestId: REQ_ID, reason: 'Changed my mind' })
      );
      expect(res.status).toBe('error');
    }
    expect(mocks.createAdminSupabaseClient).not.toHaveBeenCalled();
    expect(mocks.writeAuditLog).not.toHaveBeenCalled();
  });

  it('blocks non-owner cancellation and handles concurrent status change race safely', async () => {
    mocks.getServerAuthContext.mockResolvedValueOnce({ userId: OTHER_ID, isStaff: false, isAdmin: false });
    mocks.createServerSupabaseClient.mockResolvedValueOnce({
      from: () => ({
        select: () => ({
          eq: () => ({
            maybeSingle: async () => ({
              data: { id: REQ_ID, user_id: OWNER_ID, status: 'submitted', reference_code: 'RPB-261228-TEST' },
              error: null,
            }),
          }),
        }),
      }),
    });
    const wrongOwner = await cancelBuybackRequestAction(
      { status: 'idle' },
      makeForm({ buybackRequestId: REQ_ID, reason: 'Trying to cancel' })
    );
    expect(wrongOwner.status).toBe('error');

    // Race: row changed status between read and conditional update
    mocks.createServerSupabaseClient.mockResolvedValueOnce({
      from: () => ({
        select: () => ({
          eq: () => ({
            maybeSingle: async () => ({
              data: { id: REQ_ID, user_id: OWNER_ID, status: 'in_transit_to_hub', reference_code: 'RPB-261228-TEST' },
              error: null,
            }),
          }),
        }),
      }),
    });
    mocks.createAdminSupabaseClient.mockReturnValueOnce({
      from: () => ({
        update: () => ({
          eq: () => ({
            eq: () => ({
              eq: () => ({
                select: () => ({ maybeSingle: async () => ({ data: null, error: null }) }),
              }),
            }),
          }),
        }),
      }),
    });
    const raced = await cancelBuybackRequestAction(
      { status: 'idle' },
      makeForm({ buybackRequestId: REQ_ID, reason: 'Changed mind' })
    );
    expect(raced.status).toBe('error');
    expect(raced.message).toMatch(/changed status/i);
    expect(mocks.writeAuditLog).not.toHaveBeenCalled();
  });
});

describe('Phase 7: private inspection evidence validation and staff actions', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getVerifiedStaffContext.mockResolvedValue({ userId: STAFF_ID, isStaff: true });
    mocks.writeAuditLog.mockResolvedValue(undefined);
  });

  it('validates allowed image/PDF MIME types and 8 MB limit', () => {
    expect(validateInspectionEvidenceMeta({ name: 'report.pdf', type: 'application/pdf', size: 1024 }).valid).toBe(true);
    expect(validateInspectionEvidenceMeta({ name: 'board.webp', type: 'image/webp', size: 2048 }).valid).toBe(true);
    expect(validateInspectionEvidenceMeta({ name: 'bad.exe', type: 'application/octet-stream', size: 1024 }).valid).toBe(false);
    expect(
      validateInspectionEvidenceMeta({
        name: 'huge.png',
        type: 'image/png',
        size: INSPECTION_EVIDENCE_MAX_BYTES + 1,
      }).valid
    ).toBe(false);
  });

  it('blocks non-staff from uploading or removing inspection evidence', async () => {
    mocks.getVerifiedStaffContext.mockResolvedValue(null);
    const pdf = new File([new Uint8Array([37, 80, 68, 70])], 'bench.pdf', { type: 'application/pdf' });

    const up = await uploadInspectionEvidenceAction(
      { status: 'idle' },
      makeForm({ buybackRequestId: REQ_ID, evidence: pdf })
    );
    expect(up.status).toBe('error');

    const rm = await removeInspectionEvidenceAction(
      { status: 'idle' },
      makeForm({ buybackRequestId: REQ_ID, storagePath: `${REQ_ID}/file.pdf` })
    );
    expect(rm.status).toBe('error');
  });

  it('uploads staff evidence, updates evidence_paths, and logs safe audit metadata', async () => {
    const uploadMock = vi.fn().mockResolvedValue({ error: null });
    const updateEqMock = vi.fn().mockResolvedValue({ error: null });

    mocks.createServerSupabaseClient.mockResolvedValue({
      storage: { from: () => ({ upload: uploadMock, remove: vi.fn() }) },
      from: (table: string) => {
        if (table === 'buyback_requests') {
          return {
            select: () => ({
              eq: () => ({ maybeSingle: async () => ({ data: { id: REQ_ID, reference_code: 'RPB-261228-EV' }, error: null }) }),
            }),
          };
        }
        return {
          select: () => ({
            eq: () => ({ maybeSingle: async () => ({ data: { id: 'insp-1', evidence_paths: [] }, error: null }) }),
          }),
          update: () => ({ eq: updateEqMock }),
        };
      },
    });

    const pdf = new File([new Uint8Array([37, 80, 68, 70])], 'internal-check.pdf', { type: 'application/pdf' });
    Object.defineProperty(pdf, 'arrayBuffer', {
      value: async () => new Uint8Array([37, 80, 68, 70]).buffer,
    });
    const res = await uploadInspectionEvidenceAction(
      { status: 'idle' },
      makeForm({ buybackRequestId: REQ_ID, evidence: pdf })
    );

    expect(res.status).toBe('success');
    expect(uploadMock).toHaveBeenCalledTimes(1);
    expect(updateEqMock).toHaveBeenCalledTimes(1);
    expect(mocks.writeAuditLog).toHaveBeenCalledWith(
      expect.objectContaining({
        actorId: STAFF_ID,
        action: 'buyback_inspection_evidence_uploaded',
        newValues: expect.objectContaining({
          mime_type: 'application/pdf',
          total_evidence_count: 1,
        }),
      })
    );
  });

  it('rejects path traversal and unattached paths on evidence removal', async () => {
    const trav = await removeInspectionEvidenceAction(
      { status: 'idle' },
      makeForm({ buybackRequestId: REQ_ID, storagePath: `${REQ_ID}/../other/secret.pdf` })
    );
    expect(trav.status).toBe('error');

    const cross = await removeInspectionEvidenceAction(
      { status: 'idle' },
      makeForm({ buybackRequestId: REQ_ID, storagePath: `${OTHER_ID}/secret.pdf` })
    );
    expect(cross.status).toBe('error');
  });
});
