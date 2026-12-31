import { z } from 'zod';

export const TRASH_RETENTION_DAYS = 5;
export const TRASH_RETENTION_MS = TRASH_RETENTION_DAYS * 24 * 60 * 60 * 1000;

export const TRASH_ENTITY_TYPES = ['product', 'buyback_request', 'part_request'] as const;
export type TrashEntityType = (typeof TRASH_ENTITY_TYPES)[number];

export const moveToTrashSchema = z.object({
  entityType: z.enum(TRASH_ENTITY_TYPES),
  entityId: z.string().uuid('Invalid record ID.'),
  reason: z.string().trim().max(300).optional().or(z.literal('')),
});

export const trashItemActionSchema = z.object({
  entityType: z.enum(TRASH_ENTITY_TYPES),
  entityId: z.string().uuid('Invalid record ID.'),
});

export function isMissingTrashSchemaError(
  err: { code?: string; message?: string } | null | undefined
): boolean {
  if (!err) return false;
  return (
    err.code === '42703' ||
    err.code === 'PGRST204' ||
    /deleted_at.*does not exist|could not find.*deleted_at/i.test(err.message ?? '')
  );
}

export function computeRemainingRetention(
  deletedAtIso: string,
  nowMs: number = Date.now()
): { expiresAtIso: string; remainingHours: number; expired: boolean; label: string } {
  const deletedMs = Date.parse(deletedAtIso);
  const expiresMs = Number.isFinite(deletedMs) ? deletedMs + TRASH_RETENTION_MS : nowMs;
  const remainingMs = expiresMs - nowMs;
  const remainingHours = Math.max(0, Math.ceil(remainingMs / (60 * 60 * 1000)));
  const expired = remainingMs <= 0;

  let label = 'Expired (queued for cleanup)';
  if (!expired) {
    const days = Math.floor(remainingHours / 24);
    const hrs = remainingHours % 24;
    label = days > 0 ? `${days}d ${hrs}h left` : `${hrs}h left`;
  }

  return {
    expiresAtIso: new Date(expiresMs).toISOString(),
    remainingHours,
    expired,
    label,
  };
}
