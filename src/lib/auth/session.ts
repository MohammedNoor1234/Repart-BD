import { cache } from 'react';
import { redirect } from 'next/navigation';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { isAdminRole, isStaffRole } from './redirects';
import type { AppRole, ProfileSummary } from '@/types/domain';

export type { ProfileSummary };

export interface ServerAuthContext {
  configured: boolean;
  userId: string | null;
  email: string | null;
  profile: ProfileSummary | null;
  roles: AppRole[];
  isStaff: boolean;
  isAdmin: boolean;
  mustChangePassword?: boolean;
}

/**
 * Verifies the authenticated user on the server using supabase.auth.getUser()
 * (never trusts client-side cookies/metadata alone) and loads roles from public.user_roles.
 * Memoized per request with React `cache()` so RootLayout + pages share one lookup.
 */
export const getServerAuthContext = cache(async (): Promise<ServerAuthContext> => {
  if (!isSupabaseConfigured()) {
    return {
      configured: false,
      userId: null,
      email: null,
      profile: null,
      roles: [],
      isStaff: false,
      isAdmin: false,
    };
  }

  try {
    const supabase = await createServerSupabaseClient();
    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();

    if (userError || !user) {
      return {
        configured: true,
        userId: null,
        email: null,
        profile: null,
        roles: [],
        isStaff: false,
        isAdmin: false,
      };
    }

    const [profileRes, rolesRes] = await Promise.all([
      supabase
        .from('profiles')
        .select('id, full_name, email, phone, preferred_locale, account_status, created_at')
        .eq('id', user.id)
        .maybeSingle(),
      supabase.from('user_roles').select('role').eq('user_id', user.id),
    ]);

    const roles = ((rolesRes.data ?? []) as { role: AppRole }[]).map((r) => r.role);
    const p = profileRes.data;

    return {
      configured: true,
      userId: user.id,
      email: user.email ?? null,
      profile: p
        ? {
            id: p.id,
            fullName: p.full_name ?? '',
            email: p.email ?? user.email ?? '',
            phone: p.phone ?? '',
            preferredLocale: p.preferred_locale === 'bn' ? 'bn' : 'en',
            accountStatus: p.account_status === 'suspended' ? 'suspended' : 'active',
            createdAt: p.created_at,
          }
        : null,
      roles,
      isStaff: isStaffRole(roles),
      isAdmin: isAdminRole(roles),
      mustChangePassword: user.user_metadata?.must_change_password === true,
    };
  } catch (err) {
    console.error('Failed to resolve server auth context:', err);
    return {
      configured: true,
      userId: null,
      email: null,
      profile: null,
      roles: [],
      isStaff: false,
      isAdmin: false,
    };
  }
});

export async function requireAuthenticatedUser(
  nextPath: string,
  loginPath = '/auth/login'
): Promise<ServerAuthContext> {
  const ctx = await getServerAuthContext();
  // Fail closed: always redirect unauthenticated callers to login, even when Supabase env is unset.
  if (!ctx.configured || !ctx.userId) {
    redirect(`${loginPath}?next=${encodeURIComponent(nextPath)}`);
  }
  if (ctx.profile?.accountStatus === 'suspended') {
    redirect('/auth/unauthorized?reason=suspended');
  }
  return ctx;
}

export async function requireStaffUser(nextPath = '/admin/dashboard'): Promise<ServerAuthContext> {
  const ctx = await requireAuthenticatedUser(nextPath, '/admin/login');
  if (!ctx.isStaff) {
    redirect('/auth/unauthorized?reason=role');
  }
  return ctx;
}

export async function requireAdminUser(nextPath = '/admin/dashboard'): Promise<ServerAuthContext> {
  const ctx = await requireAuthenticatedUser(nextPath, '/admin/login');
  if (!ctx.isAdmin) {
    redirect('/auth/unauthorized?reason=admin_only');
  }
  return ctx;
}
