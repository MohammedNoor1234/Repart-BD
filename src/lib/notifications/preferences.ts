import { z } from 'zod';

export const notificationPreferencesSchema = z.object({
  inAppOrders: z.boolean(),
  inAppRepairs: z.boolean(),
  inAppBuybacks: z.boolean(),
  inAppSellers: z.boolean(),
  inAppAccount: z.boolean(),
  inAppPromotions: z.boolean(),
  emailOptIn: z.boolean(),
  smsOptIn: z.boolean(),
  whatsappOptIn: z.boolean(),
});

export type NotificationPreferences = z.infer<typeof notificationPreferencesSchema>;

export const DEFAULT_NOTIFICATION_PREFERENCES: NotificationPreferences = {
  inAppOrders: true,
  inAppRepairs: true,
  inAppBuybacks: true,
  inAppSellers: true,
  inAppAccount: true,
  inAppPromotions: false,
  emailOptIn: false,
  smsOptIn: false,
  whatsappOptIn: false,
};

export interface ExternalChannelStatus {
  channel: 'email' | 'sms' | 'whatsapp';
  label: string;
  configured: boolean;
  missingEnvVars: string[];
}

/**
 * Honest external messaging provider readiness check.
 * Never fabricates email/SMS/WhatsApp delivery when real credentials are absent.
 */
export function getExternalMessagingChannelStatuses(): ExternalChannelStatus[] {
  const emailMissing: string[] = [];
  if (!process.env.RESEND_API_KEY) emailMissing.push('RESEND_API_KEY');
  if (!process.env.EMAIL_FROM_ADDRESS) emailMissing.push('EMAIL_FROM_ADDRESS');

  const smsMissing: string[] = [];
  if (!process.env.BD_SMS_PROVIDER_URL) smsMissing.push('BD_SMS_PROVIDER_URL');
  if (!process.env.BD_SMS_API_KEY) smsMissing.push('BD_SMS_API_KEY');

  const waMissing: string[] = [];
  if (!process.env.WHATSAPP_API_TOKEN) waMissing.push('WHATSAPP_API_TOKEN');
  if (!process.env.WHATSAPP_PHONE_NUMBER_ID) waMissing.push('WHATSAPP_PHONE_NUMBER_ID');

  return [
    {
      channel: 'email',
      label: 'Transactional Email',
      configured: emailMissing.length === 0,
      missingEnvVars: emailMissing,
    },
    {
      channel: 'sms',
      label: 'Bangladesh SMS Alerts',
      configured: smsMissing.length === 0,
      missingEnvVars: smsMissing,
    },
    {
      channel: 'whatsapp',
      label: 'WhatsApp Business Alerts',
      configured: waMissing.length === 0,
      missingEnvVars: waMissing,
    },
  ];
}

export function mapEventTypeToPreferenceKey(
  eventType: string
): keyof NotificationPreferences | null {
  const e = eventType.toLowerCase();
  if (e.includes('order') || e.includes('payment') || e.includes('shipment') || e.includes('refund')) {
    return 'inAppOrders';
  }
  if (e.includes('repair')) return 'inAppRepairs';
  if (e.includes('buyback') || e.includes('inspection') || e.includes('quote')) {
    return 'inAppBuybacks';
  }
  if (e.includes('seller')) return 'inAppSellers';
  if (e.includes('promo') || e.includes('coupon')) return 'inAppPromotions';
  if (e.includes('loyalty') || e.includes('account') || e.includes('password')) {
    return 'inAppAccount';
  }
  return null;
}
