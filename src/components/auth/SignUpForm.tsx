'use client';

import { useActionState } from 'react';
import Link from 'next/link';
import { AlertCircle, ArrowRight, CheckCircle2, Loader2, ShieldCheck } from 'lucide-react';
import { signUpAction, type AuthActionState } from '@/lib/auth/actions';

interface SignUpFormProps {
  configured: boolean;
}

const INITIAL_STATE: AuthActionState = { status: 'idle' };

export function SignUpForm({ configured }: SignUpFormProps) {
  const [state, formAction, pending] = useActionState(signUpAction, INITIAL_STATE);

  return (
    <form action={formAction} className="space-y-4">
      {!configured && (
        <div className="flex items-start gap-2.5 rounded-2xl border border-[#C65B60]/35 bg-[#A83D42]/[0.06] p-3.5 text-xs leading-relaxed text-[#8E2F34]">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>
            <strong>Supabase Not Configured:</strong> Configure <code className="font-mono">.env.local</code> before testing live account creation.
          </span>
        </div>
      )}

      {state.status === 'error' && state.message && (
        <div className="flex items-start gap-2 rounded-2xl border border-[#A83D42]/30 bg-[#A83D42]/[0.06] p-3 text-xs text-[#8E2F34]">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{state.message}</span>
        </div>
      )}

      {state.status === 'success' && state.message && (
        <div className="flex items-start gap-2 rounded-2xl border border-[#849B83]/45 bg-[#849B83]/15 p-3.5 text-xs text-[#2F4430]">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{state.message}</span>
        </div>
      )}

      <div>
        <label htmlFor="signup-name" className="block text-xs font-medium text-[#242323]">
          Full Name
        </label>
        <input
          id="signup-name"
          name="fullName"
          type="text"
          required
          autoComplete="name"
          placeholder="Tariq Hasan"
          className="mt-1.5 w-full rounded-xl border border-[#E8E3DC] bg-white px-4 py-2.5 text-sm text-[#171717] placeholder:text-[#77736F]/65 focus:border-[#A83D42] focus:outline-none"
        />
        {state.fieldErrors?.fullName && (
          <p className="mt-1 text-[11px] text-[#A83D42]">{state.fieldErrors.fullName}</p>
        )}
      </div>

      <div>
        <label htmlFor="signup-email" className="block text-xs font-medium text-[#242323]">
          Email Address
        </label>
        <input
          id="signup-email"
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
        <label htmlFor="signup-phone" className="block text-xs font-medium text-[#242323]">
          Mobile Number <span className="font-normal text-[#77736F]">(Optional · Bangladesh)</span>
        </label>
        <input
          id="signup-phone"
          name="phone"
          type="tel"
          autoComplete="tel"
          placeholder="017XXXXXXXX"
          className="mt-1.5 w-full rounded-xl border border-[#E8E3DC] bg-white px-4 py-2.5 text-sm text-[#171717] placeholder:text-[#77736F]/65 focus:border-[#A83D42] focus:outline-none"
        />
        {state.fieldErrors?.phone && (
          <p className="mt-1 text-[11px] text-[#A83D42]">{state.fieldErrors.phone}</p>
        )}
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor="signup-password" className="block text-xs font-medium text-[#242323]">
            Password
          </label>
          <input
            id="signup-password"
            name="password"
            type="password"
            required
            minLength={8}
            autoComplete="new-password"
            placeholder="Min. 8 characters"
            className="mt-1.5 w-full rounded-xl border border-[#E8E3DC] bg-white px-4 py-2.5 text-sm text-[#171717] placeholder:text-[#77736F]/65 focus:border-[#A83D42] focus:outline-none"
          />
          {state.fieldErrors?.password && (
            <p className="mt-1 text-[11px] text-[#A83D42]">{state.fieldErrors.password}</p>
          )}
        </div>

        <div>
          <label htmlFor="signup-confirm" className="block text-xs font-medium text-[#242323]">
            Confirm Password
          </label>
          <input
            id="signup-confirm"
            name="confirmPassword"
            type="password"
            required
            minLength={8}
            autoComplete="new-password"
            placeholder="Repeat password"
            className="mt-1.5 w-full rounded-xl border border-[#E8E3DC] bg-white px-4 py-2.5 text-sm text-[#171717] placeholder:text-[#77736F]/65 focus:border-[#A83D42] focus:outline-none"
          />
          {state.fieldErrors?.confirmPassword && (
            <p className="mt-1 text-[11px] text-[#A83D42]">{state.fieldErrors.confirmPassword}</p>
          )}
        </div>
      </div>

      <button
        type="submit"
        disabled={pending || !configured}
        className="flex w-full items-center justify-center gap-2 rounded-full bg-[#A83D42] py-3 text-sm font-medium text-white transition-colors hover:bg-[#8E2F34] disabled:cursor-not-allowed disabled:opacity-50"
      >
        {pending ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            <span>Creating account...</span>
          </>
        ) : (
          <>
            <span>Create Customer Account</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </>
        )}
      </button>

      <div className="flex items-start gap-2 pt-1 text-[11px] leading-relaxed text-[#77736F]">
        <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#849B83]" aria-hidden="true" />
        <span>
          All public sign-ups receive the <strong className="text-[#242323]">customer</strong> role strictly via database trigger. Admin &amp; technician roles are never publicly assignable.
        </span>
      </div>

      <p className="border-t border-[#E8E3DC] pt-4 text-center text-xs text-[#77736F]">
        Already have an account?{' '}
        <Link href="/auth/login" className="font-medium text-[#171717] hover:text-[#A83D42] hover:underline">
          Sign in
        </Link>
      </p>
    </form>
  );
}
