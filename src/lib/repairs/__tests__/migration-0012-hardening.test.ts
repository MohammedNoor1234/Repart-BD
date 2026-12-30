import fs from 'node:fs';
import path from 'node:path';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  getVerifiedStaffContext: vi.fn(),
  createAdminSupabaseClient: vi.fn(),
  createServerSupabaseClient: vi.fn(),
  isServiceRoleConfigured: vi.fn(() => true),
  writeAuditLog: vi.fn(async () => {}),
  revalidatePath: vi.fn(),
}));

vi.mock('next/cache', () => ({ revalidatePath: mocks.revalidatePath }));
vi.mock('@/lib/auth/staff', () => ({ getVerifiedStaffContext: mocks.getVerifiedStaffContext }));
vi.mock('@/lib/supabase/admin', () => ({
  createAdminSupabaseClient: mocks.createAdminSupabaseClient,
}));
vi.mock('@/lib/supabase/server', () => ({
  createServerSupabaseClient: mocks.createServerSupabaseClient,
}));
vi.mock('@/lib/supabase/config', () => ({
  isServiceRoleConfigured: mocks.isServiceRoleConfigured,
}));
vi.mock('@/lib/server/audit', () => ({ writeAuditLog: mocks.writeAuditLog }));

import { createRepairJobAction, updateRepairJobAction } from '@/lib/buyback/repair-actions';

const ADMIN_ID = '11111111-1111-4111-8111-111111111111';
const TECH_ID = '22222222-2222-4222-8222-222222222222';
const OTHER_TECH_ID = '33333333-3333-4333-8333-333333333333';
const JOB_ID = '44444444-4444-4444-8444-444444444444';

describe('Batch 5.1 — Migration 0012 SQL security contract', () => {
  const sql = fs.readFileSync(
    path.resolve(process.cwd(), 'supabase/migrations/0012_repair_booking_enhancements.sql'),
    'utf8'
  );

  it('wraps migration in BEGIN/COMMIT and notifies PostgREST to reload schema', () => {
    expect(sql.trimStart().startsWith('--')).toBe(true);
    expect(sql).toContain('\nBEGIN;\n');
    expect(sql).toContain("NOTIFY pgrst, 'reload schema';");
    expect(sql.trimEnd().endsWith('COMMIT;')).toBe(true);
  });

  it('drops both stale create_order_atomic overloads (0003 and 0004/0007)', () => {
    expect(sql).toMatch(
      /DROP FUNCTION IF EXISTS public\.create_order_atomic\(\s*TEXT, TEXT, TEXT, TEXT, JSONB, TEXT, TEXT, NUMERIC, public\.payment_method, JSONB, JSONB\s*\);/
    );
    expect(sql).toMatch(
      /DROP FUNCTION IF EXISTS public\.create_order_atomic\(\s*TEXT, TEXT, TEXT, TEXT, JSONB, TEXT, TEXT, public\.payment_method, JSONB, JSONB, TEXT\s*\);/
    );
    expect(sql).toMatch(
      /REVOKE ALL ON FUNCTION public\.create_order_atomic\(\s*TEXT, TEXT, TEXT, TEXT, JSONB, TEXT, TEXT, public\.payment_method, JSONB, JSONB, TEXT, TEXT\s*\) FROM PUBLIC, anon;/
    );
  });

  it('uses concurrent-safe ON CONFLICT idempotency and validates JSONB items before GROUP BY', () => {
    expect(sql).toContain('ON CONFLICT (user_id, idempotency_key) WHERE idempotency_key IS NOT NULL');
    expect(sql).toContain('DO NOTHING');
    const preCheckIdx = sql.indexOf("jsonb_typeof(e->'quantity') <> 'number'");
    const groupByIdx = sql.indexOf('GROUP BY (elem->>\'product_id\')::UUID');
    expect(preCheckIdx).toBeGreaterThan(-1);
    expect(groupByIdx).toBeGreaterThan(preCheckIdx);
  });

  it('revokes direct authenticated INSERT on repair_status_history and constrains statuses', () => {
    expect(sql).not.toMatch(/GRANT\s+INSERT[^;]*repair_status_history\s+TO\s+authenticated/i);
    expect(sql).toMatch(/GRANT SELECT ON TABLE public\.repair_status_history TO authenticated;/);
    expect(sql).toContain('chk_repair_history_from_status');
    expect(sql).toContain('chk_repair_history_to_status');
  });

  it('binds repair_photos & storage.objects policies via SECURITY DEFINER path-prefix helpers after creating tables', () => {
    const createHistoryIdx = sql.indexOf('CREATE TABLE IF NOT EXISTS public.repair_status_history');
    const createPhotosIdx = sql.indexOf('CREATE TABLE IF NOT EXISTS public.repair_photos');
    const readHelperIdx = sql.indexOf('CREATE OR REPLACE FUNCTION public.can_read_repair_storage_object');
    expect(createHistoryIdx).toBeGreaterThan(-1);
    expect(createPhotosIdx).toBeGreaterThan(-1);
    expect(readHelperIdx).toBeGreaterThan(createHistoryIdx);
    expect(readHelperIdx).toBeGreaterThan(createPhotosIdx);

    expect(sql).toContain('public.can_use_repair_photo_path(repair_job_id, storage_path, TRUE)');
    expect(sql).toContain('public.can_read_repair_storage_object(storage.objects.name)');
    expect(sql).toContain('public.can_upload_repair_storage_object(storage.objects.name)');
    expect(sql).toContain('chk_repair_photos_storage_path');
    expect(sql).toContain("account_status = 'active'");
  });

  it('protects diagnosis_notes and staff columns from authenticated column SELECT', () => {
    const grantBlock = sql.match(/GRANT SELECT \(([\s\S]*?)\) ON TABLE public\.repair_jobs TO authenticated;/);
    expect(grantBlock).not.toBeNull();
    const grantedCols = grantBlock![1];
    expect(grantedCols).not.toContain('diagnosis_notes');
    expect(grantedCols).not.toContain('assigned_technician_id');
    expect(grantedCols).not.toContain('partner_application_id');
    expect(grantedCols).not.toContain('buyback_request_id');
  });

  it('hardens enforce_repair_job_update_scope without SECURITY DEFINER current_user bug', () => {
    const fnMatch = sql.match(
      /CREATE OR REPLACE FUNCTION public\.enforce_repair_job_update_scope\(\)([\s\S]*?)\$\$;/
    );
    expect(fnMatch).not.toBeNull();
    const executableBody = fnMatch![1].replace(/--[^\n]*/g, '');
    expect(executableBody).not.toContain('current_user');
    expect(executableBody).toContain("auth.role(), '') = 'service_role'");
    expect(executableBody).toContain('NEW.contact_phone IS DISTINCT FROM OLD.contact_phone');
    expect(executableBody).toContain('NEW.issue_description IS DISTINCT FROM OLD.issue_description');
    expect(executableBody).toContain("OLD.status IN ('completed', 'cancelled', 'rejected')");
  });

  it('validates reference format, BD phone, and WhatsApp inside submit_repair_booking', () => {
    expect(sql).toContain("^RPR-[0-9]{6}-[A-F0-9]{4}$");
    expect(sql).toContain('chk_repair_jobs_contact_whatsapp');
    expect(sql).toMatch(/REVOKE ALL ON FUNCTION public\.submit_repair_booking\([\s\S]*?\) FROM PUBLIC, anon;/);
  });
});

describe('Batch 5.1 — buyback/repair-actions staff service_role routing', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.isServiceRoleConfigured.mockReturnValue(true);
  });

  it('routes admin createRepairJobAction through admin client (no JWT reliance on restricted cols)', async () => {
    mocks.getVerifiedStaffContext.mockResolvedValue({
      userId: ADMIN_ID,
      isStaff: true,
      isAdmin: true,
    });
    const adminFrom = vi.fn(() => ({
      insert: vi.fn().mockReturnThis(),
      select: vi.fn().mockReturnThis(),
      single: vi.fn().mockResolvedValue({ data: { id: JOB_ID }, error: null }),
    }));
    mocks.createAdminSupabaseClient.mockReturnValue({ from: adminFrom });

    const fd = new FormData();
    fd.set('deviceSummary', 'HP EliteBook 840');
    fd.set('issueDescription', 'Screen flickers on hinge movement.');
    fd.set('contactName', 'Tariq');
    fd.set('contactPhone', '01712345678');

    const res = await createRepairJobAction({ status: 'idle' }, fd);
    expect(res.status).toBe('success');
    expect(mocks.createAdminSupabaseClient).toHaveBeenCalledTimes(1);
    expect(mocks.createServerSupabaseClient).not.toHaveBeenCalled();
  });

  it('blocks technician from updating unassigned repair job via legacy repair-actions', async () => {
    mocks.getVerifiedStaffContext.mockResolvedValue({
      userId: TECH_ID,
      isStaff: true,
      isAdmin: false,
    });
    const adminFrom = vi.fn(() => ({
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      maybeSingle: vi.fn().mockResolvedValue({
        data: { id: JOB_ID, status: 'diagnosing', assigned_technician_id: OTHER_TECH_ID },
        error: null,
      }),
    }));
    mocks.createAdminSupabaseClient.mockReturnValue({ from: adminFrom });

    const fd = new FormData();
    fd.set('jobId', JOB_ID);
    fd.set('status', 'in_repair');

    const res = await updateRepairJobAction({ status: 'idle' }, fd);
    expect(res.status).toBe('error');
    expect(res.message).toMatch(/assigned to you/i);
    expect(mocks.createServerSupabaseClient).not.toHaveBeenCalled();
  });
});
