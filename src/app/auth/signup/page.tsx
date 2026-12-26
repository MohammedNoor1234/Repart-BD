import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { SignUpForm } from '@/components/auth/SignUpForm';
import { getServerAuthContext } from '@/lib/auth/session';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Create Account',
  description: 'Register a RePart BD customer account for buybacks and spare-part orders.',
};

export default async function SignUpPage() {
  const auth = await getServerAuthContext();

  if (auth.configured && auth.userId) {
    redirect('/dashboard');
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
            Customer Registration
          </span>
          <h1 className="mt-2 font-serif text-4xl tracking-[-0.02em] text-[#171717]">
            Create an <span className="italic">account</span>
          </h1>
          <p className="mt-2 text-xs leading-relaxed text-[#77736F]">
            Browsing is always free without registration. An account is only required when placing orders or submitting buybacks.
          </p>

          <div className="mt-6">
            <SignUpForm configured={auth.configured} />
          </div>
        </div>
      </div>
    </div>
  );
}
