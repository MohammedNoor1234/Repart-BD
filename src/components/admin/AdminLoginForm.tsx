'use client';

import { useActionState } from 'react';
import { AlertCircle, ArrowRight, Loader2, ShieldCheck } from 'lucide-react';
import { PasswordInput } from '@/components/auth/PasswordInput';
import { adminSignInAction, type AuthActionState } from '@/lib/auth/actions';

interface AdminLoginFormProps {
  nextPath: string;
  configured: boolean;
  initialError?: string | null;
}

const INITIAL_STATE: AuthActionState = { status: 'idle' };

export function AdminLoginForm({ nextPath, configured, initialError }: AdminLoginFormProps) {
  const [state, formAction, pending] = useActionState(adminSignInAction, INITIAL_STATE);

  return (
    <form action={formAction} className="space-y-4">
      <input type="hidden" name="next" value={nextPath} />

      {!configured && (
        <div className="flex items-start gap-2.5 rounded-2xl border border-[#C65B60]/35 bg-[#A83D42]/[0.06] p-3.5 text-xs leading-relaxed text-[#8E2F34]">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>
            <strong>Supabase Not Configured:</strong> Configure your environment variables to enable
            staff sign-in.
          </span>
        </div>
      )}

      {initialError && state.status === 'idle' && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-2xl border border-red-300 bg-red-50 p-3.5 text-xs leading-relaxed text-red-900"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{initialError}</span>
        </div>
      )}

      {state.status === 'error' && state.message && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-2xl border border-red-300 bg-red-50 p-3.5 text-xs leading-relaxed text-red-900"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{state.message}</span>
        </div>
      )}

      <div>
        <label htmlFor="admin-login-identifier" className="block text-xs font-medium text-[#242323]">
          Username or Staff Email
        </label>
        <input
          id="admin-login-identifier"
          name="identifier"
          type="text"
          required
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          placeholder="Admin username or staff email"
          className="mt-1.5 w-full rounded-xl border border-[#E8E3DC] bg-white px-4 py-2.5 text-sm text-[#171717] placeholder:text-[#77736F]/65 focus:border-[#A83D42] focus:outline-none"
        />
        {state.fieldErrors?.identifier && (
          <p className="mt-1 text-[11px] text-[#A83D42]">{state.fieldErrors.identifier}</p>
        )}
      </div>

      <div>
        <label htmlFor="admin-login-password" className="block text-xs font-medium text-[#242323]">
          Password
        </label>
        <div className="mt-1.5">
          <PasswordInput
            id="admin-login-password"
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
            <span>Verifying access...</span>
          </>
        ) : (
          <>
            <span>Sign In to Console</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </>
        )}
      </button>

      <div className="flex items-center gap-1.5 pt-1 text-[11px] text-[#77736F]">
        <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[#849B83]" aria-hidden="true" />
        <span>Server-verified Supabase RBAC · Admin &amp; technician accounts only</span>
      </div>
    </form>
  );
}
