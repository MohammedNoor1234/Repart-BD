import { unstable_noStore as noStore } from 'next/cache';
import { getVerifiedStaffContext } from '@/lib/auth/staff';
import { createAdminSupabaseClient } from '@/lib/supabase/admin';
import { isServiceRoleConfigured } from '@/lib/supabase/config';
import {
  computeRemainingRetention,
  isMissingTrashSchemaError,
  type TrashEntityType,
} from './validation';

export interface TrashBinRow {
  entityType: TrashEntityType;
  entityId: string;
  label: string;
  meta: string;
  deletedAt: string;
  deleteReason: string;
  remainingLabel: string;
  expired: boolean;
}

export async function getAdminTrashBinItems(): Promise<{
  migrationPending: boolean;
  rows: TrashBinRow[];
  error: string | null;
}> {
  noStore();
  const staff = await getVerifiedStaffContext();
  if (!staff || !staff.isAdmin || !isServiceRoleConfigured()) {
    return { migrationPending: false, rows: [], error: 'Administrator access required.' };
  }

  const admin = createAdminSupabaseClient();
  const [prodRes, bbRes, prRes] = await Promise.all([
    admin
      .from('products')
      .select('id, name, sku, deleted_at, delete_reason')
      .not('deleted_at', 'is', null)
      .order('deleted_at', { ascending: false })
      .limit(100),
    admin
      .from('buyback_requests')
      .select('id, reference_code, brand_name, model_name, deleted_at, delete_reason')
      .not('deleted_at', 'is', null)
      .order('deleted_at', { ascending: false })
      .limit(100),
    admin
      .from('part_requests')
      .select('id, part_name, brand_model, deleted_at, delete_reason')
      .not('deleted_at', 'is', null)
      .order('deleted_at', { ascending: false })
      .limit(100),
  ]);

  if (
    isMissingTrashSchemaError(prodRes.error) ||
    isMissingTrashSchemaError(bbRes.error) ||
    isMissingTrashSchemaError(prRes.error)
  ) {
    return { migrationPending: true, rows: [], error: null };
  }

  if (prodRes.error || bbRes.error || prRes.error) {
    return {
      migrationPending: false,
      rows: [],
      error:
        prodRes.error?.message ||
        bbRes.error?.message ||
        prRes.error?.message ||
        'Unable to load Trash Bin.',
    };
  }

  const rows: TrashBinRow[] = [];

  for (const p of prodRes.data ?? []) {
    const deletedAt = String(p.deleted_at);
    const rem = computeRemainingRetention(deletedAt);
    rows.push({
      entityType: 'product',
      entityId: String(p.id),
      label: String(p.name ?? 'Product'),
      meta: `SKU: ${String(p.sku ?? '—')}`,
      deletedAt,
      deleteReason: String(p.delete_reason ?? ''),
      remainingLabel: rem.label,
      expired: rem.expired,
    });
  }

  for (const b of bbRes.data ?? []) {
    const deletedAt = String(b.deleted_at);
    const rem = computeRemainingRetention(deletedAt);
    rows.push({
      entityType: 'buyback_request',
      entityId: String(b.id),
      label: `${String(b.brand_name ?? '')} ${String(b.model_name ?? '')}`.trim() || 'Buyback Request',
      meta: `Ref: ${String(b.reference_code ?? '—')}`,
      deletedAt,
      deleteReason: String(b.delete_reason ?? ''),
      remainingLabel: rem.label,
      expired: rem.expired,
    });
  }

  for (const r of prRes.data ?? []) {
    const deletedAt = String(r.deleted_at);
    const rem = computeRemainingRetention(deletedAt);
    rows.push({
      entityType: 'part_request',
      entityId: String(r.id),
      label: String(r.part_name ?? 'Part Request'),
      meta: String(r.brand_model ?? '—'),
      deletedAt,
      deleteReason: String(r.delete_reason ?? ''),
      remainingLabel: rem.label,
      expired: rem.expired,
    });
  }

  rows.sort((a, b) => Date.parse(b.deletedAt) - Date.parse(a.deletedAt));
  return { migrationPending: false, rows, error: null };
}
