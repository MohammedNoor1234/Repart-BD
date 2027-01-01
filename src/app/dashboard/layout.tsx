import { redirect } from 'next/navigation';
import { requireAuthenticatedUser } from '@/lib/auth/session';

export const dynamic = 'force-dynamic';

/**
 * Runs above `dashboard/loading.tsx` so unauthenticated visitors and administrators
 * receive an immediate server-side HTTP 307 redirect without flashing the customer skeleton.
 * Customers and technicians retain full access to the personal Customer Portal.
 */
export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const auth = await requireAuthenticatedUser('/dashboard');
  if (auth.configured && auth.isAdmin) {
    redirect('/admin/dashboard');
  }

  return <>{children}</>;
}
