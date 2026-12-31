import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import {
  createCouponSchema,
  evaluateCouponForSubtotal,
  normalizeCouponCode,
} from '@/lib/coupons/validation';
import { adminUpdateDisputeSchema, submitDisputeSchema } from '@/lib/disputes/validation';
import {
  calculateEarnablePoints,
  calculateMaxRedeemablePoints,
  validateLoyaltyRedemption,
} from '@/lib/loyalty/rules';
import { reportServerError } from '@/lib/monitoring/reporter';
import { formatNotificationEntityLink } from '@/lib/notifications/helpers';
import {
  buildNotificationDedupeKey,
  computeNextRetryDelaySeconds,
} from '@/lib/notifications/outbox';
import { mapEventTypeToPreferenceKey } from '@/lib/notifications/preferences';
import { computeAverageRating, submitReviewSchema } from '@/lib/reviews/validation';

describe('Migration 0014 SQL safety invariants', () => {
  const sql = fs.readFileSync(
    path.join(process.cwd(), 'supabase/migrations/0014_phase4_expansion.sql'),
    'utf8'
  );

  it('wraps DDL in BEGIN/COMMIT and reloads PostgREST schema', () => {
    expect(sql.trimStart()).toContain('BEGIN;');
    expect(sql.trimEnd().endsWith('COMMIT;')).toBe(true);
    expect(sql).toContain("NOTIFY pgrst, 'reload schema';");
  });

  it('keeps private columns hidden from anon/authenticated and avoids overload collision', () => {
    expect(sql).toContain('REVOKE ALL PRIVILEGES ON TABLE public.coupons FROM PUBLIC, anon, authenticated;');
    expect(sql).toContain(
      'REVOKE ALL PRIVILEGES ON TABLE public.notification_outbox FROM PUBLIC, anon, authenticated;'
    );
    expect(sql).toContain('CREATE OR REPLACE FUNCTION public.create_order_with_benefits_atomic');
    expect(sql).not.toContain('CREATE OR REPLACE FUNCTION public.create_order_atomic');
    expect(sql).toContain('CREATE OR REPLACE FUNCTION public.is_active_account()');
    expect(sql).toMatch(/ON TABLE public\.product_reviews TO anon, authenticated;/);
    expect(sql).not.toMatch(/GRANT SELECT \([^)]*(admin_notes|user_id|order_id)[^)]*\) ON TABLE public\.product_reviews/);
    expect(sql).not.toMatch(
      /GRANT SELECT \([^)]*admin_notes[^)]*\) ON TABLE public\.operational_disputes/
    );
    expect(sql).toContain('uq_operational_disputes_open_case');
  });

  it('staging verification script has no psql commands and ends with ROLLBACK', () => {
    const testSql = fs.readFileSync(
      path.join(process.cwd(), 'supabase/staging_tests/05_migration_0014_verification.sql'),
      'utf8'
    );
    expect(testSql).not.toContain('\\set');
    expect(testSql).toContain('BEGIN;');
    expect(testSql).toContain("has_column_privilege('authenticated', 'public.product_reviews', 'user_id', 'SELECT')");
    expect(testSql).toContain("search_path=public");
    expect(testSql.trimEnd().endsWith('ROLLBACK;')).toBe(true);
  });
});

describe('Batch 12 — Verified Reviews, Coupons & Loyalty', () => {
  it('computes honest average ratings without fake values', () => {
    expect(computeAverageRating([])).toEqual({ average: null, count: 0 });
    expect(computeAverageRating([5, 4, 4])).toEqual({ average: 4.3, count: 3 });
    expect(
      submitReviewSchema.safeParse({
        orderId: '11111111-1111-4111-8111-111111111111',
        productId: '22222222-2222-4222-8222-222222222222',
        rating: 5,
        title: 'Fits Latitude 5420',
        body: 'Tested clean and arrived well packed.',
      }).success
    ).toBe(true);
    expect(
      submitReviewSchema.safeParse({
        orderId: '11111111-1111-4111-8111-111111111111',
        productId: '22222222-2222-4222-8222-222222222222',
        rating: 6,
        title: '',
        body: 'Too high rating',
      }).success
    ).toBe(false);
  });

  it('enforces coupon caps, windows, quotas, and per-user limits', () => {
    expect(normalizeCouponCode(' repart10 ')).toBe('REPART10');
    expect(
      createCouponSchema.safeParse({
        code: 'huge90',
        discountType: 'percentage',
        discountValue: 90,
      }).success
    ).toBe(false);

    const rule = {
      code: 'SAVE10',
      discountType: 'percentage' as const,
      discountValue: 10,
      minOrderBdt: 1000,
      maxDiscountBdt: 300,
      usageLimit: 5,
      perUserLimit: 1,
      usedCount: 2,
      startsAt: '2026-01-01T00:00:00Z',
      endsAt: '2027-01-01T00:00:00Z',
      isActive: true,
    };
    const now = new Date('2026-06-01T00:00:00Z').getTime();
    expect(evaluateCouponForSubtotal(rule, 4000, 0, now)).toEqual({
      valid: true,
      discountBdt: 300,
    });
    expect(evaluateCouponForSubtotal(rule, 500, 0, now).valid).toBe(false);
    expect(evaluateCouponForSubtotal(rule, 4000, 1, now).valid).toBe(false);
    expect(evaluateCouponForSubtotal({ ...rule, usedCount: 5 }, 4000, 0, now).valid).toBe(false);
  });

  it('enforces loyalty earn, min-50, and 25% redemption cap', () => {
    expect(calculateEarnablePoints(999)).toBe(9);
    expect(calculateEarnablePoints(0)).toBe(0);
    expect(calculateMaxRedeemablePoints(40, 2000)).toBe(0);
    expect(calculateMaxRedeemablePoints(1000, 1000)).toBe(250);
    expect(validateLoyaltyRedemption(40, 200, 2000).valid).toBe(false);
    expect(validateLoyaltyRedemption(300, 500, 1000).valid).toBe(false);
    expect(validateLoyaltyRedemption(200, 500, 1000)).toEqual({
      valid: true,
      discountBdt: 200,
    });
  });
});

describe('Batch 13–15 — Notifications, Disputes & Monitoring', () => {
  it('maps event types, computes deterministic dedupe keys & backoff, and links entities', () => {
    expect(mapEventTypeToPreferenceKey('repair_status_updated')).toBe('inAppRepairs');
    expect(mapEventTypeToPreferenceKey('seller_status_updated')).toBe('inAppSellers');
    expect(mapEventTypeToPreferenceKey('payment_verified')).toBe('inAppOrders');
    expect(mapEventTypeToPreferenceKey('loyalty_adjusted')).toBe('inAppAccount');

    const k1 = buildNotificationDedupeKey({
      userId: 'u1',
      channel: 'email',
      eventType: 'order_placed',
      entityType: 'order',
      entityId: 'o1',
      title: 'Order placed',
      nowMs: 1_700_000_000_000,
    });
    const k2 = buildNotificationDedupeKey({
      userId: 'u1',
      channel: 'email',
      eventType: 'order_placed',
      entityType: 'order',
      entityId: 'o1',
      title: 'Order placed',
      nowMs: 1_700_000_010_000,
    });
    expect(k1).toBe(k2);
    expect(computeNextRetryDelaySeconds(0)).toBe(60);
    expect(computeNextRetryDelaySeconds(5)).toBeNull();

    expect(
      formatNotificationEntityLink('repair_job', '11111111-1111-4111-8111-111111111111')?.href
    ).toBe('/repairs/11111111-1111-4111-8111-111111111111');
    expect(formatNotificationEntityLink('seller_application', 'x')?.href).toBe('/seller');
  });

  it('validates dispute submissions and sanitizes structured error logs', () => {
    expect(
      submitDisputeSchema.safeParse({
        entityType: 'order',
        entityId: '11111111-1111-4111-8111-111111111111',
        category: 'delivery_issue',
        summary: 'Parcel arrived delayed with crushed box.',
      }).success
    ).toBe(true);
    expect(
      adminUpdateDisputeSchema.safeParse({
        disputeId: '11111111-1111-4111-8111-111111111111',
        status: 'resolved',
        priority: 'high',
        resolutionNote: 'Courier issue resolved.',
      }).success
    ).toBe(true);

    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    reportServerError(new Error('DB timeout'), { scope: 'checkout', userId: 'secret-uid' });
    expect(spy).toHaveBeenCalledTimes(1);
    const logged = String(spy.mock.calls[0]?.[0] ?? '');
    expect(logged).toContain('"hasUser":true');
    expect(logged).not.toContain('secret-uid');
    spy.mockRestore();
  });
});
