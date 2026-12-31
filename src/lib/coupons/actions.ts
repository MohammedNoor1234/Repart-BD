'use server';

import { revalidatePath } from 'next/cache';
import { getServerAuthContext } from '@/lib/auth/session';
import { getVerifiedStaffContext } from '@/lib/auth/staff';
import { isMissingPhase4SchemaError } from '@/lib/preferences/validation';
import { writeAuditLog } from '@/lib/server/audit';
import {
  enforceRateLimit,
  formatRateLimitError,
  RATE_LIMIT_RULES,
} from '@/lib/server/rate-limit';
import { createAdminSupabaseClient } from '@/lib/supabase/admin';
import { isServiceRoleConfigured } from '@/lib/supabase/config';
import {
  COUPON_CODE_REGEX,
  createCouponSchema,
  evaluateCouponForSubtotal,
  normalizeCouponCode,
  toggleCouponSchema,
} from './validation';

export interface CouponActionState {
  status: 'idle' | 'error' | 'success';
  message?: string;
}

export interface CouponPreviewResult {
  valid: boolean;
  code: string;
  discountBdt: number;
  message: string;
}

/**
 * Server-side coupon quote preview for signed-in checkout users.
 * Always re-enforced atomically inside PostgreSQL at order submission time.
 */
export async function previewCouponAction(
  rawCode: string,
  subtotalBdt: number
): Promise<CouponPreviewResult> {
  const code = normalizeCouponCode(rawCode);
  if (!COUPON_CODE_REGEX.test(code)) {
    return { valid: false, code, discountBdt: 0, message: 'Enter a valid promo code.' };
  }
  const auth = await getServerAuthContext();
  if (!auth.userId) {
    return { valid: false, code, discountBdt: 0, message: 'Please sign in to apply a promo code.' };
  }
  if (!isServiceRoleConfigured()) {
    return {
      valid: false,
      code,
      discountBdt: 0,
      message: 'Promo code validation is unavailable right now.',
    };
  }

  const rl = await enforceRateLimit(RATE_LIMIT_RULES.couponPreview, auth.userId);
  if (!rl.allowed) {
    return { valid: false, code, discountBdt: 0, message: formatRateLimitError(rl.retryAfterSeconds) };
  }

  const safeSubtotal = Math.max(0, Number.isFinite(subtotalBdt) ? subtotalBdt : 0);
  const admin = createAdminSupabaseClient();
  const { data: coupon, error } = await admin
    .from('coupons')
    .select(
      'id, code, discount_type, discount_value, min_order_bdt, max_discount_bdt, usage_limit, per_user_limit, used_count, starts_at, ends_at, is_active'
    )
    .eq('code', code)
    .maybeSingle();

  if (error) {
    return {
      valid: false,
      code,
      discountBdt: 0,
      message: isMissingPhase4SchemaError(error, 'coupons')
        ? 'Promo codes unlock after applying migration 0014.'
        : 'Unable to verify promo code right now.',
    };
  }

  if (!coupon) {
    return { valid: false, code, discountBdt: 0, message: 'Promo code not found.' };
  }

  const { data: usesData } = await admin
    .from('coupon_redemptions')
    .select('id')
    .eq('coupon_id', coupon.id)
    .eq('user_id', auth.userId)
    .eq('status', 'applied');

  const evaluation = evaluateCouponForSubtotal(
    {
      code: String(coupon.code),
      discountType: coupon.discount_type === 'fixed_bdt' ? 'fixed_bdt' : 'percentage',
      discountValue: Number(coupon.discount_value),
      minOrderBdt: Number(coupon.min_order_bdt ?? 0),
      maxDiscountBdt:
        coupon.max_discount_bdt !== null && coupon.max_discount_bdt !== undefined
          ? Number(coupon.max_discount_bdt)
          : null,
      usageLimit:
        coupon.usage_limit !== null && coupon.usage_limit !== undefined
          ? Number(coupon.usage_limit)
          : null,
      perUserLimit: Number(coupon.per_user_limit ?? 1),
      usedCount: Number(coupon.used_count ?? 0),
      startsAt: coupon.starts_at ? String(coupon.starts_at) : null,
      endsAt: coupon.ends_at ? String(coupon.ends_at) : null,
      isActive: Boolean(coupon.is_active),
    },
    safeSubtotal,
    usesData?.length ?? 0
  );

  if (!evaluation.valid) {
    return {
      valid: false,
      code,
      discountBdt: 0,
      message: evaluation.reason ?? 'Promo code is not eligible for this cart.',
    };
  }

  return {
    valid: true,
    code,
    discountBdt: evaluation.discountBdt,
    message: `Promo ${code} applied (−BDT ${evaluation.discountBdt.toFixed(0)} estimate; verified on submit).`,
  };
}

export async function adminCreateCouponAction(
  _prevState: CouponActionState,
  formData: FormData
): Promise<CouponActionState> {
  const staff = await getVerifiedStaffContext();
  if (!staff || !staff.isAdmin || !isServiceRoleConfigured()) {
    return { status: 'error', message: 'Unauthorized: admin privileges required.' };
  }

  const rawMax = String(formData.get('maxDiscountBdt') ?? '').trim();
  const rawLimit = String(formData.get('usageLimit') ?? '').trim();
  const parsed = createCouponSchema.safeParse({
    code: formData.get('code'),
    description: String(formData.get('description') ?? ''),
    discountType: formData.get('discountType'),
    discountValue: Number(formData.get('discountValue')),
    minOrderBdt: Number(formData.get('minOrderBdt') || 0),
    maxDiscountBdt: rawMax === '' ? null : Number(rawMax),
    usageLimit: rawLimit === '' ? null : Number(rawLimit),
    perUserLimit: Number(formData.get('perUserLimit') || 1),
    startsAt: String(formData.get('startsAt') ?? ''),
    endsAt: String(formData.get('endsAt') ?? ''),
    isActive: formData.get('isActive') !== 'off',
  });

  if (!parsed.success) {
    return { status: 'error', message: parsed.error.issues[0]?.message ?? 'Invalid coupon input.' };
  }

  const d = parsed.data;
  const admin = createAdminSupabaseClient();
  const { data: created, error } = await admin
    .from('coupons')
    .insert({
      code: d.code,
      description: d.description,
      discount_type: d.discountType,
      discount_value: d.discountValue,
      min_order_bdt: d.minOrderBdt,
      max_discount_bdt: d.maxDiscountBdt ?? null,
      usage_limit: d.usageLimit ?? null,
      per_user_limit: d.perUserLimit,
      starts_at: d.startsAt ? new Date(d.startsAt).toISOString() : null,
      ends_at: d.endsAt ? new Date(d.endsAt).toISOString() : null,
      is_active: d.isActive,
      created_by: staff.userId,
    })
    .select('id')
    .single();

  if (error) {
    if (isMissingPhase4SchemaError(error, 'coupons')) {
      return { status: 'error', message: 'Apply draft migration 0014 before creating coupons.' };
    }
    return {
      status: 'error',
      message: error.code === '23505' ? `Coupon "${d.code}" already exists.` : error.message,
    };
  }

  await writeAuditLog({
    actorId: staff.userId,
    action: 'coupon_created',
    entityType: 'coupon',
    entityId: created.id,
    newValues: { code: d.code, discount_type: d.discountType, discount_value: d.discountValue },
  });

  revalidatePath('/admin/coupons');
  return { status: 'success', message: `Coupon ${d.code} created.` };
}

export async function adminToggleCouponAction(
  _prevState: CouponActionState,
  formData: FormData
): Promise<CouponActionState> {
  const staff = await getVerifiedStaffContext();
  if (!staff || !staff.isAdmin || !isServiceRoleConfigured()) {
    return { status: 'error', message: 'Unauthorized: admin privileges required.' };
  }

  const parsed = toggleCouponSchema.safeParse({
    couponId: formData.get('couponId'),
    isActive: formData.get('isActive') === 'true',
  });
  if (!parsed.success) {
    return { status: 'error', message: 'Invalid coupon toggle request.' };
  }

  const admin = createAdminSupabaseClient();
  const { error } = await admin
    .from('coupons')
    .update({ is_active: parsed.data.isActive })
    .eq('id', parsed.data.couponId);

  if (error) return { status: 'error', message: error.message };

  await writeAuditLog({
    actorId: staff.userId,
    action: parsed.data.isActive ? 'coupon_activated' : 'coupon_deactivated',
    entityType: 'coupon',
    entityId: parsed.data.couponId,
    newValues: { is_active: parsed.data.isActive },
  });

  revalidatePath('/admin/coupons');
  return {
    status: 'success',
    message: parsed.data.isActive ? 'Coupon activated.' : 'Coupon deactivated.',
  };
}
