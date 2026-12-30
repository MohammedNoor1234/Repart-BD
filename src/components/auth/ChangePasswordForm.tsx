'use client';

import { useActionState } from 'react';
import { Loader2, Lock } from 'lucide-react';
import { PasswordInput } from '@/components/auth/PasswordInput';
import { StatusBanner } from '@/components/shared/StatusBanner';
import { changePasswordAction, type AuthActionState } from '@/lib/auth/actions';

const INITIAL_STATE: AuthActionState = { status: 'idle' };

export function ChangePasswordForm() {
  const [state, formAction, pending] = useActionState(changePasswordAction, INITIAL_STATE);

  return (
    <div className="rounded-2xl border border-[#E8E3DC] bg-white p-6">
      <div className="flex items-center gap-2">
        <Lock className="h-4 w-4 text-[#A83D42]" aria-hidden="true" />
        <h2 className="font-serif text-2xl text-[#171717]">Change Password</h2>
      </div>
      <p className="mt-1 text-xs text-[#77736F]">
        Verify your current password before setting a new one. Passwords are handled strictly by
        Supabase Auth and are never stored in application tables or logs.
      </p>

      <form action={formAction} className="mt-5 space-y-4">
        <StatusBanner state={state} radius="xl" />

        <div>
          <label htmlFor="chg-current" className="block text-xs font-medium text-[#242323]">
            Current Password
          </label>
          <div className="mt-1.5">
            <PasswordInput
              id="chg-current"
              name="currentPassword"
              required
              autoComplete="current-password"
              placeholder="Enter current password"
            />
          </div>
          {state.fieldErrors?.currentPassword && (
            <p className="mt-1 text-[11px] text-[#A83D42]">{state.fieldErrors.currentPassword}</p>
          )}
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="chg-new" className="block text-xs font-medium text-[#242323]">
              New Password
            </label>
            <div className="mt-1.5">
              <PasswordInput
                id="chg-new"
                name="newPassword"
                required
                minLength={8}
                autoComplete="new-password"
                placeholder="Min. 8 characters"
              />
            </div>
            {state.fieldErrors?.newPassword && (
              <p className="mt-1 text-[11px] text-[#A83D42]">{state.fieldErrors.newPassword}</p>
            )}
          </div>

          <div>
            <label htmlFor="chg-confirm" className="block text-xs font-medium text-[#242323]">
              Confirm New Password
            </label>
            <div className="mt-1.5">
              <PasswordInput
                id="chg-confirm"
                name="confirmNewPassword"
                required
                minLength={8}
                autoComplete="new-password"
                placeholder="Repeat new password"
              />
            </div>
            {state.fieldErrors?.confirmNewPassword && (
              <p className="mt-1 text-[11px] text-[#A83D42]">
                {state.fieldErrors.confirmNewPassword}
              </p>
            )}
          </div>
        </div>

        <button
          type="submit"
          disabled={pending}
          className="inline-flex items-center gap-2 rounded-full bg-[#171717] px-5 py-2.5 text-xs font-medium text-[#F8F6F2] transition-colors hover:bg-[#A83D42] disabled:opacity-50"
        >
          {pending && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
          <span>{pending ? 'Updating...' : 'Update Password'}</span>
        </button>
      </form>
    </div>
  );
}
