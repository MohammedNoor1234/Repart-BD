'use server';

import { revalidatePath, unstable_noStore as noStore } from 'next/cache';
import { z } from 'zod';
import { getVerifiedStaffContext } from '@/lib/auth/staff';
import { writeAuditLog } from '@/lib/server/audit';
import { createAdminSupabaseClient } from '@/lib/supabase/admin';
import { isServiceRoleConfigured } from '@/lib/supabase/config';
import { sanitizePostgrestSearch } from '@/lib/supabase/search';

export interface AdminUserListRow {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  accountStatus: 'active' | 'suspended';
  roles: string[];
  orderCount: number;
  buybackCount: number;
  repairCount: number;
  createdAt: string;
}

export interface AdminUserDetail extends AdminUserListRow {
  preferredLocale: 'en' | 'bn';
  addresses: {
    id: string;
    label: string;
    recipientName: string;
    phone: string;
    division: string;
    district: string;
    area: string;
    streetAddress: string;
    isDefault: boolean;
  }[];
  orders: {
    id: string;
    orderNumber: string;
    status: string;
    paymentStatus: string;
    totalBdt: number;
    createdAt: string;
  }[];
  buybacks: {
    id: string;
    referenceCode: string;
    brandName: string;
    modelName: string;
    status: string;
    expectedPriceBdt: number | null;
    finalOfferBdt: number | null;
    createdAt: string;
  }[];
  repairs: {
    id: string;
    referenceCode: string;
    brandName: string;
    modelName: string;
    status: string;
    createdAt: string;
  }[];
}

export interface AdminUserActionState {
  status: 'idle' | 'error' | 'success';
  message?: string;
}

const setUserStatusSchema = z.object({
  userId: z.string().uuid('Invalid user ID.'),
  nextStatus: z.enum(['active', 'suspended']),
  reason: z.string().trim().max(240).optional().or(z.literal('')),
});

export async function getAdminUsersList(filters?: {
  query?: string;
  status?: 'all' | 'active' | 'suspended';
}): Promise<{ rows: AdminUserListRow[]; totalCount: number; error: string | null }> {
  noStore();
  const staff = await getVerifiedStaffContext();
  if (!staff || !staff.isAdmin || !isServiceRoleConfigured()) {
    return { rows: [], totalCount: 0, error: 'Administrator access required.' };
  }

  const admin = createAdminSupabaseClient();
  let query = admin
    .from('profiles')
    .select('id, full_name, email, phone, account_status, created_at', { count: 'exact' })
    .order('created_at', { ascending: false })
    .limit(100);

  if (filters?.status === 'active' || filters?.status === 'suspended') {
    query = query.eq('account_status', filters.status);
  }

  const cleanQuery = sanitizePostgrestSearch(filters?.query ?? '', 60);
  if (cleanQuery) {
    query = query.or(
      `full_name.ilike.%${cleanQuery}%,email.ilike.%${cleanQuery}%,phone.ilike.%${cleanQuery}%`
    );
  }

  const { data: profiles, count, error } = await query;
  if (error) {
    return { rows: [], totalCount: 0, error: error.message };
  }

  const userIds = (profiles ?? []).map((p) => String(p.id));
  if (userIds.length === 0) {
    return { rows: [], totalCount: count ?? 0, error: null };
  }

  const [rolesRes, ordersRes, buybacksRes, repairsRes] = await Promise.all([
    admin.from('user_roles').select('user_id, role').in('user_id', userIds),
    admin.from('orders').select('user_id').in('user_id', userIds),
    admin.from('buyback_requests').select('user_id').in('user_id', userIds),
    admin.from('repair_jobs').select('customer_id').in('customer_id', userIds),
  ]);

  const roleMap = new Map<string, string[]>();
  for (const r of rolesRes.data ?? []) {
    const uid = String(r.user_id);
    const list = roleMap.get(uid) ?? [];
    list.push(String(r.role));
    roleMap.set(uid, list);
  }

  const orderCounts = new Map<string, number>();
  for (const o of ordersRes.data ?? []) {
    const uid = String(o.user_id);
    orderCounts.set(uid, (orderCounts.get(uid) ?? 0) + 1);
  }

  const buybackCounts = new Map<string, number>();
  for (const b of buybacksRes.data ?? []) {
    const uid = String(b.user_id);
    buybackCounts.set(uid, (buybackCounts.get(uid) ?? 0) + 1);
  }

  const repairCounts = new Map<string, number>();
  for (const rep of repairsRes.data ?? []) {
    const uid = String(rep.customer_id);
    repairCounts.set(uid, (repairCounts.get(uid) ?? 0) + 1);
  }

  const rows: AdminUserListRow[] = (profiles ?? []).map((p) => {
    const id = String(p.id);
    return {
      id,
      fullName: String(p.full_name ?? ''),
      email: String(p.email ?? ''),
      phone: String(p.phone ?? ''),
      accountStatus: p.account_status === 'suspended' ? 'suspended' : 'active',
      roles: roleMap.get(id) ?? ['customer'],
      orderCount: orderCounts.get(id) ?? 0,
      buybackCount: buybackCounts.get(id) ?? 0,
      repairCount: repairCounts.get(id) ?? 0,
      createdAt: String(p.created_at),
    };
  });

  return { rows, totalCount: count ?? rows.length, error: null };
}

export async function getAdminUserDetail(userId: string): Promise<AdminUserDetail | null> {
  noStore();
  if (!z.string().uuid().safeParse(userId).success) return null;

  const staff = await getVerifiedStaffContext();
  if (!staff || !staff.isAdmin || !isServiceRoleConfigured()) return null;

  const admin = createAdminSupabaseClient();
  const [profileRes, rolesRes, addrRes, ordersRes, buybacksRes, repairsRes] = await Promise.all([
    admin
      .from('profiles')
      .select('id, full_name, email, phone, preferred_locale, account_status, created_at')
      .eq('id', userId)
      .maybeSingle(),
    admin.from('user_roles').select('role').eq('user_id', userId),
    admin
      .from('addresses')
      .select(
        'id, label, recipient_name, phone, division, district, area, street_address, is_default'
      )
      .eq('user_id', userId)
      .order('is_default', { ascending: false }),
    admin
      .from('orders')
      .select('id, order_number, status, payment_status, total_bdt, created_at')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(25),
    admin
      .from('buyback_requests')
      .select(
        'id, reference_code, brand_name, model_name, status, expected_price_bdt, final_offer_bdt, created_at'
      )
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(25),
    admin
      .from('repair_jobs')
      .select('id, reference_code, brand_name, model_name, status, created_at')
      .eq('customer_id', userId)
      .order('created_at', { ascending: false })
      .limit(25),
  ]);

  const p = profileRes.data;
  if (!p) return null;

  const orders = (ordersRes.data ?? []).map((o) => ({
    id: String(o.id),
    orderNumber: String(o.order_number ?? ''),
    status: String(o.status ?? 'pending'),
    paymentStatus: String(o.payment_status ?? 'unpaid'),
    totalBdt: Number(o.total_bdt ?? 0),
    createdAt: String(o.created_at),
  }));

  const buybacks = (buybacksRes.data ?? []).map((b) => ({
    id: String(b.id),
    referenceCode: String(b.reference_code ?? ''),
    brandName: String(b.brand_name ?? ''),
    modelName: String(b.model_name ?? ''),
    status: String(b.status ?? 'submitted'),
    expectedPriceBdt: b.expected_price_bdt != null ? Number(b.expected_price_bdt) : null,
    finalOfferBdt: b.final_offer_bdt != null ? Number(b.final_offer_bdt) : null,
    createdAt: String(b.created_at),
  }));

  const repairs = (repairsRes.data ?? []).map((r) => ({
    id: String(r.id),
    referenceCode: String(r.reference_code ?? ''),
    brandName: String(r.brand_name ?? ''),
    modelName: String(r.model_name ?? ''),
    status: String(r.status ?? 'intake'),
    createdAt: String(r.created_at),
  }));

  return {
    id: String(p.id),
    fullName: String(p.full_name ?? ''),
    email: String(p.email ?? ''),
    phone: String(p.phone ?? ''),
    preferredLocale: p.preferred_locale === 'bn' ? 'bn' : 'en',
    accountStatus: p.account_status === 'suspended' ? 'suspended' : 'active',
    roles: (rolesRes.data ?? []).map((r) => String(r.role)),
    orderCount: orders.length,
    buybackCount: buybacks.length,
    repairCount: repairs.length,
    createdAt: String(p.created_at),
    addresses: (addrRes.data ?? []).map((a) => ({
      id: String(a.id),
      label: String(a.label ?? ''),
      recipientName: String(a.recipient_name ?? ''),
      phone: String(a.phone ?? ''),
      division: String(a.division ?? ''),
      district: String(a.district ?? ''),
      area: String(a.area ?? ''),
      streetAddress: String(a.street_address ?? ''),
      isDefault: Boolean(a.is_default),
    })),
    orders,
    buybacks,
    repairs,
  };
}

export async function adminSetUserStatusAction(
  _prevState: AdminUserActionState,
  formData: FormData
): Promise<AdminUserActionState> {
  const staff = await getVerifiedStaffContext();
  if (!staff || !staff.isAdmin || !isServiceRoleConfigured()) {
    return { status: 'error', message: 'Unauthorized: administrator access required.' };
  }

  const parsed = setUserStatusSchema.safeParse({
    userId: formData.get('userId'),
    nextStatus: formData.get('nextStatus'),
    reason: String(formData.get('reason') ?? ''),
  });

  if (!parsed.success) {
    return { status: 'error', message: parsed.error.issues[0]?.message ?? 'Invalid request.' };
  }

  if (parsed.data.userId === staff.userId && parsed.data.nextStatus === 'suspended') {
    return { status: 'error', message: 'You cannot suspend your own administrator account.' };
  }

  const admin = createAdminSupabaseClient();
  const { data: targetRoles } = await admin
    .from('user_roles')
    .select('role')
    .eq('user_id', parsed.data.userId);
  const roles = (targetRoles ?? []).map((r) => String(r.role));
  if (parsed.data.nextStatus === 'suspended' && roles.includes('admin')) {
    return {
      status: 'error',
      message: 'Remove the admin role first before suspending an administrator account.',
    };
  }

  const { error } = await admin
    .from('profiles')
    .update({ account_status: parsed.data.nextStatus })
    .eq('id', parsed.data.userId);

  if (error) {
    return { status: 'error', message: error.message };
  }

  await writeAuditLog({
    actorId: staff.userId,
    action: parsed.data.nextStatus === 'suspended' ? 'user_suspended' : 'user_reactivated',
    entityType: 'profile',
    entityId: parsed.data.userId,
    newValues: {
      account_status: parsed.data.nextStatus,
      has_reason: Boolean(parsed.data.reason?.trim()),
    },
  });

  revalidatePath('/admin/users');
  revalidatePath(`/admin/users/${parsed.data.userId}`);
  return {
    status: 'success',
    message:
      parsed.data.nextStatus === 'suspended'
        ? 'Account suspended. Active protected actions are now blocked.'
        : 'Account reactivated successfully.',
  };
}
