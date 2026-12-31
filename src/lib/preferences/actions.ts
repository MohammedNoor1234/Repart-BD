'use server';

import { revalidatePath } from 'next/cache';
import { getServerAuthContext } from '@/lib/auth/session';
import {
  enforceRateLimit,
  formatRateLimitError,
  RATE_LIMIT_RULES,
} from '@/lib/server/rate-limit';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { customerPreferencesSchema, isMissingPhase4SchemaError } from './validation';

export interface PreferencesActionState {
  status: 'idle' | 'error' | 'success';
  message?: string;
}

export async function updateCustomerPreferencesAction(
  _prevState: PreferencesActionState,
  formData: FormData
): Promise<PreferencesActionState> {
  if (!isSupabaseConfigured()) {
    return { status: 'error', message: 'Supabase is not configured.' };
  }
  const auth = await getServerAuthContext();
  if (!auth.userId) {
    return { status: 'error', message: 'Please sign in to save your preferences.' };
  }

  const rl = await enforceRateLimit(RATE_LIMIT_RULES.preferencesUpdate, auth.userId);
  if (!rl.allowed) {
    return { status: 'error', message: formatRateLimitError(rl.retryAfterSeconds) };
  }

  const parsed = customerPreferencesSchema.safeParse({
    preferredLocale: formData.get('preferredLocale'),
    defaultDivision: formData.get('defaultDivision'),
    defaultDistrict: formData.get('defaultDistrict'),
    defaultServiceMethod: formData.get('defaultServiceMethod'),
    compactCatalogCards: formData.get('compactCatalogCards') === 'on',
  });

  if (!parsed.success) {
    return {
      status: 'error',
      message: parsed.error.issues[0]?.message ?? 'Please review your preference selections.',
    };
  }

  const supabase = await createServerSupabaseClient();

  // Always keep base profiles.preferred_locale synchronized and check for errors honestly.
  const { error: profileError } = await supabase
    .from('profiles')
    .update({ preferred_locale: parsed.data.preferredLocale })
    .eq('id', auth.userId);

  if (profileError) {
    console.error('Profile locale preference update failed:', profileError.message);
    return { status: 'error', message: 'Unable to save your language preference right now.' };
  }

  const { error } = await supabase.from('customer_preferences').upsert(
    {
      user_id: auth.userId,
      preferred_locale: parsed.data.preferredLocale,
      default_division: parsed.data.defaultDivision,
      default_district: parsed.data.defaultDistrict,
      default_service_method: parsed.data.defaultServiceMethod,
      compact_catalog_cards: parsed.data.compactCatalogCards,
    },
    { onConflict: 'user_id' }
  );

  if (error) {
    if (isMissingPhase4SchemaError(error, 'customer_preferences')) {
      revalidatePath('/dashboard');
      return {
        status: 'success',
        message:
          'Language preference saved to your profile. Extended delivery/display defaults unlock after applying migration 0014.',
      };
    }
    return { status: 'error', message: 'Unable to save preferences right now.' };
  }

  revalidatePath('/dashboard');
  revalidatePath('/checkout');
  revalidatePath('/repairs');
  return { status: 'success', message: 'Preferences saved to your account.' };
}
