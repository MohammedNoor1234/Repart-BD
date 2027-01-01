import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { LoginForm } from '@/components/auth/LoginForm';
import { getServerAuthContext } from '@/lib/auth/session';
import { sanitizeNextPath } from '@/lib/auth/redirects';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Sign In',
  description: 'Sign in to manage buyback requests, spare-part orders, and saved addresses.',
};

interface LoginPageProps {
  searchParams: Promise<{ next?: string; error?: string; detail?: string }>;
}

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const params = await searchParams;
  const nextPath = sanitizeNextPath(params.next, '/dashboard');
  const auth = await getServerAuthContext();

  if (auth.configured && auth.userId) {
    if (auth.isAdmin) {
      redirect('/admin/dashboard');
    }
    redirect(nextPath);
  }

  let initialError: string | null = null;
  let highlightResend = false;

  if (params.error === 'otp_expired') {
    initialError =
      'That email confirmation link has expired or was already used (some email apps pre-scan links). Request a new confirmation link below.';
    highlightResend = true;
  } else if (params.error === 'pkce_mismatch') {
    initialError =
      'Please open the confirmation link in the same browser where you registered, or request a fresh confirmation email below.';
    highlightResend = true;
  } else if (params.error === 'auth_callback_failed' || params.error === 'missing_token') {
    initialError =
      params.detail ||
      'We could not verify that confirmation link. You can request a new link below.';
    highlightResend = true;
  } else if (params.error === 'unconfigured') {
    initialError = 'Supabase is not configured in .env.local.';
  }

  return (
    <div className="repart-grid-bg flex min-h-[78vh] items-center justify-center bg-[#F8F6F2] px-4 py-14">
      <div className="w-full max-w-md">
        <Link
          href="/parts"
          className="mb-6 inline-flex items-center gap-1.5 text-xs font-medium text-[#77736F] hover:text-[#171717]"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Continue browsing as guest</span>
        </Link>

        <div className="glass-panel rounded-3xl p-7 sm:p-9">
          <span className="font-mono text-[10.5px] uppercase tracking-[0.12em] text-[#A83D42]">
            Account Access
          </span>
          <h1 className="mt-2 font-serif text-4xl tracking-[-0.02em] text-[#171717]">
            Welcome <span className="italic">back</span>
          </h1>
          <p className="mt-2 text-xs leading-relaxed text-[#77736F]">
            Sign in to submit devices for buyback, place verified orders, or track personal records.
          </p>

          <div className="mt-6">
            <LoginForm
              nextPath={nextPath}
              configured={auth.configured}
              initialError={initialError}
              highlightResend={highlightResend}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
