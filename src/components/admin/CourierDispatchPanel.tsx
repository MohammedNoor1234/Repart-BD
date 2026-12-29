'use client';

import { useActionState } from 'react';
import { Loader2, RefreshCw, Send } from 'lucide-react';
import { StatusBanner } from '@/components/shared/StatusBanner';
import {
  dispatchOrderWithCourierAction,
  syncShipmentTrackingAction,
  type LogisticsActionState,
} from '@/lib/orders/logistics-actions';
import type { CourierConfigStatus } from '@/lib/couriers/types';

const INITIAL_STATE: LogisticsActionState = { status: 'idle' };

interface Props {
  orderId: string;
  shipmentId: string;
  courierName: string;
  trackingNumber: string;
  courierStatuses: CourierConfigStatus[];
}

export function CourierDispatchPanel({
  orderId,
  shipmentId,
  courierName,
  trackingNumber,
  courierStatuses,
}: Props) {
  const [dispatchState, dispatchAction, dispatching] = useActionState(
    dispatchOrderWithCourierAction,
    INITIAL_STATE
  );
  const [syncState, syncAction, syncing] = useActionState(
    syncShipmentTrackingAction,
    INITIAL_STATE
  );

  const alreadyBooked = Boolean(trackingNumber.trim());
  const canSync =
    alreadyBooked &&
    (courierName.toLowerCase().includes('steadfast') || courierName.toLowerCase().includes('pathao'));

  return (
    <div className="space-y-3 rounded-xl border border-[#E8E3DC] bg-[#F8F6F2]/60 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-mono text-[10.5px] uppercase tracking-[0.08em] text-[#77736F]">
          Courier API Automation (Steadfast / Pathao)
        </span>
        <div className="flex flex-wrap gap-1.5">
          {courierStatuses.map((c) => (
            <span
              key={c.provider}
              className={`rounded-full border px-2 py-0.5 font-mono text-[9.5px] uppercase ${
                c.configured
                  ? 'border-[#849B83]/45 bg-[#849B83]/18 text-[#2F4430]'
                  : 'border-[#E8E3DC] bg-white text-[#77736F]'
              }`}
            >
              {c.provider}: {c.mode}
            </span>
          ))}
        </div>
      </div>

      <StatusBanner state={dispatchState} size="compact" radius="lg" />
      <StatusBanner state={syncState} size="compact" radius="lg" />

      {!alreadyBooked ? (
        <form action={dispatchAction} className="grid grid-cols-1 gap-2 sm:grid-cols-4">
          <input type="hidden" name="orderId" value={orderId} />
          <input type="hidden" name="shipmentId" value={shipmentId} />
          <select
            name="provider"
            className="rounded-lg border border-[#E8E3DC] bg-white px-2.5 py-2 text-xs"
          >
            {courierStatuses.map((c) => (
              <option key={c.provider} value={c.provider}>
                {c.label} ({c.configured ? c.mode : 'unconfigured'})
              </option>
            ))}
          </select>
          <input
            name="itemWeightKg"
            type="number"
            step="0.1"
            min="0.1"
            max="30"
            defaultValue="0.5"
            aria-label="Parcel weight in kg"
            className="rounded-lg border border-[#E8E3DC] bg-white px-2.5 py-2 font-mono text-xs"
          />
          <input
            name="note"
            placeholder="Courier instruction..."
            className="rounded-lg border border-[#E8E3DC] bg-white px-2.5 py-2 text-xs"
          />
          <button
            type="submit"
            disabled={dispatching}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#171717] px-3 py-2 text-xs font-medium text-[#F8F6F2] hover:bg-[#A83D42] disabled:opacity-50"
          >
            {dispatching ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
            <span>Book Parcel</span>
          </button>
        </form>
      ) : (
        <form action={syncAction} className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <input type="hidden" name="orderId" value={orderId} />
          <input type="hidden" name="shipmentId" value={shipmentId} />
          <span className="text-[#77736F]">
            Active tracking: <strong className="font-mono text-[#171717]">{trackingNumber}</strong>
          </span>
          <button
            type="submit"
            disabled={!canSync || syncing}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#E8E3DC] bg-white px-3 py-1.5 font-medium text-[#171717] hover:border-[#A83D42] hover:text-[#A83D42] disabled:opacity-45"
          >
            {syncing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
            <span>{canSync ? 'Sync Courier Status' : 'Manual Courier'}</span>
          </button>
        </form>
      )}
    </div>
  );
}
