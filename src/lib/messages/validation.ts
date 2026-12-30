import { z } from 'zod';

export const THREAD_ENTITY_TYPES = ['general', 'order', 'buyback'] as const;
export type ThreadEntityType = (typeof THREAD_ENTITY_TYPES)[number];

export const createThreadSchema = z.object({
  entityType: z.enum(THREAD_ENTITY_TYPES),
  entityId: z.string().uuid('Invalid reference ID.').optional().or(z.literal('')),
  entityReference: z.string().trim().max(60).optional().or(z.literal('')),
  subject: z.string().trim().min(4, 'Subject must be at least 4 characters.').max(140),
  body: z.string().trim().min(3, 'Message must be at least 3 characters.').max(2000),
});

export const replyMessageSchema = z.object({
  threadId: z.string().uuid('Invalid conversation identifier.'),
  body: z.string().trim().min(2, 'Reply must be at least 2 characters.').max(2000),
});

export const markThreadReadSchema = z.object({
  threadId: z.string().uuid('Invalid conversation identifier.'),
});

/**
 * Computes the only safe entity linkage values from validated input + a DB-verified reference.
 * Client-supplied entityReference strings are NEVER trusted.
 */
export function resolveVerifiedThreadEntity(input: {
  entityType: ThreadEntityType;
  entityId?: string | null;
  verifiedReference?: string | null;
}): {
  entityType: ThreadEntityType;
  entityId: string | null;
  entityReference: string | null;
} {
  const cleanId = (input.entityId ?? '').trim();
  if (input.entityType === 'general' || !cleanId) {
    return {
      entityType: 'general',
      entityId: null,
      entityReference: null,
    };
  }
  const cleanRef = (input.verifiedReference ?? '').trim();
  return {
    entityType: input.entityType,
    entityId: cleanId,
    entityReference: cleanRef || null,
  };
}

export function isMissingMessagingTableError(err: { code?: string; message?: string } | null): boolean {
  if (!err) return false;
  return (
    err.code === '42P01' ||
    err.code === 'PGRST205' ||
    /conversation_threads|conversation_messages/i.test(err.message ?? '') &&
      /does not exist|schema cache|not find/i.test(err.message ?? '')
  );
}
