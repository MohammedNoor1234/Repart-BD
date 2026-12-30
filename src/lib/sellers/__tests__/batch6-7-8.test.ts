import fs from 'node:fs';
import path from 'node:path';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  getServerAuthContext: vi.fn(),
  getVerifiedStaffContext: vi.fn(),
  createAdminSupabaseClient: vi.fn(),
  createServerSupabaseClient: vi.fn(),
  writeAuditLog: vi.fn(async () => {}),
  writeUserNotification: vi.fn(async () => {}),
  enforceRateLimit: vi.fn(async () => ({ allowed: true, retryAfterSeconds: 0, provider: 'memory' })),
  revalidatePath: vi.fn(),
}));

vi.mock('next/cache', () => ({ revalidatePath: mocks.revalidatePath, unstable_noStore: vi.fn() }));
vi.mock('@/lib/auth/session', () => ({ getServerAuthContext: mocks.getServerAuthContext }));
vi.mock('@/lib/auth/staff', () => ({ getVerifiedStaffContext: mocks.getVerifiedStaffContext }));
vi.mock('@/lib/supabase/admin', () => ({ createAdminSupabaseClient: mocks.createAdminSupabaseClient }));
vi.mock('@/lib/supabase/server', () => ({ createServerSupabaseClient: mocks.createServerSupabaseClient }));
vi.mock('@/lib/supabase/config', () => ({
  isSupabaseConfigured: () => true,
  isServiceRoleConfigured: () => true,
}));
vi.mock('@/lib/server/audit', () => ({ writeAuditLog: mocks.writeAuditLog }));
vi.mock('@/lib/server/notifications', () => ({ writeUserNotification: mocks.writeUserNotification }));
vi.mock('@/lib/server/rate-limit', () => ({
  enforceRateLimit: mocks.enforceRateLimit,
  formatRateLimitError: (s: number) => `Wait ${s}s`,
  RATE_LIMIT_RULES: { sellerApply: { id: 'seller_apply', limit: 3, windowSeconds: 3600 } },
}));

import { cardPaymentAdapter } from '@/lib/payments/providers/card';
import { getPaymentGatewayStatuses, isOnlinePaymentProvider } from '@/lib/payments/service';
import { canTransitionShipmentStatus, getShipmentStageSteps } from '@/lib/domain/status';
import { calculateSellerEarning, summarizeSellerPayouts } from '../commission';
import { adminUpdateSellerAction, sellerSubmitProductAction } from '../actions';
import { sellerApplicationSchema } from '../validation';

const ADMIN_ID = '11111111-1111-4111-8111-111111111111';
const USER_ID = '22222222-2222-4222-8222-222222222222';
const SELLER_ID = '33333333-3333-4333-8333-333333333333';
const CAT_ID = '44444444-4444-4444-8444-444444444444';

describe('Batch 6 — Card payment honest unconfigured adapter', () => {
  it('registers card provider as unconfigured and never fakes payment success', async () => {
    expect(isOnlinePaymentProvider('card')).toBe(true);
    const statuses = getPaymentGatewayStatuses();
    expect(statuses.map((s) => s.provider)).toEqual(['bkash', 'nagad', 'card']);
    const card = cardPaymentAdapter.getConfigStatus();
    expect(card.configured).toBe(false);
    expect(card.mode).toBe('unconfigured');

    const init = await cardPaymentAdapter.initiatePayment({
      orderId: ADMIN_ID,
      orderNumber: 'RPO-1',
      amountBdt: 1500,
      currency: 'BDT',
      customerPhone: '01712345678',
      callbackUrl: 'https://example.com/cb',
      idempotencyKey: 'idem',
    });
    expect(init.ok).toBe(false);
    expect(init.status).toBe('unconfigured');
  });
});

describe('Batch 7 — Delivery state machine & visual timeline', () => {
  it('enforces valid shipment transitions and blocks terminal reversals', () => {
    expect(canTransitionShipmentStatus('pending', 'packed')).toBe(true);
    expect(canTransitionShipmentStatus('dispatched', 'out_for_delivery')).toBe(true);
    expect(canTransitionShipmentStatus('out_for_delivery', 'delivered')).toBe(true);
    expect(canTransitionShipmentStatus('delivered', 'pending')).toBe(false);
    expect(canTransitionShipmentStatus('returned', 'dispatched')).toBe(false);
    expect(canTransitionShipmentStatus('failed', 'dispatched')).toBe(true);
  });

  it('builds honest timeline steps for active and failed/returned deliveries', () => {
    const active = getShipmentStageSteps('out_for_delivery');
    expect(active.find((s) => s.key === 'out_for_delivery')?.state).toBe('current');
    expect(active.find((s) => s.key === 'delivered')?.state).toBe('upcoming');

    const failed = getShipmentStageSteps('failed');
    expect(failed.at(-1)).toMatchObject({ key: 'failed', state: 'stopped' });
  });
});

describe('Batch 8 — Seller commission, RBAC & migration 0013 contract', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('calculates paisa-exact commissions and summarizes payouts accurately', () => {
    expect(calculateSellerEarning(1000, 12.5)).toEqual({
      grossAmountBdt: 1000,
      commissionRatePct: 12.5,
      commissionBdt: 125,
      netEarningBdt: 875,
    });
    // Clamps rate safely to 0..50
    expect(calculateSellerEarning(500, 80).commissionRatePct).toBe(50);
    expect(
      summarizeSellerPayouts([
        { grossAmountBdt: 1000, commissionBdt: 100, netEarningBdt: 900, status: 'pending' },
        { grossAmountBdt: 2000, commissionBdt: 200, netEarningBdt: 1800, status: 'paid' },
      ])
    ).toEqual({
      totalGrossBdt: 3000,
      totalCommissionBdt: 300,
      pendingPayoutBdt: 900,
      approvedPayoutBdt: 0,
      paidPayoutBdt: 1800,
      heldPayoutBdt: 0,
    });
  });

  it('validates BD 013–019 phone on seller onboarding schema', () => {
    expect(
      sellerApplicationSchema.safeParse({
        businessName: 'Dhaka Parts',
        contactPerson: 'Samiul',
        phone: '01812345678',
        businessAddress: 'Mirpur 10, Dhaka 1216',
        businessType: 'retail_shop',
      }).success
    ).toBe(true);
    expect(
      sellerApplicationSchema.safeParse({
        businessName: 'Dhaka Parts',
        contactPerson: 'Samiul',
        phone: '01112345678',
        businessAddress: 'Mirpur 10, Dhaka 1216',
        businessType: 'retail_shop',
      }).success
    ).toBe(false);
  });

  it('blocks non-admin from approving sellers or changing commission', async () => {
    mocks.getVerifiedStaffContext.mockResolvedValue({
      userId: USER_ID,
      isStaff: true,
      isAdmin: false,
    });
    const fd = new FormData();
    fd.set('sellerId', SELLER_ID);
    fd.set('status', 'approved');
    fd.set('commissionRatePct', '5');
    const res = await adminUpdateSellerAction({ status: 'idle' }, fd);
    expect(res.status).toBe('error');
    expect(res.message).toMatch(/admin privileges required/i);
  });

  it('blocks unapproved sellers from submitting products', async () => {
    mocks.getServerAuthContext.mockResolvedValue({ userId: USER_ID });
    mocks.createAdminSupabaseClient.mockReturnValue({
      from: () => ({
        select: () => ({
          eq: () => ({
            maybeSingle: async () => ({ data: { id: SELLER_ID, status: 'pending' }, error: null }),
          }),
        }),
      }),
    });

    const fd = new FormData();
    fd.set('name', 'Test LCD Panel');
    fd.set('sku', 'SLR-LCD-01');
    fd.set('categoryId', CAT_ID);
    fd.set('priceBdt', '3000');
    fd.set('initialStockQty', '2');
    fd.set('conditionGrade', 'A');
    fd.set('testStatus', 'tested_working');
    fd.set('shortDescription', 'OEM pulled tested laptop LCD.');

    const res = await sellerSubmitProductAction({ status: 'idle' }, fd);
    expect(res.status).toBe('error');
    expect(res.message).toMatch(/approved/i);
  });

  it('verifies migration 0013 keeps admin_notes private, blocks direct history writes, and uses BEGIN/COMMIT', () => {
    const sql = fs.readFileSync(
      path.resolve(process.cwd(), 'supabase/migrations/0013_seller_marketplace_and_delivery.sql'),
      'utf8'
    );
    expect(sql).toContain('\nBEGIN;\n');
    expect(sql.trimEnd().endsWith('COMMIT;')).toBe(true);
    expect(sql).toContain("NOTIFY pgrst, 'reload schema';");
    expect(sql).not.toMatch(/GRANT\s+INSERT[^;]*shipment_events\s+TO\s+authenticated/i);
    expect(sql).not.toMatch(/GRANT\s+INSERT[^;]*seller_payouts\s+TO\s+authenticated/i);
    const sellerGrant = sql.match(/GRANT SELECT \(([\s\S]*?)\) ON TABLE public\.seller_applications TO authenticated;/);
    expect(sellerGrant).not.toBeNull();
    expect(sellerGrant![1]).not.toContain('admin_notes');
    expect(sellerGrant![1]).not.toContain('reviewed_by');
    expect(sql).toContain('CREATE POLICY "Sellers read own submitted products"');
    expect(sql).toContain('public.is_seller_owner(seller_id)');
    expect(sql).toContain('REVOKE ALL ON FUNCTION public.is_seller_owner(UUID) FROM PUBLIC, anon;');
    expect(sql).toContain('REVOKE ALL ON FUNCTION public.enforce_seller_product_scope() FROM PUBLIC, anon, authenticated;');
    expect(sql.match(/chk_seller_payouts_balance/g)).toHaveLength(1);
    expect(sql.match(/chk_seller_payouts_paid_at/g)).toHaveLength(1);
  });
});
