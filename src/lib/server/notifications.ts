import { createAdminSupabaseClient } from '@/lib/supabase/admin';
import { isServiceRoleConfigured } from '@/lib/supabase/config';
import { buildNotificationDedupeKey } from '@/lib/notifications/outbox';
import {
  getExternalMessagingChannelStatuses,
  mapEventTypeToPreferenceKey,
} from '@/lib/notifications/preferences';

export interface UserNotificationEntry {
  userId: string | null | undefined;
  title: string;
  body: string;
  eventType: string;
  entityType: string;
  entityId: string;
  /** Suppresses identical duplicate alerts within this window (seconds). Set 0 to disable. */
  dedupeWindowSeconds?: number;
}

const DEFAULT_DEDUPE_WINDOW_SECONDS = 300;

const PREF_COL_MAP = {
  inAppOrders: 'in_app_orders',
  inAppRepairs: 'in_app_repairs',
  inAppBuybacks: 'in_app_buybacks',
  inAppSellers: 'in_app_sellers',
  inAppAccount: 'in_app_account',
  inAppPromotions: 'in_app_promotions',
} as const;

/**
 * Writes an in-app notification row to `public.notifications` on a best-effort
 * basis using the server-only service-role client. Respects migration 0014
 * `notification_preferences` when available (failing open for critical alerts if
 * migration is pending), logs unconfigured external opt-ins honestly to outbox
 * without faking delivery, and suppresses duplicates inside the dedupe window.
 */
export async function writeUserNotification(entry: UserNotificationEntry): Promise<void> {
  if (!entry.userId || !isServiceRoleConfigured()) return;
  try {
    const admin = createAdminSupabaseClient();
    const windowSeconds = entry.dedupeWindowSeconds ?? DEFAULT_DEDUPE_WINDOW_SECONDS;

    // Best-effort preference check (never throws if migration 0014 is unapplied).
    let allowInApp = true;
    let prefRow: Record<string, boolean> | null = null;
    try {
      const { data, error: prefErr } = await admin
        .from('notification_preferences')
        .select(
          'in_app_orders, in_app_repairs, in_app_buybacks, in_app_sellers, in_app_account, in_app_promotions, email_opt_in, sms_opt_in, whatsapp_opt_in'
        )
        .eq('user_id', entry.userId)
        .maybeSingle();
      if (!prefErr && data) {
        prefRow = data as Record<string, boolean>;
        const prefKey = mapEventTypeToPreferenceKey(entry.eventType);
        if (prefKey && prefKey in PREF_COL_MAP) {
          const col = PREF_COL_MAP[prefKey as keyof typeof PREF_COL_MAP];
          if (data[col] === false) allowInApp = false;
        }
      }
    } catch {
      // Ignore if migration 0014 not applied yet.
    }

    if (!allowInApp) {
      return;
    }

    if (windowSeconds > 0) {
      const sinceIso = new Date(Date.now() - windowSeconds * 1000).toISOString();
      const { data: existing, error: dedupeError } = await admin
        .from('notifications')
        .select('id')
        .eq('user_id', entry.userId)
        .eq('event_type', entry.eventType)
        .eq('entity_type', entry.entityType)
        .eq('entity_id', entry.entityId)
        .eq('title', entry.title)
        .gte('created_at', sinceIso)
        .limit(1);

      if (!dedupeError && Array.isArray(existing) && existing.length > 0) {
        return;
      }
    }

    const { error } = await admin.from('notifications').insert({
      user_id: entry.userId,
      title: entry.title,
      body: entry.body,
      event_type: entry.eventType,
      entity_type: entry.entityType,
      entity_id: entry.entityId,
    });
    if (error) {
      console.error('Notification insert failed:', error);
    }

    // Record honest outbox audit entries for opted-in external channels when 0014 exists.
    if (prefRow) {
      const extStatuses = getExternalMessagingChannelStatuses();
      for (const ch of extStatuses) {
        const optedIn =
          ch.channel === 'email'
            ? prefRow.email_opt_in
            : ch.channel === 'sms'
              ? prefRow.sms_opt_in
              : prefRow.whatsapp_opt_in;
        if (!optedIn) continue;
        const dedupeKey = buildNotificationDedupeKey({
          userId: entry.userId,
          channel: ch.channel,
          eventType: entry.eventType,
          entityType: entry.entityType,
          entityId: entry.entityId,
          title: entry.title,
          bucketSeconds: windowSeconds || 300,
        });
        try {
          await admin.from('notification_outbox').upsert(
            {
              user_id: entry.userId,
              channel: ch.channel,
              event_type: entry.eventType,
              entity_type: entry.entityType,
              entity_id: entry.entityId,
              title: entry.title,
              body: entry.body,
              dedupe_key: dedupeKey,
              status: ch.configured ? 'pending' : 'skipped_unconfigured',
              last_error: ch.configured
                ? ''
                : `Missing provider config: ${ch.missingEnvVars.join(', ')}`,
            },
            { onConflict: 'dedupe_key', ignoreDuplicates: true }
          );
        } catch {
          // Optional migration 0014 outbox table.
        }
      }
    }
  } catch (err) {
    console.error('Notification insert failed:', err);
  }
}
