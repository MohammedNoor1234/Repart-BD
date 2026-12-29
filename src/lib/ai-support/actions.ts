'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { bdPhoneRegex } from '@/lib/domain/validation';
import {
  RATE_LIMIT_RULES,
  enforceRateLimit,
  formatRateLimitError,
} from '@/lib/server/rate-limit';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { createServerSupabaseClient } from '@/lib/supabase/server';

export interface EscalationActionState {
  status: 'idle' | 'error' | 'success';
  message?: string;
}

const escalationSchema = z.object({
  name: z.string().trim().min(2, 'Enter your name.').max(80),
  email: z.string().trim().email('Enter a valid email address.').max(120),
  phone: z
    .string()
    .trim()
    .regex(bdPhoneRegex, 'Enter a valid Bangladeshi phone number.')
    .optional()
    .or(z.literal('')),
  summary: z.string().trim().min(8, 'Describe your issue briefly.').max(1800),
});

/**
 * Escalates an AI Support Assistant conversation straight into `public.contact_messages`
 * using strictly public INSERT columns compatible with migration 0008.
 */
export async function escalateSupportChatAction(
  _prevState: EscalationActionState,
  formData: FormData
): Promise<EscalationActionState> {
  if (!isSupabaseConfigured()) {
    return { status: 'error', message: 'Supabase is not configured.' };
  }

  const limit = await enforceRateLimit(RATE_LIMIT_RULES.contactSubmit);
  if (!limit.allowed) {
    return { status: 'error', message: formatRateLimitError(limit.retryAfterSeconds) };
  }

  const parsed = escalationSchema.safeParse({
    name: formData.get('name'),
    email: formData.get('email'),
    phone: String(formData.get('phone') ?? ''),
    summary: formData.get('summary'),
  });

  if (!parsed.success) {
    return {
      status: 'error',
      message: parsed.error.issues[0]?.message || 'Please check the escalation details.',
    };
  }

  const supabase = await createServerSupabaseClient();
  const { error } = await supabase.from('contact_messages').insert({
    name: parsed.data.name,
    email: parsed.data.email,
    phone: parsed.data.phone || null,
    subject: '[AI Support Escalation] Customer Assistance',
    message: parsed.data.summary,
  });

  if (error) {
    return { status: 'error', message: 'Could not escalate your request. Please try again.' };
  }

  revalidatePath('/admin');
  revalidatePath('/admin/messages');
  return {
    status: 'success',
    message: 'Escalated to our Dhaka support team. You will receive a reply by email or phone.',
  };
}
