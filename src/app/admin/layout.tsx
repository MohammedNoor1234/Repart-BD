import { ShieldCheck } from 'lucide-react';
import { AdminSidebarNav } from '@/components/admin/AdminSidebarNav';
import { requireStaffUser } from '@/lib/auth/session';

export const dynamic = 'force-dynamic';

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  // Server-side authorization gate: redirects unauthenticated -> /auth/login, non-staff -> /auth/unauthorized
  const auth = await requireStaffUser('/admin');

  return (
    <div className="min-h-[82vh] bg-[#F8F6F2]">
      <div className="mx-auto flex max-w-7xl flex-col lg:flex-row">
        {/* Productivity-focused compact dark sidebar */}
        <aside className="w-full shrink-0 border-b border-[#242323] bg-[#171717] text-[#F8F6F2] lg:min-h-[82vh] lg:w-64 lg:border-r lg:border-b-0">
          <div className="border-b border-[#F8F6F2]/10 px-5 py-4">
            <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.12em] text-[#849B83]">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{auth.configured ? 'Staff Verified' : 'Setup Pending'}</span>
            </div>
            <p className="mt-1 text-sm font-semibold">RePart BD Operations</p>
            <p className="truncate font-mono text-[10px] text-[#F8F6F2]/50">
              {auth.configured ? auth.email : 'Supabase .env.local missing'}
            </p>
          </div>

          <AdminSidebarNav />
        </aside>

        <div className="min-w-0 flex-1 p-4 sm:p-6 lg:p-8">{children}</div>
      </div>
    </div>
  );
}
