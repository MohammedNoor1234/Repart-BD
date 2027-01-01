import { createClient } from '@supabase/supabase-js';

/**
 * Cookie-free public Supabase client for cacheable anonymous reads
 * (site settings, published announcements, public catalog metadata).
 * Never holds user sessions and never uses the service-role key.
 */
export function createPublicSupabaseClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !key) {
    throw new Error('Supabase public environment variables are not configured.');
  }

  return createClient(url, key, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
}
