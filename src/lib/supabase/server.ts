import { createServerClient, type CookieOptions } from '@supabase/ssr';
import { cookies, headers } from 'next/headers';
import {
  AUTH_COOKIE_MAX_AGE_SECONDS,
  AUTH_REALM_HEADER,
  getAdminCookieOptions,
  type AuthRealm,
} from './config';

async function resolveAuthRealm(explicitRealm?: AuthRealm): Promise<AuthRealm> {
  if (explicitRealm) return explicitRealm;
  try {
    const h = await headers();
    return h.get(AUTH_REALM_HEADER) === 'admin' ? 'admin' : 'customer';
  } catch {
    return 'customer';
  }
}

async function resolveIsHttps(): Promise<boolean> {
  try {
    const h = await headers();
    const proto = h.get('x-forwarded-proto')?.split(',')[0]?.trim().toLowerCase();
    if (proto === 'https') return true;
    if (proto === 'http') return false;
    const host = h.get('host')?.toLowerCase() ?? '';
    if (host.startsWith('localhost') || host.startsWith('127.0.0.1')) return false;
  } catch {
    // Fall through to site URL check
  }
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? '';
  return siteUrl.startsWith('https://');
}

/**
 * Creates a cookie-bound Supabase SSR client scoped strictly to either the
 * customer storefront cookie namespace or the isolated admin portal cookie namespace
 * (`sb-repart-admin-auth`).
 *
 * When `explicitRealm` is omitted, reads the internal `x-repart-auth-realm` header
 * unconditionally overwritten by middleware from `request.nextUrl.pathname`.
 */
export async function createServerSupabaseClient(explicitRealm?: AuthRealm) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !key) {
    throw new Error('Supabase server environment variables are not configured.');
  }

  const [realm, isHttps, cookieStore] = await Promise.all([
    resolveAuthRealm(explicitRealm),
    resolveIsHttps(),
    cookies(),
  ]);

  return createServerClient(url, key, {
    cookieOptions:
      realm === 'admin'
        ? getAdminCookieOptions(isHttps)
        : {
            path: '/',
            sameSite: 'lax' as const,
            httpOnly: false,
            maxAge: AUTH_COOKIE_MAX_AGE_SECONDS,
            secure: isHttps,
          },
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet: { name: string; value: string; options: CookieOptions }[]) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => {
            cookieStore.set(name, value, {
              ...options,
              path: options.path ?? '/',
              sameSite: options.sameSite ?? 'lax',
              secure: isHttps,
            });
          });
        } catch {
          // Server Components cannot mutate cookies during render; middleware handles session refresh.
        }
      },
    },
  });
}

export async function createCustomerSupabaseClient() {
  return createServerSupabaseClient('customer');
}

export async function createAdminRealmSupabaseClient() {
  return createServerSupabaseClient('admin');
}
