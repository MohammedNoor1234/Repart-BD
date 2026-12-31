import { unstable_noStore as noStore } from 'next/cache';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import {
  DEFAULT_CUSTOMER_PREFERENCES,
  isMissingPhase4SchemaError,
  type CustomerPreferences,
} from './validation';

export interface CustomerPreferencesLoadResult {
  preferences: CustomerPreferences;
  migrationPending: boolean;
  error: string | null;
}

export async function getCustomerPreferences(
  userId: string,
  fallbackLocale: 'en' | 'bn' = 'en'
): Promise<CustomerPreferencesLoadResult> {
  noStore();
  const base: CustomerPreferences = {
    ...DEFAULT_CUSTOMER_PREFERENCES,
    preferredLocale: fallbackLocale,
  };
  if (!isSupabaseConfigured() || !userId) {
    return { preferences: base, migrationPending: false, error: null };
  }

  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase
    .from('customer_preferences')
    .select(
      'preferred_locale, default_division, default_district, default_service_method, compact_catalog_cards'
    )
    .eq('user_id', userId)
    .maybeSingle();

  if (error) {
    if (isMissingPhase4SchemaError(error, 'customer_preferences')) {
      return { preferences: base, migrationPending: true, error: null };
    }
    return { preferences: base, migrationPending: false, error: error.message };
  }

  if (!data) {
    return { preferences: base, migrationPending: false, error: null };
  }

  return {
    migrationPending: false,
    error: null,
    preferences: {
      preferredLocale: data.preferred_locale === 'bn' ? 'bn' : 'en',
      defaultDivision: (data.default_division || 'Dhaka') as CustomerPreferences['defaultDivision'],
      defaultDistrict: String(data.default_district || 'Dhaka'),
      defaultServiceMethod:
        data.default_service_method === 'pickup' || data.default_service_method === 'courier'
          ? data.default_service_method
          : 'dropoff',
      compactCatalogCards: Boolean(data.compact_catalog_cards),
    },
  };
}
