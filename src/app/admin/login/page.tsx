import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { AdminLoginForm } from '@/components/admin/AdminLoginForm';
import { getServerAuthContext } from '@/lib/auth/session';
import { sanitizeNextPath } from '@/lib/auth/redirects';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Staff Sign In',
  description: 'Authorized staff and administrator sign-in for the RePart BD operations console.',
  robots: { index: false, follow: false },
};

interface AdminLoginPageProps {
  searchParams: Promise<{ next?: string; error?: string }>;
}

export default async function AdminLoginPage({ searchParams }: AdminLoginPageProps) {
  const params = await searchParams;
  const candidate = sanitizeNextPath(params.next, '/admin');
  const nextPath =
    candidate === '/admin' || (candidate.startsWith('/admin/') && candidate !== '/admin/login')
      ? candidate
      : '/admin';

  const auth = await getServerAuthContext();

  if (auth.configured && auth.userId) {
    if (auth.isStaff) {
      redirect(nextPath);
    }
    redirect('/auth/unauthorized?reason=role');
  }

  const initialError =
    params.error === 'unconfigured'
      ? 'Supabase is not configured in .env.local.'
      : null;

  return (
    <div className="repart-grid-bg flex min-h-[78vh] items-center justify-center bg-[#F8F6F2] px-4 py-14">
      <div className="w-full max-w-md">
        <Link
          href="/"
          className="mb-6 inline-flex items-center gap-1.5 text-xs font-medium text-[#77736F] hover:text-[#171717]"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Return to storefront</span>
        </Link>

        <div className="glass-panel rounded-3xl p-7 sm:p-9">
          <span className="font-mono text-[10.5px] uppercase tracking-[0.12em] text-[#A83D42]">
            Authorized Access Only
          </span>
          <h1 className="mt-2 font-serif text-4xl tracking-[-0.02em] text-[#171717]">
            Operations <span className="italic">Console</span>
          </h1>
          <p className="mt-2 text-xs leading-relaxed text-[#77736F]">
            Sign in with your configured administrator username or verified staff email to manage
            users, requests, inspections, catalog inventory, and orders.
          </p>

          <div className="mt-6">
            <AdminLoginForm
              nextPath={nextPath}
              configured={auth.configured}
              initialError={initialError}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
