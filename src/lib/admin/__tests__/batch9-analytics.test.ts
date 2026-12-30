import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  getVerifiedStaffContext: vi.fn(),
  getAdminAnalyticsData: vi.fn(),
}));

vi.mock('@/lib/auth/staff', () => ({
  getVerifiedStaffContext: mocks.getVerifiedStaffContext,
}));

vi.mock('@/lib/admin/analytics-queries', () => ({
  getAdminAnalyticsData: mocks.getAdminAnalyticsData,
}));

import {
  buildAdminAnalyticsSummary,
  buildAnalyticsCsv,
  escapeCsvCell,
  parseAnalyticsRange,
} from '@/lib/admin/analytics';
import { GET } from '@/app/api/admin/analytics/export/route';

describe('Batch 9 — Admin analytics aggregation & CSV safety', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('distinguishes verified paid revenue from pending, cancelled, and buyback payments', () => {
    const summary = buildAdminAnalyticsSummary(
      {
        orders: [
          { id: 'o1', status: 'delivered', total_bdt: 2000, created_at: '2026-12-20T10:00:00Z' },
          { id: 'o2', status: 'pending_confirmation', total_bdt: 1500, created_at: '2026-12-21T10:00:00Z' },
          { id: 'o3', status: 'cancelled', total_bdt: 900, created_at: '2026-12-21T11:00:00Z' },
        ],
        payments: [
          { id: 'p1', payable_type: 'order', status: 'paid', amount_bdt: 2000, created_at: '2026-12-20T10:05:00Z' },
          { id: 'p2', payable_type: 'order', status: 'pending', amount_bdt: 1500, created_at: '2026-12-21T10:05:00Z' },
          { id: 'p3', payable_type: 'order', status: 'refunded', amount_bdt: 400, created_at: '2026-12-21T12:00:00Z' },
          { id: 'p4', payable_type: 'buyback', status: 'paid', amount_bdt: 5000, created_at: '2026-12-21T12:00:00Z' },
        ],
        buybacks: [
          { id: 'b1', status: 'completed', expected_price_bdt: 3000, created_at: '2026-12-19T10:00:00Z' },
          { id: 'b2', status: 'submitted', expected_price_bdt: 2500, created_at: '2026-12-20T10:00:00Z' },
        ],
        quotations: [
          { id: 'q1', stage: 'final', status: 'accepted', offered_amount_bdt: 2800, created_at: '2026-12-19T12:00:00Z' },
          { id: 'q2', stage: 'initial', status: 'pending', offered_amount_bdt: 2000, created_at: '2026-12-20T12:00:00Z' },
        ],
        repairs: [
          { id: 'r1', status: 'completed', final_cost_bdt: 1200, estimated_cost_bdt: 1000, created_at: '2026-12-20T10:00:00Z' },
          { id: 'r2', status: 'in_repair', final_cost_bdt: null, estimated_cost_bdt: 800, created_at: '2026-12-21T10:00:00Z' },
          { id: 'r3', status: 'cancelled', final_cost_bdt: null, estimated_cost_bdt: 500, created_at: '2026-12-21T11:00:00Z' },
        ],
        products: [
          { id: 'pr1', stock_qty: 5, min_stock_threshold: 2, status: 'published', price_bdt: 1000 },
          { id: 'pr2', stock_qty: 2, min_stock_threshold: 2, status: 'published', price_bdt: 500 },
          { id: 'pr3', stock_qty: 0, min_stock_threshold: 2, status: 'draft', price_bdt: 300 },
        ],
        movements: [
          { id: 'm1', movement_type: 'order_deduction', quantity_delta: -2, created_at: '2026-12-20T10:00:00Z' },
          { id: 'm2', movement_type: 'manual_adjustment', quantity_delta: 4, created_at: '2026-12-21T10:00:00Z' },
        ],
        recoveryRecords: [
          { id: 'rr1', acquisition_cost_bdt: 2000, recovery_labor_cost_bdt: 300, recovery_date: '2026-12-19T12:00:00Z' },
        ],
        recoveredComponents: [
          { id: 'rc1', quantity: 3, allocated_cost_bdt: 400, added_to_inventory: true, created_at: '2026-12-19T12:00:00Z' },
          { id: 'rc2', quantity: 1, allocated_cost_bdt: 250, added_to_inventory: false, created_at: '2026-12-19T12:00:00Z' },
        ],
      },
      '30d',
      new Date('2026-12-30T00:00:00Z')
    );

    expect(summary.orders.total).toBe(3);
    expect(summary.orders.completed).toBe(1);
    expect(summary.orders.cancelled).toBe(1);
    expect(summary.revenue.paidOrderRevenueBdt).toBe(2000);
    expect(summary.revenue.pendingUnverifiedBdt).toBe(1500);
    expect(summary.revenue.refundedFailedBdt).toBe(400);
    expect(summary.revenue.recordedOrderValueExcludingCancelledBdt).toBe(3500);
    expect(summary.buybacks.completed).toBe(1);
    expect(summary.buybacks.acceptedFinalQuoteValueBdt).toBe(2800);
    expect(summary.repairs).toMatchObject({
      total: 3,
      completed: 1,
      pendingActive: 1,
      cancelledRejected: 1,
      completedRepairValueBdt: 1200,
    });
    expect(summary.inventory).toMatchObject({
      totalProducts: 3,
      publishedProducts: 2,
      lowStockItems: 1,
      outOfStockItems: 1,
      totalUnitsInStock: 7,
      inventoryRetailValueBdt: 6000,
    });
    expect(summary.recovery).toMatchObject({
      totalRecoveryRecords: 1,
      totalRecoveredComponentUnits: 4,
      unitsAddedToInventory: 3,
      totalAcquisitionCostBdt: 2000,
      totalLaborCostBdt: 300,
      totalAllocatedComponentValueBdt: 1450,
    });
  });

  it('escapes commas/quotes/newlines and neutralizes CSV formula injection', () => {
    expect(escapeCsvCell('=SUM(A1:A2)')).toBe("'=SUM(A1:A2)");
    expect(escapeCsvCell('+1+2')).toBe("'+1+2");
    expect(escapeCsvCell('-cmd')).toBe("'-cmd");
    expect(escapeCsvCell('@HYPERLINK("http://evil")')).toBe('"\'@HYPERLINK(""http://evil"")"');
    expect(escapeCsvCell('hello, "world"\nline2')).toBe('"hello, ""world""\nline2"');
    expect(parseAnalyticsRange('invalid')).toBe('30d');
    expect(parseAnalyticsRange('90d')).toBe('90d');

    const empty = buildAdminAnalyticsSummary(
      {
        orders: [],
        payments: [],
        buybacks: [],
        quotations: [],
        repairs: [],
        products: [],
        movements: [],
        recoveryRecords: [],
        recoveredComponents: [],
      },
      '7d',
      new Date('2026-12-30T00:00:00Z')
    );
    const csv = buildAnalyticsCsv(empty, 'orders');
    expect(csv).toContain('dataset,period,metric_or_group,count,amount_bdt');
    expect(csv).toContain('orders,7 Days,total_orders,0,0');
  });

  it('blocks unauthenticated and non-admin CSV export requests on the server', async () => {
    mocks.getVerifiedStaffContext.mockResolvedValue(null);
    const r401 = await GET(new Request('https://example.com/api/admin/analytics/export?dataset=orders&range=30d'));
    expect(r401.status).toBe(401);

    mocks.getVerifiedStaffContext.mockResolvedValue({ userId: 'u1', isStaff: true, isAdmin: false });
    const r403 = await GET(new Request('https://example.com/api/admin/analytics/export?dataset=orders&range=30d'));
    expect(r403.status).toBe(403);

    mocks.getVerifiedStaffContext.mockResolvedValue({ userId: 'a1', isStaff: true, isAdmin: true });
    const r400 = await GET(new Request('https://example.com/api/admin/analytics/export?dataset=users&range=30d'));
    expect(r400.status).toBe(400);

    const summary = buildAdminAnalyticsSummary(
      {
        orders: [],
        payments: [],
        buybacks: [],
        quotations: [],
        repairs: [],
        products: [],
        movements: [],
        recoveryRecords: [],
        recoveredComponents: [],
      },
      '30d'
    );
    mocks.getAdminAnalyticsData.mockResolvedValue({ summary, sectionErrors: [], truncatedSections: [], error: null });
    const r200 = await GET(new Request('https://example.com/api/admin/analytics/export?dataset=revenue&range=30d'));
    expect(r200.status).toBe(200);
    expect(r200.headers.get('content-disposition')).toBe('attachment; filename="repart-analytics-revenue-30d.csv"');
    expect(r200.headers.get('cache-control')).toBe('no-store');
    expect(await r200.text()).toContain('paid_order_revenue');
  });
});
