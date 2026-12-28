import Link from 'next/link';
import { ShieldCheck } from 'lucide-react';
import { AdminSidebarNav } from '@/components/admin/AdminSidebarNav';
import { requireStaffUser } from '@/lib/auth/session';

export const dynamic = 'force-dynamic';

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  // Server-side authorization gate: redirects unauthenticated -> /auth/login, non-staff -> /auth/unauthorized
  const auth = await requireStaffUser('/admin');

  return (
    <div className="min-h-[82vh] bg-[#F8F6F2] py-6 sm:py-8">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Unified light dashboard header matching /dashboard */}
        <div className="flex flex-col justify-between gap-4 border-b border-[#E8E3DC] pb-5 sm:flex-row sm:items-end">
          <div>
            <div className="flex flex-wrap items-center gap-2 font-mono text-[10.5px] uppercase tracking-[0.1em] text-[#77736F]">
              <span>Admin Operations Console</span>
              {auth.configured ? (
                auth.roles.map((role) => (
                  <span
                    key={role}
                    className={`rounded-full px-2 py-0.5 text-[10px] ${
                      role === 'admin'
                        ? 'bg-[#A83D42]/12 text-[#8E2F34]'
                        : 'bg-[#849B83]/18 text-[#2F4430]'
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
            </div>
            <p className="mt-1 text-xs text-[#77736F]">
              {auth.configured
                ? `Signed in as ${auth.email}`
                : 'Configure Supabase environment variables to load live operational records.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#849B83]/45 bg-[#849B83]/15 px-3 py-1.5 font-mono text-[10.5px] text-[#2F4430]">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{auth.configured ? 'Staff Verified' : 'RLS Gate Active'}</span>
            </span>
            <Link
              href="/parts"
              className="inline-flex items-center rounded-full border border-[#E8E3DC] bg-white px-3.5 py-1.5 text-xs font-medium text-[#171717] transition-colors hover:border-[#A83D42] hover:text-[#A83D42]"
            >
              View Storefront
            </Link>
          </div>
        </div>

        {/* Unified sidebar + content layout (light warm-ivory surface matching /dashboard) */}
        <div className="mt-6 flex flex-col gap-6 lg:flex-row lg:items-start">
          <aside className="w-full shrink-0 lg:sticky lg:top-24 lg:w-60">
            <div className="rounded-2xl border border-[#E8E3DC] bg-white p-2 sm:p-2.5">
              <AdminSidebarNav />
            </div>
          </aside>

          <div className="min-w-0 flex-1">{children}</div>
        </div>
      </div>
    </div>
  );
}
