import { isSupabaseConfigured } from '@/lib/supabase/config';
import { getServerAuthContext, type ServerAuthContext } from './session';

export interface VerifiedStaffContext extends ServerAuthContext {
  userId: string;
  isStaff: true;
}

/**
 * Resolves the current authenticated user on the server and returns the context
 * only when Supabase is configured, the user is signed in, and the user holds a
 * staff role (`admin` or `technician`) in `public.user_roles`.
 */
export async function getVerifiedStaffContext(): Promise<VerifiedStaffContext | null> {
  if (!isSupabaseConfigured()) return null;
  const auth = await getServerAuthContext();
  if (!auth.userId || !auth.isStaff) {
    return null;
  }
  return {
    ...auth,
    userId: auth.userId,
    isStaff: true,
  };
}
