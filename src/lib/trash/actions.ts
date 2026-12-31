'use server';

import { revalidatePath } from 'next/cache';
import { getVerifiedStaffContext } from '@/lib/auth/staff';
import { writeAuditLog } from '@/lib/server/audit';
import { createAdminSupabaseClient } from '@/lib/supabase/admin';
import { isServiceRoleConfigured } from '@/lib/supabase/config';
import {
  isMissingTrashSchemaError,
  moveToTrashSchema,
  TRASH_RETENTION_MS,
  trashItemActionSchema,
  type TrashEntityType,
} from './validation';

export interface TrashActionState {
  status: 'idle' | 'error' | 'success';
  message?: string;
}

function tableFor(type: TrashEntityType): 'products' | 'buyback_requests' | 'part_requests' {
  if (type === 'product') return 'products';
  if (type === 'buyback_request') return 'buyback_requests';
  return 'part_requests';
}

function revalidateTrashPaths() {
  revalidatePath('/admin/trash');
  revalidatePath('/admin/products');
  revalidatePath('/admin/buybacks');
  revalidatePath('/admin/part-requests');
  revalidatePath('/parts');
  revalidatePath('/');
}

/**
 * Safely deletes a single trashed record permanently while protecting referential
 * integrity (products referenced by order_items stay archived rather than deleted).
 */
export async function permanentlyDeleteTrashRecord(
  admin: ReturnType<typeof createAdminSupabaseClient>,
  entityType: TrashEntityType,
  entityId: string
): Promise<{ deleted: boolean; blockedReason?: string }> {
  if (entityType === 'product') {
    const { data: refs } = await admin
      .from('order_items')
      .select('id')
      .eq('product_id', entityId)
      .limit(1);
    if (Array.isArray(refs) && refs.length > 0) {
      return {
        deleted: false,
        blockedReason: 'Product is linked to historical order items and must remain archived for financial integrity.',
      };
    }

    const { data: imgs } = await admin
      .from('product_images')
      .select('storage_path')
      .eq('product_id', entityId);

    const { error } = await admin
      .from('products')
      .delete()
      .eq('id', entityId)
      .not('deleted_at', 'is', null);

    if (error) {
      return { deleted: false, blockedReason: error.message };
    }

    const paths = (imgs ?? []).map((i) => String(i.storage_path)).filter(Boolean);
    if (paths.length > 0) {
      await admin.storage.from('product-images').remove(paths);
    }
    return { deleted: true };
  }

  const table = tableFor(entityType);
  if (entityType === 'buyback_request') {
    const { data: recs } = await admin
      .from('recovery_records')
      .select('id')
      .eq('buyback_request_id', entityId)
      .limit(1);
    if (Array.isArray(recs) && recs.length > 0) {
      return {
        deleted: false,
        blockedReason: 'Buyback request has recovery records and cannot be permanently purged.',
      };
    }
  }

  const { error } = await admin.from(table).delete().eq('id', entityId).not('deleted_at', 'is', null);
  if (error) return { deleted: false, blockedReason: error.message };
  return { deleted: true };
}

export async function purgeExpiredTrashRecords(
  admin: ReturnType<typeof createAdminSupabaseClient>,
  purgeAll = false
): Promise<{ deletedCount: number; skippedCount: number }> {
  const cutoffIso = new Date(Date.now() - TRASH_RETENTION_MS).toISOString();
  let deletedCount = 0;
  let skippedCount = 0;

  for (const entityType of ['product', 'buyback_request', 'part_request'] as const) {
    const table = tableFor(entityType);
    let query = admin.from(table).select('id').not('deleted_at', 'is', null).limit(100);
    if (!purgeAll) {
      query = query.lte('deleted_at', cutoffIso);
    }
    const { data, error } = await query;
    if (error || !Array.isArray(data)) continue;

    for (const row of data) {
      const res = await permanentlyDeleteTrashRecord(admin, entityType, String(row.id));
      if (res.deleted) deletedCount += 1;
      else skippedCount += 1;
    }
  }

  return { deletedCount, skippedCount };
}

export async function moveRecordToTrashAction(
  _prevState: TrashActionState,
  formData: FormData
): Promise<TrashActionState> {
  const staff = await getVerifiedStaffContext();
  if (!staff || !staff.isAdmin || !isServiceRoleConfigured()) {
    return { status: 'error', message: 'Unauthorized: admin access required.' };
  }

  const parsed = moveToTrashSchema.safeParse({
    entityType: formData.get('entityType'),
    entityId: formData.get('entityId'),
    reason: String(formData.get('reason') ?? ''),
  });
  if (!parsed.success) {
    return { status: 'error', message: parsed.error.issues[0]?.message ?? 'Invalid request.' };
  }

  const admin = createAdminSupabaseClient();
  const table = tableFor(parsed.data.entityType);
  const updates: Record<string, unknown> = {
    deleted_at: new Date().toISOString(),
    deleted_by: staff.userId,
    delete_reason: parsed.data.reason ?? '',
  };
  if (parsed.data.entityType === 'product') {
    updates.status = 'archived';
  }

  const { error } = await admin.from(table).update(updates).eq('id', parsed.data.entityId);
  if (error) {
    return {
      status: 'error',
      message: isMissingTrashSchemaError(error)
        ? 'Trash Bin schema is not activated yet (apply migration 0015).'
        : error.message,
    };
  }

  await writeAuditLog({
    actorId: staff.userId,
    action: 'record_moved_to_trash',
    entityType: parsed.data.entityType,
    entityId: parsed.data.entityId,
    newValues: { has_reason: Boolean(parsed.data.reason?.trim()) },
  });

  revalidateTrashPaths();
  return { status: 'success', message: 'Moved to Trash Bin (auto-deletes after 5 days).' };
}

export async function restoreFromTrashAction(
  _prevState: TrashActionState,
  formData: FormData
): Promise<TrashActionState> {
  const staff = await getVerifiedStaffContext();
  if (!staff || !staff.isAdmin || !isServiceRoleConfigured()) {
    return { status: 'error', message: 'Unauthorized: admin access required.' };
  }

  const parsed = trashItemActionSchema.safeParse({
    entityType: formData.get('entityType'),
    entityId: formData.get('entityId'),
  });
  if (!parsed.success) return { status: 'error', message: 'Invalid item reference.' };

  const admin = createAdminSupabaseClient();
  const table = tableFor(parsed.data.entityType);
  const { error } = await admin
    .from(table)
    .update({ deleted_at: null, deleted_by: null, delete_reason: '' })
    .eq('id', parsed.data.entityId);

  if (error) return { status: 'error', message: error.message };

  await writeAuditLog({
    actorId: staff.userId,
    action: 'record_restored_from_trash',
    entityType: parsed.data.entityType,
    entityId: parsed.data.entityId,
  });

  revalidateTrashPaths();
  return {
    status: 'success',
    message:
      parsed.data.entityType === 'product'
        ? 'Restored as Archived draft. Republish from Products when ready.'
        : 'Record restored from Trash Bin.',
  };
}

export async function permanentDeleteFromTrashAction(
  _prevState: TrashActionState,
  formData: FormData
): Promise<TrashActionState> {
  const staff = await getVerifiedStaffContext();
  if (!staff || !staff.isAdmin || !isServiceRoleConfigured()) {
    return { status: 'error', message: 'Unauthorized: admin access required.' };
  }

  const parsed = trashItemActionSchema.safeParse({
    entityType: formData.get('entityType'),
    entityId: formData.get('entityId'),
  });
  if (!parsed.success) return { status: 'error', message: 'Invalid item reference.' };

  const admin = createAdminSupabaseClient();
  const res = await permanentlyDeleteTrashRecord(
    admin,
    parsed.data.entityType,
    parsed.data.entityId
  );

  if (!res.deleted) {
    return { status: 'error', message: res.blockedReason ?? 'Could not permanently delete record.' };
  }

  await writeAuditLog({
    actorId: staff.userId,
    action: 'record_permanently_deleted',
    entityType: parsed.data.entityType,
    entityId: parsed.data.entityId,
  });

  revalidateTrashPaths();
  return { status: 'success', message: 'Record permanently deleted.' };
}

export async function emptyTrashBinAction(
  prevState: TrashActionState
): Promise<TrashActionState> {
  void prevState;
  const staff = await getVerifiedStaffContext();
  if (!staff || !staff.isAdmin || !isServiceRoleConfigured()) {
    return { status: 'error', message: 'Unauthorized: admin access required.' };
  }

  const admin = createAdminSupabaseClient();
  const { deletedCount, skippedCount } = await purgeExpiredTrashRecords(admin, true);

  await writeAuditLog({
    actorId: staff.userId,
    action: 'trash_bin_emptied',
    entityType: 'system',
    entityId: 'trash_bin',
    newValues: { deleted_count: deletedCount, skipped_count: skippedCount },
  });

  revalidateTrashPaths();
  return {
    status: 'success',
    message: `Deleted ${deletedCount} record(s).${skippedCount > 0 ? ` Preserved ${skippedCount} record(s) linked to financial/recovery history.` : ''}`,
  };
}
