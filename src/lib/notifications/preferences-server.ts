'use server';

import { revalidatePath } from 'next/cache';
import { getServerAuthContext } from '@/lib/auth/session';
import { isMissingPhase4SchemaError } from '@/lib/preferences/validation';
import {
  enforceRateLimit,
  formatRateLimitError,
  RATE_LIMIT_RULES,
} from '@/lib/server/rate-limit';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import {
  DEFAULT_NOTIFICATION_PREFERENCES,
  notificationPreferencesSchema,
  type NotificationPreferences,
} from './preferences';

export interface NotificationPrefActionState {
  status: 'idle' | 'error' | 'success';
  message?: string;
}

export async function getCustomerNotificationPreferences(
  userId: string
): Promise<{
  preferences: NotificationPreferences;
  migrationPending: boolean;
}> {
  if (!isSupabaseConfigured() || !userId) {
    return { preferences: DEFAULT_NOTIFICATION_PREFERENCES, migrationPending: false };
  }

  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase
    .from('notification_preferences')
    .select(
      'in_app_orders, in_app_repairs, in_app_buybacks, in_app_sellers, in_app_account, in_app_promotions, email_opt_in, sms_opt_in, whatsapp_opt_in'
    )
    .eq('user_id', userId)
    .maybeSingle();

  if (error) {
    return {
      preferences: DEFAULT_NOTIFICATION_PREFERENCES,
      migrationPending: isMissingPhase4SchemaError(error, 'notification_preferences'),
    };
  }
  if (!data) {
    return { preferences: DEFAULT_NOTIFICATION_PREFERENCES, migrationPending: false };
  }

  return {
    migrationPending: false,
    preferences: {
      inAppOrders: Boolean(data.in_app_orders),
      inAppRepairs: Boolean(data.in_app_repairs),
      inAppBuybacks: Boolean(data.in_app_buybacks),
      inAppSellers: Boolean(data.in_app_sellers),
      inAppAccount: Boolean(data.in_app_account),
      inAppPromotions: Boolean(data.in_app_promotions),
      emailOptIn: Boolean(data.email_opt_in),
      smsOptIn: Boolean(data.sms_opt_in),
      whatsappOptIn: Boolean(data.whatsapp_opt_in),
    },
  };
}

export async function updateNotificationPreferencesAction(
  _prevState: NotificationPrefActionState,
  formData: FormData
): Promise<NotificationPrefActionState> {
  if (!isSupabaseConfigured()) {
    return { status: 'error', message: 'Supabase is not configured.' };
  }
  const auth = await getServerAuthContext();
  if (!auth.userId) {
    return { status: 'error', message: 'Please sign in to update notification preferences.' };
  }

  const rl = await enforceRateLimit(RATE_LIMIT_RULES.preferencesUpdate, auth.userId);
  if (!rl.allowed) {
    return { status: 'error', message: formatRateLimitError(rl.retryAfterSeconds) };
  }

  const parsed = notificationPreferencesSchema.safeParse({
    inAppOrders: formData.get('inAppOrders') === 'on',
    inAppRepairs: formData.get('inAppRepairs') === 'on',
    inAppBuybacks: formData.get('inAppBuybacks') === 'on',
    inAppSellers: formData.get('inAppSellers') === 'on',
    inAppAccount: formData.get('inAppAccount') === 'on',
    inAppPromotions: formData.get('inAppPromotions') === 'on',
    emailOptIn: formData.get('emailOptIn') === 'on',
    smsOptIn: formData.get('smsOptIn') === 'on',
    whatsappOptIn: formData.get('whatsappOptIn') === 'on',
  });

  if (!parsed.success) {
    return { status: 'error', message: 'Invalid notification preference payload.' };
  }

  const p = parsed.data;
  const supabase = await createServerSupabaseClient();
  const { error } = await supabase.from('notification_preferences').upsert(
    {
      user_id: auth.userId,
      in_app_orders: p.inAppOrders,
      in_app_repairs: p.inAppRepairs,
      in_app_buybacks: p.inAppBuybacks,
      in_app_sellers: p.inAppSellers,
      in_app_account: p.inAppAccount,
      in_app_promotions: p.inAppPromotions,
      email_opt_in: p.emailOptIn,
      sms_opt_in: p.smsOptIn,
      whatsapp_opt_in: p.whatsappOptIn,
    },
    { onConflict: 'user_id' }
  );

  if (error) {
    if (isMissingPhase4SchemaError(error, 'notification_preferences')) {
      return {
        status: 'error',
        message: 'Notification preferences unlock after applying draft migration 0014.',
      };
    }
    return { status: 'error', message: 'Could not save notification preferences right now.' };
  }

  revalidatePath('/dashboard');
  return { status: 'success', message: 'Notification preferences saved.' };
}
