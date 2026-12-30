import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { ForgotPasswordForm } from '@/components/auth/ForgotPasswordForm';
import { getServerAuthContext } from '@/lib/auth/session';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Forgot Password',
  description: 'Request a secure password recovery link for your RePart BD account.',
};

export default async function ForgotPasswordPage() {
  const auth = await getServerAuthContext();

  return (
    <div className="repart-grid-bg flex min-h-[78vh] items-center justify-center bg-[#F8F6F2] px-4 py-14">
      <div className="w-full max-w-md">
        <Link
          href="/auth/login"
          className="mb-6 inline-flex items-center gap-1.5 text-xs font-medium text-[#77736F] hover:text-[#171717]"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Back to Sign In</span>
        </Link>

        <div className="glass-panel rounded-3xl p-7 sm:p-9">
          <span className="font-mono text-[10.5px] uppercase tracking-[0.12em] text-[#A83D42]">
            Account Recovery
          </span>
          <h1 className="mt-2 font-serif text-4xl tracking-[-0.02em] text-[#171717]">
            Reset your <span className="italic">password</span>
          </h1>
          <p className="mt-2 text-xs leading-relaxed text-[#77736F]">
            Enter the email linked to your account. We will send a single-use recovery link valid in
            this browser session.
          </p>

          <div className="mt-6">
            <ForgotPasswordForm configured={auth.configured} />
          </div>
        </div>
      </div>
    </div>
  );
}
