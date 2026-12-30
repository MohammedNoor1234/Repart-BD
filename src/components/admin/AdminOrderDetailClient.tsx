'use client';

import { useActionState } from 'react';
import {
  CreditCard,
  Loader2,
  Truck,
  XCircle,
} from 'lucide-react';
import { StatusBanner } from '@/components/shared/StatusBanner';
import { CourierDispatchPanel } from '@/components/admin/CourierDispatchPanel';
import {
  cancelOrderAction,
  updateOrderStatusAction,
  updatePaymentStatusAction,
  updateShipmentAction,
  type OrderActionState,
} from '@/lib/orders/actions';
import type { CourierConfigStatus } from '@/lib/couriers/types';
import type { PaymentGatewayStatus } from '@/lib/payments/types';
import {
  canAdminCancelOrder,
  ORDER_STATUS_LABELS,
  PAYMENT_METHOD_LABELS,
  PAYMENT_STATUS_LABELS,
  REFUND_STATUS_LABELS,
} from '@/lib/orders/validation';
import { canTransitionOrderStatus } from '@/lib/domain/status';
import { formatBdt } from '@/lib/domain/pricing';
import type { OrderDetailData } from '@/lib/orders/queries';
import type { OrderStatus } from '@/types/domain';

const INITIAL_STATE: OrderActionState = { status: 'idle' };

const ALL_STATUSES: OrderStatus[] = [
  'pending_confirmation',
  'confirmed',
  'processing',
  'shipped',
  'delivered',
  'return_requested',
  'returned',
  'refund_pending',
  'refunded',
];

export function AdminOrderDetailClient({
  order,
  courierStatuses,
  gatewayStatuses,
}: {
  order: OrderDetailData;
  courierStatuses?: CourierConfigStatus[];
  gatewayStatuses?: PaymentGatewayStatus[];
}) {
  const [statusState, statusAction, statusPending] = useActionState(
    updateOrderStatusAction,
    INITIAL_STATE
  );
  const [cancelState, cancelAction, cancelPending] = useActionState(
    cancelOrderAction,
    INITIAL_STATE
  );
  const [payState, payAction, payPending] = useActionState(
    updatePaymentStatusAction,
    INITIAL_STATE
  );
  const [shipState, shipAction, shipPending] = useActionState(
    updateShipmentAction,
    INITIAL_STATE
  );

  const validNextStatuses = ALL_STATUSES.filter((s) =>
    canTransitionOrderStatus(order.status, s)
  );
  const allowCancel = canAdminCancelOrder(order.status);

  return (
    <div className="space-y-6">
      {/* Header & Snapshots */}
      <div className="rounded-xl border border-[#E8E3DC] bg-white p-5">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E8E3DC] pb-4">
          <div>
            <span className="font-mono text-[10.5px] uppercase tracking-[0.1em] text-[#A83D42]">
              Order Operations
            </span>
            <h1 className="mt-1 font-mono text-2xl font-semibold text-[#171717]">
              {order.orderNumber}
            </h1>
            <p className="mt-1 text-xs text-[#77736F]">
              Created {new Date(order.createdAt).toLocaleString('en-BD')}
            </p>
          </div>
          <span
            className={`rounded-full border px-3 py-1 font-mono text-[11px] font-semibold ${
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

        <div className="mt-4 grid grid-cols-1 gap-4 text-xs sm:grid-cols-3">
          <div>
            <span className="block font-mono text-[10px] uppercase text-[#77736F]">Customer</span>
            <p className="mt-1 font-medium text-[#171717]">{order.customerName}</p>
            <p className="font-mono text-[#77736F]">{order.customerPhone}</p>
            {order.customerEmail && <p className="text-[#77736F]">{order.customerEmail}</p>}
          </div>
          <div>
            <span className="block font-mono text-[10px] uppercase text-[#77736F]">Shipping Address</span>
            <p className="mt-1 text-[#242323]">
              {order.shippingAddress.street_address}, {order.shippingAddress.area}
            </p>
            <p className="text-[#77736F]">
              {order.shippingAddress.district}, {order.shippingAddress.division}{' '}
              {order.shippingAddress.postal_code}
            </p>
            {order.deliveryInstructions && (
              <p className="mt-1 italic text-[#77736F]">Note: {order.deliveryInstructions}</p>
            )}
          </div>
          <div>
            <span className="block font-mono text-[10px] uppercase text-[#77736F]">Totals</span>
            <p className="mt-1 font-mono text-[#77736F]">Subtotal: {formatBdt(order.subtotalBdt)}</p>
            <p className="font-mono text-[#77736F]">Shipping: {formatBdt(order.deliveryFeeBdt)}</p>
            <p className="mt-0.5 font-mono text-base font-semibold text-[#171717]">
              Total: {formatBdt(order.totalBdt)}
            </p>
          </div>
        </div>
      </div>

      {/* Items Table */}
      <div className="overflow-x-auto rounded-xl border border-[#E8E3DC] bg-white">
        <div className="border-b border-[#E8E3DC] bg-[#F8F6F2] px-4 py-2.5 font-mono text-[10px] uppercase text-[#77736F]">
          Line Items
        </div>
        <table className="w-full min-w-[600px] text-left text-xs">
          <tbody className="divide-y divide-[#E8E3DC]">
            {order.items.map((item) => (
              <tr key={item.id}>
                <td className="px-4 py-3">
                  <p className="font-medium text-[#171717]">{item.nameSnapshot}</p>
                  <span className="font-mono text-[10px] text-[#77736F]">
                    {item.skuSnapshot} · Grade {item.conditionGradeSnapshot} · {item.testStatusSnapshot}
                  </span>
                </td>
                <td className="px-4 py-3 text-right font-mono text-[#77736F]">
                  {item.quantity} × {formatBdt(item.unitPriceBdt)}
                </td>
                <td className="px-4 py-3 text-right font-mono font-semibold text-[#171717]">
                  {formatBdt(item.lineTotalBdt)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Order Status Controls */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <div className="space-y-3 rounded-xl border border-[#E8E3DC] bg-white p-5">
          <h2 className="text-sm font-semibold text-[#171717]">Update Order Status</h2>
          <StatusBanner state={statusState} size="compact" radius="lg" />
          {validNextStatuses.length === 0 ? (
            <p className="text-xs text-[#77736F]">No further forward transitions from this status.</p>
          ) : (
            <form action={statusAction} className="space-y-3">
              <input type="hidden" name="orderId" value={order.id} />
              <select
                name="toStatus"
                className="w-full rounded-lg border border-[#E8E3DC] bg-white px-3 py-2 text-xs"
              >
                {validNextStatuses.map((s) => (
                  <option key={s} value={s}>
                    {ORDER_STATUS_LABELS[s]}
                  </option>
                ))}
              </select>
              <input
                name="note"
                placeholder="Optional note shown in timeline..."
                className="w-full rounded-lg border border-[#E8E3DC] bg-[#F8F6F2]/40 px-3 py-2 text-xs"
              />
              <button
                type="submit"
                disabled={statusPending}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#171717] px-4 py-2 text-xs font-medium text-[#F8F6F2] hover:bg-[#A83D42]"
              >
                {statusPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                <span>Apply Status</span>
              </button>
            </form>
          )}
        </div>

        {/* Cancel & Atomic Stock Restore */}
        <div className="space-y-3 rounded-xl border border-[#E8E3DC] bg-white p-5">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-[#171717]">
            <XCircle className="h-4 w-4 text-[#A83D42]" />
            <span>Cancel &amp; Restore Stock</span>
          </h2>
          <StatusBanner state={cancelState} size="compact" radius="lg" />
          {allowCancel ? (
            <form action={cancelAction} className="space-y-3">
              <input type="hidden" name="orderId" value={order.id} />
              <p className="text-[11px] text-[#77736F]">
                Uses <code className="font-mono">cancel_order_atomic()</code> to restore stock once and cancel unpaid pending payments.
              </p>
              <input
                name="reason"
                required
                minLength={3}
                placeholder="Cancellation reason (required)..."
                className="w-full rounded-lg border border-[#E8E3DC] bg-[#F8F6F2]/40 px-3 py-2 text-xs"
              />
              <button
                type="submit"
                disabled={cancelPending}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#A83D42] px-4 py-2 text-xs font-medium text-white hover:bg-[#8E2F34]"
              >
                {cancelPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                <span>Cancel Order &amp; Restore Stock</span>
              </button>
            </form>
          ) : (
            <p className="text-xs text-[#77736F]">
              Direct cancellation is locked in status <strong>{ORDER_STATUS_LABELS[order.status]}</strong>.
            </p>
          )}
        </div>
      </div>

      {/* Payment & Shipment Controls */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {order.payment && (
          <form
            action={payAction}
            className="space-y-3 rounded-xl border border-[#E8E3DC] bg-white p-5"
          >
            <input type="hidden" name="paymentId" value={order.payment.id} />
            <input type="hidden" name="orderId" value={order.id} />
            <h2 className="flex items-center gap-2 text-sm font-semibold text-[#171717]">
              <CreditCard className="h-4 w-4 text-[#A83D42]" />
              <span>Payment Verification</span>
            </h2>
            <p className="text-[11px] text-[#77736F]">
              {PAYMENT_METHOD_LABELS[order.payment.paymentMethod]} · {formatBdt(order.payment.amountBdt)} · Current:{' '}
              <strong>
                {PAYMENT_STATUS_LABELS[order.payment.status as keyof typeof PAYMENT_STATUS_LABELS] ??
                  order.payment.status}
              </strong>
            </p>
            <StatusBanner state={payState} size="compact" radius="lg" />
            {gatewayStatuses && gatewayStatuses.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {gatewayStatuses.map((gw) => (
                  <span
                    key={gw.provider}
                    className={`rounded-full border px-2 py-0.5 font-mono text-[9.5px] uppercase ${
                      gw.configured
                        ? 'border-[#849B83]/45 bg-[#849B83]/18 text-[#2F4430]'
                        : 'border-[#E8E3DC] bg-[#F8F6F2] text-[#77736F]'
                    }`}
                  >
                    {gw.provider}: {gw.mode}
                  </span>
                ))}
              </div>
            )}
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <select
                name="status"
                defaultValue={order.payment.status}
                className="rounded-lg border border-[#E8E3DC] bg-white px-3 py-2 text-xs"
              >
                <option value="pending">Pending (Unpaid)</option>
                <option value="processing">Verifying</option>
                <option value="paid">Paid (Verified)</option>
                <option value="failed">Failed</option>
                <option value="cancelled">Cancelled</option>
              </select>
              <input
                name="manualReference"
                defaultValue={order.payment.manualReference ?? ''}
                placeholder="TrxID / Cash receipt ref"
                className="rounded-lg border border-[#E8E3DC] px-3 py-2 font-mono text-xs"
              />
            </div>
            <input
              name="notes"
              defaultValue={order.payment.notes}
              placeholder="Verification notes..."
              className="w-full rounded-lg border border-[#E8E3DC] px-3 py-2 text-xs"
            />
            <button
              type="submit"
              disabled={payPending}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#171717] px-4 py-2 text-xs font-medium text-[#F8F6F2] hover:bg-[#A83D42]"
            >
              {payPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              <span>Save Payment Status</span>
            </button>
          </form>
        )}

        {order.shipment && (
          <div className="space-y-4 rounded-xl border border-[#E8E3DC] bg-white p-5">
            {courierStatuses && courierStatuses.length > 0 && (
              <CourierDispatchPanel
                orderId={order.id}
                shipmentId={order.shipment.id}
                courierName={order.shipment.courierName}
                trackingNumber={order.shipment.trackingNumber}
                courierStatuses={courierStatuses}
              />
            )}
            <form action={shipAction} className="space-y-3">
              <input type="hidden" name="shipmentId" value={order.shipment.id} />
              <input type="hidden" name="orderId" value={order.id} />
              <h2 className="flex items-center gap-2 text-sm font-semibold text-[#171717]">
                <Truck className="h-4 w-4 text-[#849B83]" />
                <span>Shipment &amp; Tracking</span>
              </h2>
              <StatusBanner state={shipState} size="compact" radius="lg" />
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <input
                  name="courierName"
                  defaultValue={order.shipment.courierName}
                  placeholder="Courier (e.g., Steadfast / Pathao)"
                  className="rounded-lg border border-[#E8E3DC] px-3 py-2 text-xs"
                />
                <input
                  name="trackingNumber"
                  defaultValue={order.shipment.trackingNumber}
                  placeholder="Tracking / Consignment ID"
                  className="rounded-lg border border-[#E8E3DC] px-3 py-2 font-mono text-xs"
                />
              </div>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <select
                  name="status"
                  defaultValue={order.shipment.status}
                  className="rounded-lg border border-[#E8E3DC] bg-white px-3 py-2 text-xs"
                >
                  <option value="pending">Pending</option>
                  <option value="packed">Packed</option>
                  <option value="dispatched">Dispatched</option>
                  <option value="in_transit">In Transit</option>
                  <option value="out_for_delivery">Out for Delivery</option>
                  <option value="delivered">Delivered</option>
                  <option value="returned">Returned</option>
                  <option value="failed">Failed</option>
                </select>
                <input
                  name="notes"
                  defaultValue={order.shipment.notes}
                  placeholder="Internal delivery notes (staff only)..."
                  className="rounded-lg border border-[#E8E3DC] px-3 py-2 text-xs"
                />
              </div>
              <button
                type="submit"
                disabled={shipPending}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#171717] px-4 py-2 text-xs font-medium text-[#F8F6F2] hover:bg-[#A83D42]"
              >
                {shipPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                <span>Save Shipment</span>
              </button>
            </form>
          </div>
        )}
      </div>

      {/* Linked Refunds */}
      {order.refunds.length > 0 && (
        <div className="rounded-xl border border-[#E8E3DC] bg-white p-5">
          <h2 className="text-sm font-semibold text-[#171717]">Linked Refund Claims</h2>
          <div className="mt-3 divide-y divide-[#E8E3DC] text-xs">
            {order.refunds.map((r) => (
              <div key={r.id} className="flex flex-wrap justify-between gap-2 py-2.5">
                <div>
                  <strong>{r.reasonCategory}</strong> · {formatBdt(r.requestedAmountBdt)}
                  <p className="text-[#77736F]">{r.customerNotes}</p>
                </div>
                <span className="font-mono text-[10.5px] text-[#A83D42]">
                  {REFUND_STATUS_LABELS[r.status]}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Status History */}
      <div className="rounded-xl border border-[#E8E3DC] bg-white p-5">
        <h2 className="text-sm font-semibold text-[#171717]">Order Status History</h2>
        <ol className="mt-3 space-y-2 text-xs">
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
