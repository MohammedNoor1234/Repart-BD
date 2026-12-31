'use client';

import { useActionState } from 'react';
import { Loader2, ShieldAlert, UserCheck } from 'lucide-react';
import { StatusBanner } from '@/components/shared/StatusBanner';
import { adminSetUserStatusAction, type AdminUserActionState } from '@/lib/admin/users';

const INITIAL_STATE: AdminUserActionState = { status: 'idle' };

export function AdminUserStatusControl({
  userId,
  currentStatus,
  isSelf,
  isTargetAdmin,
}: {
  userId: string;
  currentStatus: 'active' | 'suspended';
  isSelf: boolean;
  isTargetAdmin: boolean;
}) {
  const [state, formAction, pending] = useActionState(adminSetUserStatusAction, INITIAL_STATE);
  const nextStatus = currentStatus === 'suspended' ? 'active' : 'suspended';
  const blocked = nextStatus === 'suspended' && (isSelf || isTargetAdmin);

  return (
    <form action={formAction} className="space-y-3 rounded-2xl border border-[#E8E3DC] bg-white p-5">
      <div className="flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-sm font-semibold text-[#171717]">
          {currentStatus === 'suspended' ? (
            <ShieldAlert className="h-4 w-4 text-[#A83D42]" aria-hidden="true" />
          ) : (
            <UserCheck className="h-4 w-4 text-[#849B83]" aria-hidden="true" />
          )}
          <span>Account Access Control</span>
        </h2>
        <span
          className={`rounded-full border px-2.5 py-0.5 font-mono text-[10px] uppercase ${
            currentStatus === 'suspended'
              ? 'border-[#A83D42]/40 bg-[#A83D42]/10 text-[#8E2F34]'
              : 'border-[#849B83]/45 bg-[#849B83]/15 text-[#2F4430]'
          }`}
        >
          {currentStatus}
        </span>
      </div>

      <StatusBanner state={state} size="compact" radius="lg" />

      <input type="hidden" name="userId" value={userId} />
      <input type="hidden" name="nextStatus" value={nextStatus} />

      <div>
        <label htmlFor="user-status-reason" className="block text-[11px] font-medium text-[#242323]">
          Internal Reason (Audit Logged)
        </label>
        <input
          id="user-status-reason"
          name="reason"
          type="text"
          maxLength={240}
          placeholder={
            nextStatus === 'suspended'
              ? 'Optional note for suspension audit log...'
              : 'Optional note for reactivation...'
          }
          className="mt-1 w-full rounded-xl border border-[#E8E3DC] bg-[#F8F6F2]/50 px-3 py-2 text-xs text-[#171717] focus:border-[#A83D42] focus:bg-white focus:outline-none"
        />
      </div>

      {blocked && (
        <p className="text-[11px] text-[#77736F]">
          {isSelf
            ? 'Self-suspension is blocked to prevent locking out the active administrator.'
            : 'Remove the admin role first before suspending another administrator account.'}
        </p>
      )}

      <button
        type="submit"
        disabled={pending || blocked}
        className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
          nextStatus === 'suspended'
            ? 'bg-[#A83D42] text-white hover:bg-[#8E2F34]'
            : 'bg-[#171717] text-[#F8F6F2] hover:bg-[#2F4430]'
        }`}
      >
        {pending && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
        <span>{nextStatus === 'suspended' ? 'Suspend Account' : 'Reactivate Account'}</span>
      </button>
    </form>
  );
}
