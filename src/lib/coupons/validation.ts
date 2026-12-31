import { z } from 'zod';

export const COUPON_CODE_REGEX = /^[A-Z0-9_-]{3,32}$/;

export const createCouponSchema = z
  .object({
    code: z
      .string()
      .trim()
      .transform((v) => v.toUpperCase())
      .refine((v) => COUPON_CODE_REGEX.test(v), {
        message: 'Coupon code must be 3–32 characters (A–Z, 0–9, _, -).',
      }),
    description: z.string().trim().max(240).default(''),
    discountType: z.enum(['percentage', 'fixed_bdt']),
    discountValue: z.number().finite().positive('Discount value must be greater than 0.'),
    minOrderBdt: z.number().finite().min(0, 'Minimum order cannot be negative.').default(0),
    maxDiscountBdt: z.number().finite().positive().nullable().optional(),
    usageLimit: z.number().int().positive().nullable().optional(),
    perUserLimit: z.number().int().min(1).max(50).default(1),
    startsAt: z.string().trim().optional().or(z.literal('')),
    endsAt: z.string().trim().optional().or(z.literal('')),
    isActive: z.boolean().default(true),
  })
  .superRefine((val, ctx) => {
    if (val.discountType === 'percentage' && val.discountValue > 50) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['discountValue'],
        message: 'Percentage discount cannot exceed 50%.',
      });
    }
    if (val.startsAt && val.endsAt) {
      const s = new Date(val.startsAt).getTime();
      const e = new Date(val.endsAt).getTime();
      if (Number.isFinite(s) && Number.isFinite(e) && e <= s) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['endsAt'],
          message: 'End date must be after start date.',
        });
      }
    }
  });

export const toggleCouponSchema = z.object({
  couponId: z.string().uuid(),
  isActive: z.boolean(),
});

export interface CouponRule {
  code: string;
  discountType: 'percentage' | 'fixed_bdt';
  discountValue: number;
  minOrderBdt: number;
  maxDiscountBdt: number | null;
  usageLimit: number | null;
  perUserLimit: number;
  usedCount: number;
  startsAt: string | null;
  endsAt: string | null;
  isActive: boolean;
}

export interface CouponEvaluationResult {
  valid: boolean;
  discountBdt: number;
  reason?: string;
}

function roundBdt(n: number): number {
  return Math.round(n * 100) / 100;
}

export function normalizeCouponCode(raw: string | null | undefined): string {
  return (raw ?? '').trim().toUpperCase();
}

export function evaluateCouponForSubtotal(
  coupon: CouponRule,
  subtotalBdt: number,
  userPreviousUses: number,
  nowMs: number = Date.now()
): CouponEvaluationResult {
  if (!coupon.isActive) {
    return { valid: false, discountBdt: 0, reason: 'This promo code is currently inactive.' };
  }
  if (coupon.startsAt && new Date(coupon.startsAt).getTime() > nowMs) {
    return { valid: false, discountBdt: 0, reason: 'This promo code is not active yet.' };
  }
  if (coupon.endsAt && new Date(coupon.endsAt).getTime() < nowMs) {
    return { valid: false, discountBdt: 0, reason: 'This promo code has expired.' };
  }
  if (subtotalBdt < coupon.minOrderBdt) {
    return {
      valid: false,
      discountBdt: 0,
      reason: `Minimum order subtotal of BDT ${coupon.minOrderBdt.toFixed(0)} is required.`,
    };
  }
  if (coupon.usageLimit !== null && coupon.usedCount >= coupon.usageLimit) {
    return { valid: false, discountBdt: 0, reason: 'This promo code has reached its usage limit.' };
  }
  if (userPreviousUses >= coupon.perUserLimit) {
    return {
      valid: false,
      discountBdt: 0,
      reason: 'You have already used this promo code the maximum allowed number of times.',
    };
  }

  let discount =
    coupon.discountType === 'percentage'
      ? roundBdt(subtotalBdt * (coupon.discountValue / 100))
      : roundBdt(coupon.discountValue);

  if (coupon.discountType === 'percentage' && coupon.maxDiscountBdt !== null) {
    discount = Math.min(discount, coupon.maxDiscountBdt);
  }
  discount = Math.max(0, Math.min(discount, roundBdt(subtotalBdt)));
  return { valid: true, discountBdt: discount };
}
