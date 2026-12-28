'use client';

import { useActionState } from 'react';
import Link from 'next/link';
import { Loader2 } from 'lucide-react';
import { StatusBanner } from '@/components/shared/StatusBanner';
import { decideRefundAction, type OrderActionState } from '@/lib/orders/actions';
import { REFUND_STATUS_LABELS } from '@/lib/orders/validation';
import { formatBdt } from '@/lib/domain/pricing';
import type { AdminRefundRow } from '@/lib/orders/queries';

const INITIAL_STATE: OrderActionState = { status: 'idle' };

export function AdminRefundDecisionCard({
  refund,
  isAdmin,
}: {
  refund: AdminRefundRow;
  isAdmin: boolean;
}) {
  const [state, formAction, pending] = useActionState(decideRefundAction, INITIAL_STATE);

  return (
    <div className="space-y-3 rounded-xl border border-[#E8E3DC] bg-white p-5 text-xs">
      <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[#E8E3DC] pb-3">
        <div>
          <Link
            href={`/admin/orders/${refund.orderId}`}
            className="font-mono text-[11px] font-semibold text-[#A83D42] hover:underline"
          >
            {refund.orderNumber}
          </Link>
          <p className="mt-0.5 font-semibold text-[#171717]">
            {refund.reasonCategory} — {refund.customerName}
          </p>
          <p className="mt-1 text-[#77736F]">{refund.customerNotes}</p>
        </div>
        <div className="text-right">
          <span className="rounded-full border border-[#E8E3DC] bg-[#F8F6F2] px-2.5 py-0.5 font-mono text-[10px] font-medium text-[#242323]">
            {REFUND_STATUS_LABELS[refund.status]}
          </span>
          <p className="mt-1.5 font-mono text-[#77736F]">
            Requested: <strong className="text-[#171717]">{formatBdt(refund.requestedAmountBdt)}</strong>
          </p>
          <p className="font-mono text-[10px] text-[#77736F]">
            Paid cap: {formatBdt(refund.orderPaidTotalBdt)}
          </p>
        </div>
      </div>

      <StatusBanner state={state} size="compact" radius="lg" />

      {!isAdmin ? (
        <p className="text-[11px] text-[#77736F]">
          Only users with the <strong>admin</strong> role can approve, reject, or finalize refunds.
        </p>
      ) : (
        <form action={formAction} className="grid grid-cols-1 gap-2.5 sm:grid-cols-12 sm:items-end">
          <input type="hidden" name="refundId" value={refund.id} />
          <div className="sm:col-span-3">
            <label
              htmlFor={`refund-status-${refund.id}`}
              className="block text-[10.5px] font-medium text-[#77736F]"
            >
              Decision Status
            </label>
            <select
              id={`refund-status-${refund.id}`}
              name="status"
              defaultValue={refund.status === 'requested' ? 'under_review' : refund.status}
              className="mt-1 w-full rounded-lg border border-[#E8E3DC] bg-white px-2.5 py-2 text-xs"
            >
              <option value="under_review">Under Review</option>
              <option value="approved">Approved</option>
              <option value="rejected">Rejected</option>
              <option value="return_in_progress">Return in Progress</option>
              <option value="refund_processing">Refund Processing</option>
              {refund.orderPaidTotalBdt > 0 && (
                <option value="refunded">Refunded (Paid Verified)</option>
              )}
              <option value="closed">Closed</option>
            </select>
          </div>
          <div className="sm:col-span-2">
            <label
              htmlFor={`refund-amount-${refund.id}`}
              className="block text-[10.5px] font-medium text-[#77736F]"
            >
              Approved BDT
            </label>
            <input
              id={`refund-amount-${refund.id}`}
              name="approvedAmountBdt"
              type="number"
              min={0}
              max={refund.eligibleMaxBdt}
              defaultValue={refund.approvedAmountBdt ?? refund.requestedAmountBdt}
              className="mt-1 w-full rounded-lg border border-[#E8E3DC] px-2.5 py-2 font-mono text-xs"
            />
          </div>
          <div className="sm:col-span-2">
            <label
              htmlFor={`refund-shipping-${refund.id}`}
              className="block text-[10.5px] font-medium text-[#77736F]"
            >
              Return Shipping
            </label>
            <select
              id={`refund-shipping-${refund.id}`}
              name="shippingResponsibility"
              defaultValue={refund.shippingResponsibility}
              className="mt-1 w-full rounded-lg border border-[#E8E3DC] bg-white px-2.5 py-2 text-xs"
            >
              <option value="business">Business</option>
              <option value="customer">Customer</option>
              <option value="shared">Shared</option>
            </select>
          </div>
          <div className="sm:col-span-3">
            <label
              htmlFor={`refund-notes-${refund.id}`}
              className="block text-[10.5px] font-medium text-[#77736F]"
            >
              Admin Notes
            </label>
            <input
              id={`refund-notes-${refund.id}`}
              name="adminNotes"
              defaultValue={refund.adminNotes}
              placeholder="Reason / payout ref..."
              className="mt-1 w-full rounded-lg border border-[#E8E3DC] px-2.5 py-2 text-xs"
            />
          </div>
          <div className="sm:col-span-2">
            <button
              type="submit"
              disabled={pending}
              className="inline-flex w-full items-center justify-center gap-1 rounded-lg bg-[#171717] px-3 py-2 text-xs font-medium text-[#F8F6F2] hover:bg-[#A83D42]"
            >
              {pending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              <span>Save</span>
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
