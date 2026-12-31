import Link from 'next/link';
import { AlertTriangle, LogOut, Plus, ShieldCheck } from 'lucide-react';
import { AdminSidebarNav } from '@/components/admin/AdminSidebarNav';
import { signOutAction } from '@/lib/auth/actions';
import { requireStaffUser } from '@/lib/auth/session';

export const dynamic = 'force-dynamic';

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  // Server-side authorization gate: redirects unauthenticated -> /auth/login, non-staff -> /auth/unauthorized
  const auth = await requireStaffUser('/admin');

  return (
    <div className="min-h-[78vh] bg-[#F8F6F2] py-8 sm:py-10">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        {/* Portal header matching the Customer Dashboard template */}
        <div className="flex flex-col justify-between gap-4 border-b border-[#E8E3DC] pb-6 sm:flex-row sm:items-end">
          <div>
            <div className="flex flex-wrap items-center gap-2 font-mono text-[10.5px] uppercase tracking-[0.1em] text-[#77736F]">
              <span>Admin Console</span>
              {auth.configured ? (
                auth.roles.map((role) => (
                  <span
                    key={role}
                    className={`rounded-full px-2 py-0.5 text-[10px] ${
                      role === 'admin'
                        ? 'bg-[#A83D42]/12 text-[#8E2F34]'
                        : role === 'technician'
                          ? 'bg-[#849B83]/18 text-[#2F4430]'
                          : 'bg-[#E8E3DC] text-[#242323]'
                    }`}
                  >
                    {role}
                  </span>
                ))
              ) : (
                <span className="rounded-full bg-[#E8E3DC] px-2 py-0.5 text-[10px] text-[#242323]">
                  Setup Pending
                </span>
              )}
              {auth.configured && (
                <span className="inline-flex items-center gap-1 rounded-full border border-[#849B83]/40 bg-[#849B83]/15 px-2 py-0.5 text-[10px] normal-case tracking-normal text-[#2F4430]">
                  <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                  <span>Staff Verified</span>
                </span>
              )}
            </div>
            <h1 className="mt-1.5 font-serif text-3xl tracking-[-0.02em] text-[#171717] sm:text-4xl">
              {auth.profile?.fullName || (auth.isAdmin ? 'Admin Console' : 'Staff Console')}
            </h1>
            <p className="text-xs text-[#77736F]">
              {auth.configured
                ? auth.email
                : 'Configure Supabase environment variables to load live operational records.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/parts"
              className="inline-flex items-center gap-1.5 rounded-full bg-[#171717] px-4 py-2 text-xs font-medium text-[#F8F6F2] transition-colors hover:bg-[#242323]"
            >
              <span>View Storefront</span>
            </Link>
            <Link
              href="/admin/products/new"
              className="inline-flex items-center gap-1.5 rounded-full bg-[#A83D42] px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-[#8E2F34]"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Add Product</span>
            </Link>
            {auth.configured && (
              <form action={signOutAction}>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#E8E3DC] bg-white px-4 py-2 text-xs font-medium text-[#242323] transition-colors hover:border-[#A83D42] hover:text-[#A83D42]"
                >
                  <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Sign Out</span>
                </button>
              </form>
            )}
          </div>
        </div>

        {/* Horizontal pill tab bar matching /dashboard (replaces vertical sidebar) */}
        <div className="mt-6 border-b border-[#E8E3DC] pb-2.5">
          <AdminSidebarNav />
        </div>

        {auth.mustChangePassword && (
          <div
            role="alert"
            className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#A83D42]/40 bg-[#A83D42]/10 px-4 py-3 text-xs text-[#8E2F34]"
          >
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                <strong>Password change required:</strong> You signed in with an initial password.
                Update it now to secure the operations console.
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

        <div className="mt-6 min-w-0">{children}</div>
      </div>
    </div>
  );
}
