'use client';

import { useActionState, useState } from 'react';
import { Loader2, XCircle } from 'lucide-react';
import { StatusBanner } from '@/components/shared/StatusBanner';
import {
  customerCancelRepairAction,
  type RepairBookingActionState,
} from '@/lib/repairs/actions';

const INITIAL_STATE: RepairBookingActionState = { status: 'idle' };

export function CustomerRepairCancelButton({ repairId }: { repairId: string }) {
  const [open, setOpen] = useState(false);
  const [state, formAction, pending] = useActionState(
    customerCancelRepairAction,
    INITIAL_STATE
  );

  if (state.status === 'success') {
    return <StatusBanner state={state} radius="xl" />;
  }

  return (
    <div className="space-y-3 rounded-2xl border border-[#E8E3DC] bg-white p-5">
      {!open ? (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-semibold text-[#171717]">Need to cancel this booking?</p>
            <p className="text-[11px] text-[#77736F]">
              Online cancellation is allowed before review or repair work begins.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-full border border-red-300 bg-red-50 px-4 py-2 text-xs font-medium text-red-900 hover:bg-red-100"
          >
            <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Cancel Booking</span>
          </button>
        </div>
      ) : (
        <form action={formAction} className="space-y-3">
          <input type="hidden" name="repairId" value={repairId} />
          <StatusBanner state={state} radius="lg" />
          <label htmlFor="cancel-reason" className="block text-xs font-medium text-[#242323]">
            Cancellation Reason *
          </label>
          <input
            id="cancel-reason"
            name="reason"
            required
            minLength={3}
            placeholder="e.g., Resolved elsewhere, changed timing..."
            className="w-full rounded-xl border border-[#E8E3DC] bg-[#F8F6F2]/40 px-3 py-2 text-xs text-[#171717]"
          />
          <div className="flex flex-wrap gap-2">
            <button
              type="submit"
              disabled={pending}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#A83D42] px-4 py-2 text-xs font-medium text-white hover:bg-[#8E2F34] disabled:opacity-50"
            >
              {pending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              <span>Confirm Cancellation</span>
            </button>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="rounded-full border border-[#E8E3DC] px-4 py-2 text-xs font-medium text-[#77736F] hover:text-[#171717]"
            >
              Keep Booking
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
