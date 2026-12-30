'use client';

import { useActionState } from 'react';
import Link from 'next/link';
import { AlertCircle, ArrowRight, CheckCircle2, Loader2 } from 'lucide-react';
import { PasswordInput } from '@/components/auth/PasswordInput';
import { resetPasswordAction, type AuthActionState } from '@/lib/auth/actions';

const INITIAL_STATE: AuthActionState = { status: 'idle' };

export function ResetPasswordForm() {
  const [state, formAction, pending] = useActionState(resetPasswordAction, INITIAL_STATE);

  if (state.status === 'success') {
    return (
      <div className="space-y-4">
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-2xl border border-[#849B83]/45 bg-[#849B83]/15 p-4 text-xs text-[#2F4430]"
        >
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{state.message}</span>
        </div>
        <Link
          href="/dashboard"
          className="flex w-full items-center justify-center gap-2 rounded-full bg-[#171717] py-3 text-sm font-medium text-[#F8F6F2] hover:bg-[#A83D42]"
        >
          <span>Continue to Dashboard</span>
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </div>
    );
  }

  return (
    <form action={formAction} className="space-y-4">
      {state.status === 'error' && state.message && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-2xl border border-red-300 bg-red-50 p-3.5 text-xs text-red-900"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{state.message}</span>
        </div>
      )}

      <div>
        <label htmlFor="reset-password" className="block text-xs font-medium text-[#242323]">
          New Password
        </label>
        <div className="mt-1.5">
          <PasswordInput
            id="reset-password"
            name="password"
            required
            minLength={8}
            autoComplete="new-password"
            placeholder="Min. 8 characters"
          />
        </div>
        {state.fieldErrors?.password && (
          <p className="mt-1 text-[11px] text-[#A83D42]">{state.fieldErrors.password}</p>
        )}
      </div>

      <div>
        <label htmlFor="reset-confirm" className="block text-xs font-medium text-[#242323]">
          Confirm New Password
        </label>
        <div className="mt-1.5">
          <PasswordInput
            id="reset-confirm"
            name="confirmPassword"
            required
            minLength={8}
            autoComplete="new-password"
            placeholder="Repeat new password"
          />
        </div>
        {state.fieldErrors?.confirmPassword && (
          <p className="mt-1 text-[11px] text-[#A83D42]">{state.fieldErrors.confirmPassword}</p>
        )}
      </div>

      <button
        type="submit"
        disabled={pending}
        className="flex w-full items-center justify-center gap-2 rounded-full bg-[#A83D42] py-3 text-sm font-medium text-white transition-colors hover:bg-[#8E2F34] disabled:opacity-50"
      >
        {pending ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            <span>Updating password...</span>
          </>
        ) : (
          <>
            <span>Save New Password</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </>
        )}
      </button>
    </form>
  );
}
