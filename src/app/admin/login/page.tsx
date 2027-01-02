import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { AlertCircle } from 'lucide-react';
import { AdminLoginForm } from '@/components/admin/AdminLoginForm';
import { ConceptLogoMark } from '@/components/concept/ui/ConceptLogo';
import { getAdminServerAuthContext } from '@/lib/auth/session';
import { sanitizeNextPath } from '@/lib/auth/redirects';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Admin Portal Sign In',
  description: 'Independent administrator and technician sign-in for the RePart BD Admin Portal.',
  robots: { index: false, follow: false },
};

interface AdminLoginPageProps {
  searchParams: Promise<{ next?: string; error?: string }>;
}

export default async function AdminLoginPage({ searchParams }: AdminLoginPageProps) {
  const params = await searchParams;
  const candidate = sanitizeNextPath(params.next, '/admin/dashboard');
  const nextPath =
    candidate === '/admin/dashboard' ||
    (candidate.startsWith('/admin/') && candidate !== '/admin/login')
      ? candidate
      : '/admin/dashboard';

  const auth = await getAdminServerAuthContext();

  // Only redirect staff straight inside the Admin Portal; if a customer session is active
  // in the same browser, keep /admin/login open so staff can sign in and switch cleanly.
  if (auth.configured && auth.userId && auth.isStaff) {
    redirect(nextPath);
  }

  const hasCustomerSession = Boolean(auth.configured && auth.userId && !auth.isStaff);

  const initialError =
    params.error === 'unconfigured'
      ? 'Supabase is not configured in environment variables.'
      : null;

  return (
    <div className="repart-dark-grid-bg flex min-h-screen items-center justify-center bg-[#141413] px-4 py-12 text-[#F6F4EF]">
      <div className="w-full max-w-md">
        <div className="mb-7 flex items-center justify-center gap-2.5">
          <ConceptLogoMark className="h-7 w-7" inverted />
          <div className="leading-none">
            <span className="block text-[15px] font-semibold tracking-[-0.02em] text-[#F6F4EF]">
              RePart BD
            </span>
            <span className="mt-0.5 block font-mono text-[9.5px] uppercase tracking-[0.14em] text-[#C65B60]">
              Admin Portal
            </span>
          </div>
        </div>

        <div className="rounded-3xl border border-white/[0.12] bg-[#F8F6F2] p-7 text-[#171717] shadow-[0_28px_72px_-16px_rgba(0,0,0,0.65)] sm:p-9">
          <span className="font-mono text-[10.5px] uppercase tracking-[0.12em] text-[#A83D42]">
            Authorized Personnel Only
          </span>
          <h1 className="mt-2 font-serif text-4xl tracking-[-0.02em] text-[#171717]">
            Operations <span className="italic">Portal</span>
          </h1>
          <p className="mt-2 text-xs leading-relaxed text-[#77736F]">
            Standalone administration interface. Sign in with your verified administrator username
            or staff email to manage operations.
          </p>

          {hasCustomerSession && (
            <div className="mt-4 flex items-start gap-2 rounded-2xl border border-amber-300 bg-amber-50 p-3 text-[11.5px] leading-relaxed text-amber-900">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                This browser currently has a customer session. Signing in below with staff
                credentials switches directly into the Admin Portal.
              </span>
            </div>
          )}

          <div className="mt-6">
            <AdminLoginForm
              nextPath={nextPath}
              configured={auth.configured}
              initialError={initialError}
            />
          </div>
        </div>

        <p className="mt-5 text-center font-mono text-[10px] uppercase tracking-[0.1em] text-[#F6F4EF]/42">
          Protected by server-side RBAC &amp; PostgreSQL RLS
        </p>
      </div>
    </div>
  );
}
