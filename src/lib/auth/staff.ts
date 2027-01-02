import { isSupabaseConfigured } from '@/lib/supabase/config';
import { getAdminServerAuthContext, type ServerAuthContext } from './session';

export interface VerifiedStaffContext extends ServerAuthContext {
  userId: string;
  isStaff: true;
}

/**
 * Resolves the current authenticated operator strictly from the isolated Admin Portal
 * cookie namespace (`sb-repart-admin-auth`) and verifies staff RBAC (`admin` or `technician`)
 * against `public.user_roles`.
 */
export async function getVerifiedStaffContext(): Promise<VerifiedStaffContext | null> {
  if (!isSupabaseConfigured()) return null;
  const auth = await getAdminServerAuthContext();
  if (!auth.userId || !auth.isStaff || auth.profile?.accountStatus === 'suspended') {
    return null;
  }
  return {
    ...auth,
    userId: auth.userId,
    isStaff: true,
  };
}
