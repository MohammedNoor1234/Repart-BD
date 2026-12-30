import type { Metadata } from 'next';
import Link from 'next/link';
import { AlertCircle, ArrowLeft } from 'lucide-react';
import { ResetPasswordForm } from '@/components/auth/ResetPasswordForm';
import { getServerAuthContext } from '@/lib/auth/session';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Set New Password',
  description: 'Set a new password for your RePart BD account after verifying your recovery link.',
  robots: { index: false, follow: false },
};

export default async function ResetPasswordPage() {
  const auth = await getServerAuthContext();
  const hasRecoverySession = auth.configured && Boolean(auth.userId);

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
            Secure Reset
          </span>
          <h1 className="mt-2 font-serif text-4xl tracking-[-0.02em] text-[#171717]">
            Choose a <span className="italic">new password</span>
          </h1>

          {hasRecoverySession ? (
            <>
              <p className="mt-2 text-xs leading-relaxed text-[#77736F]">
                Updating password for <strong className="text-[#171717]">{auth.email}</strong>.
              </p>
              <div className="mt-6">
                <ResetPasswordForm />
              </div>
            </>
          ) : (
            <div className="mt-5 space-y-4">
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-xs leading-relaxed text-amber-900"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>
                  This recovery link is missing, expired, or was already used. Open the link in the
                  same browser where you requested it, or request a fresh recovery link below.
                </span>
              </div>
              <Link
                href="/auth/forgot-password"
                className="flex w-full items-center justify-center rounded-full bg-[#171717] py-3 text-sm font-medium text-[#F8F6F2] hover:bg-[#A83D42]"
              >
                Request New Recovery Link
              </Link>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
