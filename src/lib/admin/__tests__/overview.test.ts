import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  getVerifiedStaffContext: vi.fn(),
  createServerSupabaseClient: vi.fn(),
  createAdminSupabaseClient: vi.fn(),
  noStore: vi.fn(),
}));

vi.mock('next/cache', () => ({ unstable_noStore: mocks.noStore }));
vi.mock('@/lib/auth/staff', () => ({
  getVerifiedStaffContext: mocks.getVerifiedStaffContext,
}));
vi.mock('@/lib/supabase/config', () => ({
  isServiceRoleConfigured: () => true,
}));
vi.mock('@/lib/supabase/server', () => ({
  createServerSupabaseClient: mocks.createServerSupabaseClient,
}));
vi.mock('@/lib/supabase/admin', () => ({
  createAdminSupabaseClient: mocks.createAdminSupabaseClient,
}));

import { getAdminOverviewStats } from '../overview';

type TableMock = {
  data: { id?: string; status?: string }[] | null;
  count: number | null;
  error: { message: string } | null;
};

function makeClient(tables: Record<string, TableMock>, capturedOpts?: { table: string; opts: unknown }[]) {
  return {
    from(table: string) {
      return {
        select(_cols: string, opts?: unknown) {
          capturedOpts?.push({ table, opts });
          const res = tables[table] ?? { data: [], count: 0, error: null };
          const chain = Promise.resolve(res) as Promise<TableMock> & {
            is: () => Promise<TableMock>;
          };
          chain.is = () => Promise.resolve(res);
          return chain;
        },
      };
    },
  };
}

describe('getAdminOverviewStats', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getVerifiedStaffContext.mockResolvedValue({
      userId: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
      isStaff: true,
    });
  });

  it('computes accurate KPI counts from GET rows even when Content-Range count is null (no head:true)', async () => {
    const capturedOpts: { table: string; opts: unknown }[] = [];
    mocks.createServerSupabaseClient.mockResolvedValue(
      makeClient(
        {
          buyback_requests: {
            data: [{ id: 'b1', status: 'under_review' }],
            count: null,
            error: null,
          },
          orders: {
            data: [{ id: 'o1', status: 'pending_confirmation' }],
            count: null,
            error: null,
          },
          refunds: { data: [], count: null, error: null },
          products: {
            data: [
              { id: 'p1' },
              { id: 'p2' },
              { id: 'p3' },
              { id: 'p4' },
              { id: 'p5' },
              { id: 'p6' },
            ],
            count: null,
            error: null,
          },
          part_requests: { data: [], count: null, error: null },
          contact_messages: { data: [], count: null, error: null },
        },
        capturedOpts
      )
    );
    mocks.createAdminSupabaseClient.mockReturnValue(
      makeClient(
        {
          partner_applications: {
            data: [
              { id: 'pa1', status: 'approved' },
              { id: 'pa2', status: 'pending' },
            ],
            count: null,
            error: null,
          },
        },
        capturedOpts
      )
    );

    const stats = await getAdminOverviewStats();

    expect(mocks.noStore).toHaveBeenCalledTimes(1);
    // Verify none of the queries use head: true
    for (const call of capturedOpts) {
      expect(call.opts).toEqual({ count: 'exact' });
    }
    expect(stats.errors).toEqual([]);
    expect(stats.buybacks).toEqual({ total: 1, pending: 1, error: null });
    expect(stats.orders).toEqual({ total: 1, pending: 1, error: null });
    expect(stats.partners).toEqual({ total: 2, pending: 1, error: null });
    expect(stats.refunds).toEqual({ total: 0, pending: 0, error: null });
    expect(stats.products).toEqual({ total: 6, error: null });
    expect(stats.partRequests).toEqual({ total: 0, error: null });
    expect(stats.contactMessages).toEqual({ total: 0, error: null });
  });

  it('distinguishes genuine empty tables (0) from query failures (null + error)', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    mocks.createServerSupabaseClient.mockResolvedValue(
      makeClient({
        buyback_requests: { data: null, count: null, error: { message: 'RLS denied' } },
        orders: { data: [], count: 0, error: null },
        refunds: { data: [], count: 0, error: null },
        products: { data: null, count: null, error: null }, // Unexpected null response
        part_requests: { data: [], count: 0, error: null },
        contact_messages: { data: null, count: null, error: { message: 'Timeout' } },
      })
    );
    mocks.createAdminSupabaseClient.mockReturnValue(
      makeClient({
        partner_applications: { data: [], count: 0, error: null },
      })
    );

    const stats = await getAdminOverviewStats();

    expect(stats.buybacks).toEqual({ total: null, pending: null, error: 'RLS denied' });
    expect(stats.products.total).toBeNull();
    expect(stats.contactMessages.total).toBeNull();
    expect(stats.orders).toEqual({ total: 0, pending: 0, error: null });
    expect(stats.partners).toEqual({ total: 0, pending: 0, error: null });
    expect(stats.refunds).toEqual({ total: 0, pending: 0, error: null });
    expect(stats.errors).toHaveLength(3);
    errorSpy.mockRestore();
  });

  it('returns unauthorized errors with null values (never zeros) when caller is not staff', async () => {
    mocks.getVerifiedStaffContext.mockResolvedValueOnce(null);

    const stats = await getAdminOverviewStats();

    expect(stats.buybacks.total).toBeNull();
    expect(stats.orders.total).toBeNull();
    expect(stats.partners.total).toBeNull();
    expect(stats.products.total).toBeNull();
    expect(stats.errors).toHaveLength(1);
    expect(mocks.createServerSupabaseClient).not.toHaveBeenCalled();
  });
});
