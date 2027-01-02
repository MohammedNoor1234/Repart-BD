/**
 * Isolated cookie namespace for the standalone Admin Portal (`/admin*`, `/api/admin*`).
 * Keeps staff/admin authentication completely independent from the customer storefront
 * cookie (`sb-<project-ref>-auth-token`) so both sessions can stay active simultaneously
 * in the same browser without overwriting or logging each other out.
 */
export const ADMIN_AUTH_COOKIE_NAME = 'sb-repart-admin-auth';
export const AUTH_REALM_HEADER = 'x-repart-auth-realm';
export const AUTH_COOKIE_MAX_AGE_SECONDS = 400 * 24 * 60 * 60;

export type AuthRealm = 'customer' | 'admin';

export function getAdminCookieOptions(secure: boolean) {
  return {
    name: ADMIN_AUTH_COOKIE_NAME,
    path: '/',
    sameSite: 'lax' as const,
    httpOnly: false,
    maxAge: AUTH_COOKIE_MAX_AGE_SECONDS,
    secure,
  };
}

export function isAdminRealmPath(pathname: string | null | undefined): boolean {
  if (!pathname) return false;
  return (
    pathname === '/admin' ||
    pathname.startsWith('/admin/') ||
    pathname === '/api/admin' ||
    pathname.startsWith('/api/admin/')
  );
}

export function isSupabaseConfigured(): boolean {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !anonKey) {
    return false;
  }

  if (
    url.includes('your-project-ref') ||
    anonKey.includes('your-public-anon-key')
  ) {
    return false;
  }

  return url.startsWith('https://') || url.startsWith('http://');
}

export function isServiceRoleConfigured(): boolean {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  return Boolean(key && !key.includes('your-service-role-key'));
}
