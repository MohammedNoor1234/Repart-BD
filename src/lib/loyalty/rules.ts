import { z } from 'zod';

/**
 * Transparent RePart BD Loyalty Rules (matched 1:1 with migration 0014 SQL):
 * - Earn: 1 point per 100 BDT of net merchandise subtotal once delivered & paid.
 * - Value: 1 point = 1 BDT discount toward future product subtotals (not shipping).
 * - Min redemption: 50 points.
 * - Max redemption: 25% of post-coupon merchandise subtotal.
 */
export const LOYALTY_EARN_BDT_PER_POINT = 100;
export const LOYALTY_POINT_VALUE_BDT = 1;
export const LOYALTY_MIN_REDEEM_POINTS = 50;
export const LOYALTY_MAX_REDEEM_PCT = 0.25;

export function calculateEarnablePoints(netMerchandiseBdt: number): number {
  if (!Number.isFinite(netMerchandiseBdt) || netMerchandiseBdt <= 0) return 0;
  return Math.floor(netMerchandiseBdt / LOYALTY_EARN_BDT_PER_POINT);
}

export function calculateMaxRedeemablePoints(
  pointsBalance: number,
  postCouponSubtotalBdt: number
): number {
  if (
    !Number.isFinite(pointsBalance) ||
    pointsBalance < LOYALTY_MIN_REDEEM_POINTS ||
    !Number.isFinite(postCouponSubtotalBdt) ||
    postCouponSubtotalBdt <= 0
  ) {
    return 0;
  }
  const pctCap = Math.floor(postCouponSubtotalBdt * LOYALTY_MAX_REDEEM_PCT);
  if (pctCap < LOYALTY_MIN_REDEEM_POINTS) return 0;
  return Math.min(Math.floor(pointsBalance), pctCap);
}

export function validateLoyaltyRedemption(
  requestedPoints: number,
  pointsBalance: number,
  postCouponSubtotalBdt: number
): { valid: boolean; discountBdt: number; reason?: string } {
  const pts = Math.floor(requestedPoints);
  if (pts <= 0) return { valid: true, discountBdt: 0 };
  if (pts < LOYALTY_MIN_REDEEM_POINTS) {
    return {
      valid: false,
      discountBdt: 0,
      reason: `Minimum redemption is ${LOYALTY_MIN_REDEEM_POINTS} points.`,
    };
  }
  if (pts > pointsBalance) {
    return { valid: false, discountBdt: 0, reason: 'Requested points exceed your balance.' };
  }
  const cap = Math.floor(postCouponSubtotalBdt * LOYALTY_MAX_REDEEM_PCT);
  if (pts > cap) {
    return {
      valid: false,
      discountBdt: 0,
      reason: `At most ${cap} points (25% of subtotal) can be redeemed on this order.`,
    };
  }
  return { valid: true, discountBdt: pts * LOYALTY_POINT_VALUE_BDT };
}

export const adminAdjustLoyaltySchema = z.object({
  userEmail: z.string().trim().email('Enter a valid customer email.'),
  pointsDelta: z
    .number()
    .int()
    .refine((n) => n !== 0 && Math.abs(n) <= 50000, {
      message: 'Adjustment must be non-zero and within ±50,000 points.',
    }),
  reason: z
    .string()
    .trim()
    .min(5, 'Provide a clear audit reason (min 5 characters).')
    .max(240),
});
