'use client';

import { useActionState } from 'react';
import Link from 'next/link';
import { AlertCircle, ArrowRight, CheckCircle2, Loader2, Mail } from 'lucide-react';
import { requestPasswordResetAction, type AuthActionState } from '@/lib/auth/actions';

const INITIAL_STATE: AuthActionState = { status: 'idle' };

export function ForgotPasswordForm({ configured }: { configured: boolean }) {
  const [state, formAction, pending] = useActionState(requestPasswordResetAction, INITIAL_STATE);

  return (
    <form action={formAction} className="space-y-4">
      {!configured && (
        <div className="flex items-start gap-2.5 rounded-2xl border border-[#C65B60]/35 bg-[#A83D42]/[0.06] p-3.5 text-xs text-[#8E2F34]">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Supabase is not configured in this environment.</span>
        </div>
      )}

      {state.status === 'error' && state.message && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-2xl border border-red-300 bg-red-50 p-3.5 text-xs text-red-900"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{state.message}</span>
        </div>
      )}

      {state.status === 'success' && state.message && (
        <div
          role="status"
          className="flex items-start gap-2 rounded-2xl border border-[#849B83]/45 bg-[#849B83]/15 p-3.5 text-xs text-[#2F4430]"
        >
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{state.message}</span>
        </div>
      )}

      <div>
        <label htmlFor="forgot-email" className="block text-xs font-medium text-[#242323]">
          Registered Email Address
        </label>
        <input
          id="forgot-email"
          name="email"
          type="email"
          required
          autoComplete="email"
          placeholder="you@example.com"
          className="mt-1.5 w-full rounded-xl border border-[#E8E3DC] bg-white px-4 py-2.5 text-sm text-[#171717] placeholder:text-[#77736F]/65 focus:border-[#A83D42] focus:outline-none"
        />
        {state.fieldErrors?.email && (
          <p className="mt-1 text-[11px] text-[#A83D42]">{state.fieldErrors.email}</p>
        )}
      </div>

      <button
        type="submit"
        disabled={pending || !configured}
        className="flex w-full items-center justify-center gap-2 rounded-full bg-[#171717] py-3 text-sm font-medium text-[#F8F6F2] transition-colors hover:bg-[#A83D42] disabled:opacity-50"
      >
        {pending ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            <span>Sending reset link...</span>
          </>
        ) : (
          <>
            <Mail className="h-4 w-4" aria-hidden="true" />
            <span>Send Recovery Link</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </>
        )}
      </button>

      <p className="border-t border-[#E8E3DC] pt-4 text-center text-xs text-[#77736F]">
        Remembered your password?{' '}
        <Link href="/auth/login" className="font-medium text-[#A83D42] hover:underline">
          Back to sign in
        </Link>
      </p>
    </form>
  );
}
