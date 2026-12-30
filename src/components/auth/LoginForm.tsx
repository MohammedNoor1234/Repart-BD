'use client';

import { useActionState, useState } from 'react';
import Link from 'next/link';
import { AlertCircle, ArrowRight, CheckCircle2, Loader2, Mail, ShieldCheck } from 'lucide-react';
import { PasswordInput } from '@/components/auth/PasswordInput';
import {
  resendConfirmationAction,
  signInAction,
  type AuthActionState,
} from '@/lib/auth/actions';

interface LoginFormProps {
  nextPath: string;
  configured: boolean;
  initialError?: string | null;
  highlightResend?: boolean;
}

const INITIAL_STATE: AuthActionState = { status: 'idle' };

export function LoginForm({
  nextPath,
  configured,
  initialError,
  highlightResend = false,
}: LoginFormProps) {
  const [state, formAction, pending] = useActionState(signInAction, INITIAL_STATE);
  const [resendState, resendAction, resendPending] = useActionState(
    resendConfirmationAction,
    INITIAL_STATE
  );
  const [showResend, setShowResend] = useState(highlightResend);

  const shouldSuggestResend =
    showResend ||
    highlightResend ||
    (state.status === 'error' && /confirm|verify|expired/i.test(state.message ?? ''));

  return (
    <div className="space-y-5">
      <form action={formAction} className="space-y-4">
        <input type="hidden" name="next" value={nextPath} />

        {!configured && (
          <div className="flex items-start gap-2.5 rounded-2xl border border-[#C65B60]/35 bg-[#A83D42]/[0.06] p-3.5 text-xs leading-relaxed text-[#8E2F34]">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              <strong>Supabase Not Configured:</strong> Add <code className="font-mono">NEXT_PUBLIC_SUPABASE_URL</code> and{' '}
              <code className="font-mono">NEXT_PUBLIC_SUPABASE_ANON_KEY</code> to{' '}
              <code className="font-mono">.env.local</code> to enable real sign-in.
            </span>
          </div>
        )}

        {initialError && state.status === 'idle' && (
          <div className="flex items-start gap-2 rounded-2xl border border-[#A83D42]/30 bg-[#A83D42]/[0.06] p-3.5 text-xs leading-relaxed text-[#8E2F34]">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{initialError}</span>
          </div>
        )}

        {state.status === 'error' && state.message && (
          <div className="flex items-start gap-2 rounded-2xl border border-[#A83D42]/30 bg-[#A83D42]/[0.06] p-3.5 text-xs leading-relaxed text-[#8E2F34]">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{state.message}</span>
          </div>
        )}

        <div>
          <label htmlFor="login-email" className="block text-xs font-medium text-[#242323]">
            Email Address
          </label>
          <input
            id="login-email"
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

        <div>
          <div className="flex items-center justify-between gap-2">
            <label htmlFor="login-password" className="block text-xs font-medium text-[#242323]">
              Password
            </label>
            <Link
              href="/auth/forgot-password"
              className="text-[11px] font-medium text-[#A83D42] hover:underline"
            >
              Forgot password?
            </Link>
          </div>
          <div className="mt-1.5">
            <PasswordInput
              id="login-password"
              name="password"
              required
              autoComplete="current-password"
              placeholder="Enter your password"
            />
          </div>
          {state.fieldErrors?.password && (
            <p className="mt-1 text-[11px] text-[#A83D42]">{state.fieldErrors.password}</p>
          )}
        </div>

        <button
          type="submit"
          disabled={pending || !configured}
          className="flex w-full items-center justify-center gap-2 rounded-full bg-[#171717] py-3 text-sm font-medium text-[#F8F6F2] transition-colors hover:bg-[#A83D42] disabled:cursor-not-allowed disabled:opacity-50"
        >
          {pending ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              <span>Signing in...</span>
            </>
          ) : (
            <>
              <span>Sign In</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </>
          )}
        </button>

        <div className="flex items-center justify-between pt-1 text-[11px]">
          <span className="flex items-center gap-1.5 text-[#77736F]">
            <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[#849B83]" aria-hidden="true" />
            Server-verified RBAC
          </span>
          <button
            type="button"
            onClick={() => setShowResend((v) => !v)}
            className="font-medium text-[#A83D42] hover:underline"
          >
            {shouldSuggestResend ? 'Hide resend form' : 'Resend confirmation email'}
          </button>
        </div>
      </form>

      {/* Resend confirmation email recovery panel */}
      {shouldSuggestResend && configured && (
        <form
          action={resendAction}
          className="space-y-3 rounded-2xl border border-[#E8E3DC] bg-[#F8F6F2]/80 p-4"
        >
          <div className="flex items-center gap-2 text-xs font-semibold text-[#171717]">
            <Mail className="h-3.5 w-3.5 text-[#A83D42]" aria-hidden="true" />
            <span>Need a new verification link?</span>
          </div>
          <p className="text-[11px] leading-relaxed text-[#77736F]">
            Confirmation links expire quickly or fail if opened in a different browser from signup. Enter your email to request a fresh link.
          </p>

          {resendState.status === 'success' && resendState.message && (
            <div className="flex items-start gap-2 rounded-xl border border-[#849B83]/45 bg-[#849B83]/15 p-2.5 text-[11px] text-[#2F4430]">
              <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>{resendState.message}</span>
            </div>
          )}
          {resendState.status === 'error' && resendState.message && (
            <div className="flex items-start gap-2 rounded-xl border border-[#A83D42]/30 bg-[#A83D42]/[0.06] p-2.5 text-[11px] text-[#8E2F34]">
              <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>{resendState.message}</span>
            </div>
          )}

          <div className="flex gap-2">
            <input
              name="email"
              type="email"
              required
              placeholder="registered@example.com"
              className="flex-1 rounded-xl border border-[#E8E3DC] bg-white px-3 py-2 text-xs text-[#171717] focus:border-[#A83D42] focus:outline-none"
            />
            <button
              type="submit"
              disabled={resendPending}
              className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-[#A83D42] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#8E2F34] disabled:opacity-50"
            >
              {resendPending && <Loader2 className="h-3 w-3 animate-spin" />}
              <span>Send</span>
            </button>
          </div>
        </form>
      )}

      <p className="border-t border-[#E8E3DC] pt-4 text-center text-xs text-[#77736F]">
        New to RePart BD?{' '}
        <Link href="/auth/signup" className="font-medium text-[#A83D42] hover:underline">
          Create a customer account
        </Link>
      </p>
    </div>
  );
}
