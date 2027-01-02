import { cache } from 'react';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import {
  AUTH_REALM_HEADER,
  isSupabaseConfigured,
  type AuthRealm,
} from '@/lib/supabase/config';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { isAdminRole, isStaffRole } from './redirects';
import type { AppRole, ProfileSummary } from '@/types/domain';

export type { ProfileSummary };

export interface ServerAuthContext {
  configured: boolean;
  realm: AuthRealm;
  userId: string | null;
  email: string | null;
  profile: ProfileSummary | null;
  roles: AppRole[];
  isStaff: boolean;
  isAdmin: boolean;
  mustChangePassword?: boolean;
}

async function resolveAuthContext(realm: AuthRealm): Promise<ServerAuthContext> {
  if (!isSupabaseConfigured()) {
    return {
      configured: false,
      realm,
      userId: null,
      email: null,
      profile: null,
      roles: [],
      isStaff: false,
      isAdmin: false,
    };
  }

  try {
    const supabase = await createServerSupabaseClient(realm);
    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();

    if (userError || !user) {
      return {
        configured: true,
        realm,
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
      realm,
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
    console.error(`Failed to resolve ${realm} server auth context:`, err);
    return {
      configured: true,
      realm,
      userId: null,
      email: null,
      profile: null,
      roles: [],
      isStaff: false,
      isAdmin: false,
    };
  }
}

async function resolveRequestRealm(): Promise<AuthRealm> {
  try {
    const h = await headers();
    return h.get(AUTH_REALM_HEADER) === 'admin' ? 'admin' : 'customer';
  } catch {
    return 'customer';
  }
}

/**
 * Resolves the auth context for the current request realm (stamped by middleware from
 * pathname: `/admin*` & `/api/admin*` -> `admin` cookie; all else -> customer cookie).
 */
export const getServerAuthContext = cache(async (): Promise<ServerAuthContext> => {
  const realm = await resolveRequestRealm();
  return resolveAuthContext(realm);
});

/**
 * Customer storefront auth context (explicitly reads default Supabase customer cookies only).
 */
export const getCustomerServerAuthContext = cache(
  async (): Promise<ServerAuthContext> => resolveAuthContext('customer')
);

/**
 * Isolated Admin Portal auth context (explicitly reads `sb-repart-admin-auth` cookie only).
 */
export const getAdminServerAuthContext = cache(
  async (): Promise<ServerAuthContext> => resolveAuthContext('admin')
);

export async function requireAuthenticatedUser(
  nextPath: string,
  loginPath = '/auth/login'
): Promise<ServerAuthContext> {
  const ctx = await getCustomerServerAuthContext();
  if (!ctx.configured || !ctx.userId) {
    redirect(`${loginPath}?next=${encodeURIComponent(nextPath)}`);
  }
  if (ctx.profile?.accountStatus === 'suspended') {
    redirect('/auth/unauthorized?reason=suspended');
  }
  return ctx;
}

export async function requireStaffUser(nextPath = '/admin/dashboard'): Promise<ServerAuthContext> {
  const ctx = await getAdminServerAuthContext();
  if (!ctx.configured || !ctx.userId) {
    redirect(`/admin/login?next=${encodeURIComponent(nextPath)}`);
  }
  if (ctx.profile?.accountStatus === 'suspended') {
    redirect('/auth/unauthorized?reason=suspended');
  }
  if (!ctx.isStaff) {
    redirect('/auth/unauthorized?reason=role');
  }
  return ctx;
}

export async function requireAdminUser(nextPath = '/admin/dashboard'): Promise<ServerAuthContext> {
  const ctx = await requireStaffUser(nextPath);
  if (!ctx.isAdmin) {
    redirect('/auth/unauthorized?reason=admin_only');
  }
  return ctx;
}
