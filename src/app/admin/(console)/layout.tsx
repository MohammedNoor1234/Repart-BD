import Link from 'next/link';
import { AlertTriangle } from 'lucide-react';
import { AdminPortalShell } from '@/components/admin/AdminSidebarNav';
import { getAdminNotificationsSnapshot } from '@/lib/admin/notifications';
import { requireStaffUser } from '@/lib/auth/session';

export const dynamic = 'force-dynamic';

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  // Server-side authorization gate against isolated `sb-repart-admin-auth` cookie
  const auth = await requireStaffUser('/admin/dashboard');
  const notifications = auth.configured ? await getAdminNotificationsSnapshot() : undefined;

  return (
    <AdminPortalShell
      operatorName={auth.profile?.fullName || (auth.isAdmin ? 'Admin Console' : 'Staff Console')}
      operatorEmail={auth.email ?? undefined}
      roles={auth.roles}
      configured={auth.configured}
      initialNotifications={notifications}
    >
      {auth.mustChangePassword && (
        <div
          role="alert"
          className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#A83D42]/40 bg-[#A83D42]/10 px-4 py-3 text-xs text-[#8E2F34]"
        >
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              <strong>Password change required:</strong> You signed in with an initial password.
              Update it now to secure the operations portal.
            </span>
          </div>
          <Link
            href="/admin/settings"
            className="shrink-0 rounded-full bg-[#A83D42] px-3.5 py-1.5 font-medium text-white hover:bg-[#8E2F34]"
          >
            Change Password
          </Link>
        </div>
      )}

      {children}
    </AdminPortalShell>
  );
}
