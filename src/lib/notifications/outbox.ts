import crypto from 'node:crypto';

export interface OutboxDedupeInput {
  userId: string;
  channel: 'in_app' | 'email' | 'sms' | 'whatsapp';
  eventType: string;
  entityType: string;
  entityId: string;
  title: string;
  /** Time bucket in seconds (default 5 minutes) to suppress duplicates safely. */
  bucketSeconds?: number;
  nowMs?: number;
}

export function buildNotificationDedupeKey(input: OutboxDedupeInput): string {
  const bucketSeconds = Math.max(60, input.bucketSeconds ?? 300);
  const bucket = Math.floor((input.nowMs ?? Date.now()) / (bucketSeconds * 1000));
  const raw = `${input.userId}|${input.channel}|${input.eventType}|${input.entityType}|${input.entityId}|${input.title}|${bucket}`;
  return crypto.createHash('sha256').update(raw).digest('hex').slice(0, 40);
}

/**
 * Exponential retry delay capped at 60 minutes (max 5 attempts).
 */
export function computeNextRetryDelaySeconds(attemptCount: number): number | null {
  if (!Number.isInteger(attemptCount) || attemptCount < 0) return 60;
  if (attemptCount >= 5) return null;
  return Math.min(3600, 60 * Math.pow(3, attemptCount));
}
