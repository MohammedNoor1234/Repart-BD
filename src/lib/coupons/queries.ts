import { unstable_noStore as noStore } from 'next/cache';
import { getVerifiedStaffContext } from '@/lib/auth/staff';
import { isMissingPhase4SchemaError } from '@/lib/preferences/validation';
import { createAdminSupabaseClient } from '@/lib/supabase/admin';
import { isServiceRoleConfigured } from '@/lib/supabase/config';

export interface AdminCouponRow {
  id: string;
  code: string;
  description: string;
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
  createdAt: string;
}

export async function getAdminCouponsList(): Promise<{
  migrationPending: boolean;
  rows: AdminCouponRow[];
  error: string | null;
}> {
  noStore();
  const staff = await getVerifiedStaffContext();
  if (!staff || !staff.isAdmin || !isServiceRoleConfigured()) {
    return { migrationPending: false, rows: [], error: 'Admin access required.' };
  }

  const admin = createAdminSupabaseClient();
  const { data, error } = await admin
    .from('coupons')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(100);

  if (error) {
    return {
      migrationPending: isMissingPhase4SchemaError(error, 'coupons'),
      rows: [],
      error: isMissingPhase4SchemaError(error, 'coupons') ? null : error.message,
    };
  }

  return {
    migrationPending: false,
    error: null,
    rows: (data ?? []).map((c) => ({
      id: String(c.id),
      code: String(c.code),
      description: String(c.description ?? ''),
      discountType: c.discount_type === 'fixed_bdt' ? 'fixed_bdt' : 'percentage',
      discountValue: Number(c.discount_value),
      minOrderBdt: Number(c.min_order_bdt ?? 0),
      maxDiscountBdt:
        c.max_discount_bdt !== null && c.max_discount_bdt !== undefined
          ? Number(c.max_discount_bdt)
          : null,
      usageLimit:
        c.usage_limit !== null && c.usage_limit !== undefined ? Number(c.usage_limit) : null,
      perUserLimit: Number(c.per_user_limit ?? 1),
      usedCount: Number(c.used_count ?? 0),
      startsAt: c.starts_at ? String(c.starts_at) : null,
      endsAt: c.ends_at ? String(c.ends_at) : null,
      isActive: Boolean(c.is_active),
      createdAt: String(c.created_at ?? ''),
    })),
  };
}
