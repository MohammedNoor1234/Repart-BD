import fs from 'node:fs';
import path from 'node:path';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  getServerAuthContext: vi.fn(),
  createAdminSupabaseClient: vi.fn(),
  writeAuditLog: vi.fn(async () => {}),
  revalidatePath: vi.fn(),
}));

vi.mock('next/cache', () => ({ revalidatePath: mocks.revalidatePath, unstable_noStore: vi.fn() }));
vi.mock('@/lib/auth/session', () => ({ getServerAuthContext: mocks.getServerAuthContext }));
vi.mock('@/lib/auth/staff', () => ({ getVerifiedStaffContext: vi.fn() }));
vi.mock('@/lib/supabase/admin', () => ({ createAdminSupabaseClient: mocks.createAdminSupabaseClient }));
vi.mock('@/lib/supabase/server', () => ({ createServerSupabaseClient: vi.fn() }));
vi.mock('@/lib/supabase/config', () => ({
  isSupabaseConfigured: () => true,
  isServiceRoleConfigured: () => true,
}));
vi.mock('@/lib/server/audit', () => ({ writeAuditLog: mocks.writeAuditLog }));
vi.mock('@/lib/server/notifications', () => ({ writeUserNotification: vi.fn() }));

import { sellerArchiveProductAction, sellerUpdateDraftProductAction } from '../actions';

const USER_ID = '11111111-1111-4111-8111-111111111111';
const SELLER_ID = '22222222-2222-4222-8222-222222222222';
const PROD_ID = '33333333-3333-4333-8333-333333333333';

describe('Batch 10 — Seller edit/archive safety & UI defect regressions', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('blocks sellers from editing approved/published listings directly', async () => {
    mocks.getServerAuthContext.mockResolvedValue({ userId: USER_ID });
    mocks.createAdminSupabaseClient.mockReturnValue({
      from: (table: string) => {
        if (table === 'seller_applications') {
          return {
            select: () => ({
              eq: () => ({
                maybeSingle: async () => ({ data: { id: SELLER_ID, status: 'approved' }, error: null }),
              }),
            }),
          };
        }
        return {
          select: () => ({
            eq: () => ({
              eq: () => ({
                maybeSingle: async () => ({
                  data: { id: PROD_ID, seller_id: SELLER_ID, status: 'published', approval_status: 'approved' },
                  error: null,
                }),
              }),
            }),
          }),
        };
      },
    });

    const fd = new FormData();
    fd.set('productId', PROD_ID);
    fd.set('name', 'Edited Name');
    fd.set('priceBdt', '100');
    fd.set('stockQty', '5');
    fd.set('conditionGrade', 'A');
    fd.set('testStatus', 'tested_working');
    fd.set('shortDescription', 'Attempting direct published edit.');

    const res = await sellerUpdateDraftProductAction({ status: 'idle' }, fd);
    expect(res.status).toBe('error');
    expect(res.message).toMatch(/administrator review/i);
  });

  it('allows owner seller to archive their own listing safely and writes audit log', async () => {
    const updateMock = vi.fn(() => ({
      eq: () => ({
        eq: async () => ({ error: null }),
      }),
    }));
    mocks.getServerAuthContext.mockResolvedValue({ userId: USER_ID });
    mocks.createAdminSupabaseClient.mockReturnValue({
      from: (table: string) => {
        if (table === 'seller_applications') {
          return {
            select: () => ({
              eq: () => ({
                maybeSingle: async () => ({ data: { id: SELLER_ID, status: 'approved' }, error: null }),
              }),
            }),
          };
        }
        return {
          select: () => ({
            eq: () => ({
              eq: () => ({
                maybeSingle: async () => ({
                  data: { id: PROD_ID, name: 'Test RAM', status: 'draft', seller_id: SELLER_ID },
                  error: null,
                }),
              }),
            }),
          }),
          update: updateMock,
        };
      },
    });

    const fd = new FormData();
    fd.set('productId', PROD_ID);
    const res = await sellerArchiveProductAction({ status: 'idle' }, fd);
    expect(res.status).toBe('success');
    expect(updateMock).toHaveBeenCalledWith({ status: 'archived' });
    expect(mocks.writeAuditLog).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'seller_product_archived', entityId: PROD_ID })
    );
  });

  it('blocks archiving another seller listing (ownership check returns not found)', async () => {
    mocks.getServerAuthContext.mockResolvedValue({ userId: USER_ID });
    mocks.createAdminSupabaseClient.mockReturnValue({
      from: (table: string) => {
        if (table === 'seller_applications') {
          return {
            select: () => ({
              eq: () => ({
                maybeSingle: async () => ({ data: { id: SELLER_ID, status: 'approved' }, error: null }),
              }),
            }),
          };
        }
        return {
          select: () => ({
            eq: () => ({
              eq: () => ({
                maybeSingle: async () => ({ data: null, error: null }),
              }),
            }),
          }),
        };
      },
    });

    const fd = new FormData();
    fd.set('productId', PROD_ID);
    const res = await sellerArchiveProductAction({ status: 'idle' }, fd);
    expect(res.status).toBe('error');
    expect(res.message).toMatch(/not found under your seller account/i);
  });

  it('ensures opaque sticky navbar and removes public PostgreSQL/Supabase status disclosures', () => {
    const css = fs.readFileSync(path.resolve(process.cwd(), 'src/app/globals.css'), 'utf8');
    const navBlock = css.match(/\.glass-nav\s*\{([^}]*)\}/);
    expect(navBlock?.[1]).toContain('background-color: #FFFFFF');
    expect(navBlock?.[1]).not.toMatch(/rgba\([^)]*0\.7/);

    for (const rel of [
      'src/components/layout/SiteHeader.tsx',
      'src/components/marketplace/ProductDetailActions.tsx',
      'src/components/buyback/SellElectronicsForm.tsx',
    ]) {
      const src = fs.readFileSync(path.resolve(process.cwd(), rel), 'utf8');
      expect(src).not.toMatch(/Connected to live PostgreSQL|Supabase env not configured|buyback-photos|product-images/i);
    }
  });
});
