'use client';

import { useActionState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  RotateCcw,
  XCircle,
} from 'lucide-react';
import {
  cancelOrderAction,
  requestRefundAction,
  type OrderActionState,
} from '@/lib/orders/actions';
import {
  canCustomerCancelOrder,
  ORDER_STATUS_LABELS,
  PAYMENT_METHOD_LABELS,
  PAYMENT_STATUS_LABELS,
  REFUND_REASON_OPTIONS,
  REFUND_STATUS_LABELS,
} from '@/lib/orders/validation';
import { formatBdt } from '@/lib/domain/pricing';
import type { OrderDetailData } from '@/lib/orders/queries';

const INITIAL_STATE: OrderActionState = { status: 'idle' };

function StatusBanner({ state }: { state: OrderActionState }) {
  if (state.status === 'idle' || !state.message) return null;
  const ok = state.status === 'success';
  return (
    <div
      className={`flex items-center gap-2 rounded-xl border p-3 text-xs ${
        ok
          ? 'border-[#849B83]/45 bg-[#849B83]/15 text-[#2F4430]'
          : 'border-[#A83D42]/35 bg-[#A83D42]/[0.06] text-[#8E2F34]'
      }`}
    >
      {ok ? <CheckCircle2 className="h-4 w-4 shrink-0" /> : <AlertCircle className="h-4 w-4 shrink-0" />}
      <span>{state.message}</span>
    </div>
  );
}

export function CustomerOrderDetailClient({
  order,
  justPlaced,
}: {
  order: OrderDetailData;
  justPlaced?: boolean;
}) {
  const [cancelState, cancelAction, cancelling] = useActionState(
    cancelOrderAction,
    INITIAL_STATE
  );
  const [refundState, refundAction, requestingRefund] = useActionState(
    requestRefundAction,
    INITIAL_STATE
  );

  const canCancel = canCustomerCancelOrder(order.status);
  const canRequestRefund = order.refundableBalanceBdt > 0 && order.status !== 'cancelled';

  return (
    <div className="space-y-6">
      {justPlaced && (
        <div className="flex items-start gap-3 rounded-2xl border border-[#849B83]/45 bg-[#849B83]/15 p-5 text-xs text-[#2F4430]">
          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" />
          <div>
            <p className="text-sm font-semibold">Order confirmed &amp; received!</p>
            <p className="mt-1">
              Reference <strong className="font-mono">{order.orderNumber}</strong> has been created with atomic stock reservation.
              {order.payment?.paymentMethod === 'cash_on_delivery' &&
                ' Your Cash on Delivery payment remains Pending (Unpaid) until collected upon delivery.'}
            </p>
          </div>
        </div>
      )}

      {/* Header Summary */}
      <div className="rounded-3xl border border-[#E8E3DC] bg-white p-6">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E8E3DC] pb-4">
          <div>
            <span className="font-mono text-[10.5px] uppercase tracking-[0.1em] text-[#A83D42]">
              Order Details
            </span>
            <h1 className="mt-1 font-mono text-2xl font-semibold text-[#171717]">
              {order.orderNumber}
            </h1>
            <p className="mt-1 text-xs text-[#77736F]">
              Placed {new Date(order.createdAt).toLocaleString('en-BD')}
            </p>
          </div>
          <span
            className={`rounded-full border px-3.5 py-1 font-mono text-[11px] font-semibold ${
              order.status === 'cancelled'
                ? 'border-[#A83D42]/35 bg-[#A83D42]/12 text-[#8E2F34]'
                : order.status === 'delivered' || order.status === 'confirmed'
                  ? 'border-[#849B83]/45 bg-[#849B83]/18 text-[#2F4430]'
                  : 'border-[#E8E3DC] bg-[#F8F6F2] text-[#242323]'
            }`}
          >
            {ORDER_STATUS_LABELS[order.status]}
          </span>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-5 text-xs sm:grid-cols-3">
          <div>
            <span className="block font-mono text-[10px] uppercase text-[#77736F]">Recipient</span>
            <p className="mt-1 font-medium text-[#171717]">{order.customerName}</p>
            <p className="font-mono text-[#77736F]">{order.customerPhone}</p>
            <p className="mt-1 text-[#77736F]">
              {order.shippingAddress.street_address}, {order.shippingAddress.area},{' '}
              {order.shippingAddress.district}, {order.shippingAddress.division}
            </p>
          </div>

          <div>
            <span className="block font-mono text-[10px] uppercase text-[#77736F]">Payment</span>
            {order.payment ? (
              <>
                <p className="mt-1 font-medium text-[#171717]">
                  {PAYMENT_METHOD_LABELS[order.payment.paymentMethod]}
                </p>
                <p className="mt-0.5 font-mono text-[11px] text-[#77736F]">
                  Status:{' '}
                  <strong
                    className={
                      order.payment.status === 'paid' ? 'text-[#2F4430]' : 'text-[#8E2F34]'
                    }
                  >
                    {PAYMENT_STATUS_LABELS[
                      order.payment.status as keyof typeof PAYMENT_STATUS_LABELS
                    ] ?? order.payment.status}
                  </strong>
                </p>
                {order.payment.manualReference && (
                  <p className="mt-0.5 font-mono text-[10.5px] text-[#77736F]">
                    Ref: {order.payment.manualReference}
                  </p>
                )}
              </>
            ) : (
              <p className="mt-1 text-[#77736F]">Pending</p>
            )}
          </div>

          <div>
            <span className="block font-mono text-[10px] uppercase text-[#77736F]">Delivery</span>
            <p className="mt-1 font-medium text-[#171717]">
              {order.shipment?.status ? order.shipment.status.replace(/_/g, ' ') : 'Pending'}
            </p>
            {order.shipment?.courierName && (
              <p className="text-[#77736F]">Courier: {order.shipment.courierName}</p>
            )}
            {order.shipment?.trackingNumber && (
              <p className="font-mono text-[11px] text-[#A83D42]">
                Tracking: {order.shipment.trackingNumber}
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Items */}
      <div className="overflow-hidden rounded-3xl border border-[#E8E3DC] bg-white">
        <div className="border-b border-[#E8E3DC] bg-[#F8F6F2] px-6 py-3 font-mono text-[10.5px] uppercase tracking-[0.08em] text-[#77736F]">
          Order Items (Snapshot at Purchase)
        </div>
        <div className="divide-y divide-[#E8E3DC] px-6">
          {order.items.map((item) => (
            <div key={item.id} className="flex flex-wrap items-center justify-between gap-3 py-4 text-xs">
              <div>
                <p className="font-medium text-[#171717]">{item.nameSnapshot}</p>
                <p className="font-mono text-[10.5px] text-[#77736F]">
                  {item.skuSnapshot} · Grade {item.conditionGradeSnapshot} · {item.testStatusSnapshot}
                </p>
              </div>
              <div className="text-right font-mono">
                <p className="font-semibold text-[#171717]">{formatBdt(item.lineTotalBdt)}</p>
                <p className="text-[10.5px] text-[#77736F]">
                  {item.quantity} × {formatBdt(item.unitPriceBdt)}
                </p>
              </div>
            </div>
          ))}
        </div>
        <div className="space-y-1.5 border-t border-[#E8E3DC] bg-[#F8F6F2]/50 px-6 py-4 text-xs">
          <div className="flex justify-between">
            <span className="text-[#77736F]">Subtotal</span>
            <span className="font-mono">{formatBdt(order.subtotalBdt)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-[#77736F]">Delivery Fee</span>
            <span className="font-mono">
              {order.deliveryFeeBdt === 0 ? 'Free' : formatBdt(order.deliveryFeeBdt)}
            </span>
          </div>
          <div className="flex justify-between border-t border-[#E8E3DC] pt-2 text-sm font-semibold">
            <span>Total</span>
            <span className="font-mono">{formatBdt(order.totalBdt)}</span>
          </div>
        </div>
      </div>

      {/* Cancellation Action */}
      {canCancel && (
        <form action={cancelAction} className="space-y-3 rounded-3xl border border-[#E8E3DC] bg-white p-6">
          <input type="hidden" name="orderId" value={order.id} />
          <h2 className="flex items-center gap-2 text-sm font-semibold text-[#171717]">
            <XCircle className="h-4 w-4 text-[#A83D42]" />
            <span>Cancel Order</span>
          </h2>
          <p className="text-xs text-[#77736F]">
            Because this order is still pending confirmation, you may cancel it and reserved stock will return to inventory automatically.
          </p>
          <StatusBanner state={cancelState} />
          <div className="flex flex-col gap-2.5 sm:flex-row">
            <input
              name="reason"
              required
              minLength={3}
              placeholder="Reason for cancellation..."
              className="flex-1 rounded-xl border border-[#E8E3DC] bg-[#F8F6F2]/40 px-3.5 py-2 text-xs text-[#171717]"
            />
            <button
              type="submit"
              disabled={cancelling}
              className="inline-flex items-center justify-center gap-1.5 rounded-full bg-[#A83D42] px-5 py-2 text-xs font-medium text-white hover:bg-[#8E2F34] disabled:opacity-50"
            >
              {cancelling && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              <span>Cancel Order</span>
            </button>
          </div>
        </form>
      )}

      {/* Refunds Section */}
      <div className="space-y-4 rounded-3xl border border-[#E8E3DC] bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-[#171717]">
            <RotateCcw className="h-4 w-4 text-[#A83D42]" />
            <span>Returns &amp; Refunds</span>
          </h2>
          <span className="font-mono text-[11px] text-[#77736F]">
            Verified paid balance: <strong className="text-[#171717]">{formatBdt(order.refundableBalanceBdt)}</strong>
          </span>
        </div>

        <StatusBanner state={refundState} />

        {canRequestRefund ? (
          <form action={refundAction} className="space-y-3 rounded-2xl bg-[#F8F6F2] p-4 text-xs">
            <input type="hidden" name="orderId" value={order.id} />
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <select
                name="reasonCategory"
                required
                className="rounded-xl border border-[#E8E3DC] bg-white px-3 py-2 text-xs"
              >
                {REFUND_REASON_OPTIONS.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
              <input
                name="requestedAmountBdt"
                type="number"
                min={1}
                max={order.refundableBalanceBdt}
                step="1"
                required
                defaultValue={order.refundableBalanceBdt}
                placeholder="Requested amount BDT"
                className="rounded-xl border border-[#E8E3DC] bg-white px-3 py-2 font-mono text-xs"
              />
            </div>
            <textarea
              name="customerNotes"
              rows={2}
              required
              minLength={5}
              placeholder="Explain the issue or defect in detail..."
              className="w-full rounded-xl border border-[#E8E3DC] bg-white px-3 py-2 text-xs"
            />
            <button
              type="submit"
              disabled={requestingRefund}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#171717] px-5 py-2 text-xs font-medium text-[#F8F6F2] hover:bg-[#A83D42] disabled:opacity-50"
            >
              {requestingRefund && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              <span>Submit Refund Request</span>
            </button>
          </form>
        ) : (
          <p className="text-xs text-[#77736F]">
            Refund claims only apply after payment is verified as <strong>Paid</strong>. Unpaid Cash on Delivery orders can be cancelled before dispatch instead.
          </p>
        )}

        {order.refunds.length > 0 && (
          <div className="divide-y divide-[#E8E3DC] rounded-2xl border border-[#E8E3DC]">
            {order.refunds.map((r) => (
              <div key={r.id} className="flex flex-wrap items-center justify-between gap-2 p-3.5 text-xs">
                <div>
                  <strong className="text-[#171717]">{r.reasonCategory}</strong> ·{' '}
                  <span className="font-mono">{formatBdt(r.requestedAmountBdt)}</span>
                  <p className="text-[11px] text-[#77736F]">{r.customerNotes}</p>
                </div>
                <span className="rounded-full bg-[#F8F6F2] px-2.5 py-0.5 font-mono text-[10px] text-[#242323]">
                  {REFUND_STATUS_LABELS[r.status]}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Status Timeline */}
      <div className="rounded-3xl border border-[#E8E3DC] bg-white p-6">
        <h2 className="text-sm font-semibold text-[#171717]">Order Timeline</h2>
        <ol className="mt-3 space-y-2.5 text-xs">
          {order.history.map((h) => (
            <li
              key={h.id}
              className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#E8E3DC]/60 pb-2 last:border-0"
            >
              <span>
                <strong className="font-mono text-[#A83D42]">
                  {ORDER_STATUS_LABELS[h.toStatus] ?? h.toStatus}
                </strong>
                {h.note ? ` — ${h.note}` : ''}
              </span>
              <span className="font-mono text-[10px] text-[#77736F]">
                {new Date(h.createdAt).toLocaleString('en-BD')}
              </span>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}
