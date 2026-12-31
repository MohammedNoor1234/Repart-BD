'use client';

import { useActionState } from 'react';
import Link from 'next/link';
import {
  CheckCircle2,
  Clock,
  Info,
  Loader2,
  Printer,
  RotateCcw,
  XCircle,
} from 'lucide-react';
import { isOrderInvoiceEligible } from '@/lib/domain/invoices';
import { StatusBanner } from '@/components/shared/StatusBanner';
import { StatusProgressBar } from '@/components/shared/StatusProgressBar';
import { OnlinePaymentPanel } from '@/components/orders/OnlinePaymentPanel';
import {
  cancelOrderAction,
  requestRefundAction,
  type OrderActionState,
} from '@/lib/orders/actions';
import type { PaymentGatewayStatus } from '@/lib/payments/types';
import {
  getOrderBadgeTone,
  getOrderNextStep,
  getOrderStageSteps,
  getToneBadgeClasses,
} from '@/lib/domain/customer-guidance';
import { getShipmentStageSteps, SHIPMENT_STATUS_LABELS, type ShipmentStatus } from '@/lib/domain/status';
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

export function CustomerOrderDetailClient({
  order,
  justPlaced,
  gatewayStatuses,
  paymentCallback,
}: {
  order: OrderDetailData;
  justPlaced?: boolean;
  gatewayStatuses?: PaymentGatewayStatus[];
  paymentCallback?: string;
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
  const nextStep = getOrderNextStep(order.status, order.payment?.status);
  const stageSteps = getOrderStageSteps(order.status);

  return (
    <div className="space-y-6">
      {justPlaced && (
        <div
          role="status"
          className="flex items-start gap-3 rounded-2xl border border-[#849B83]/45 bg-[#849B83]/15 p-5 text-xs text-[#2F4430]"
        >
          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
          <div>
            <p className="text-sm font-semibold">Order confirmed &amp; received!</p>
            <p className="mt-1">
              Reference <strong className="font-mono">{order.orderNumber}</strong> has been created
              with atomic stock reservation.
              {order.payment?.paymentMethod === 'cash_on_delivery' &&
                ' Your Cash on Delivery payment remains Pending (Unpaid) until collected upon delivery.'}
            </p>
          </div>
        </div>
      )}

      {/* Header Summary + Visual Progress */}
      <div className="rounded-3xl border border-[#E8E3DC] bg-white p-6 sm:p-8">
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
          <div className="flex flex-wrap items-center gap-2">
            {isOrderInvoiceEligible(order.status) && (
              <Link
                href={`/orders/${order.id}/invoice`}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#849B83]/45 bg-[#849B83]/15 px-3.5 py-1 text-[11px] font-medium text-[#2F4430] hover:bg-[#849B83]/25"
              >
                <Printer className="h-3 w-3" aria-hidden="true" />
                <span>Invoice / PDF</span>
              </Link>
            )}
            <span
              className={`rounded-full border px-3.5 py-1 font-mono text-[11px] font-semibold ${getToneBadgeClasses(
                getOrderBadgeTone(order.status)
              )}`}
            >
              {ORDER_STATUS_LABELS[order.status]}
            </span>
          </div>
        </div>

        {/* 5-Stage Fulfillment Progress */}
        <div className="mt-6">
          <StatusProgressBar steps={stageSteps} label="Order fulfillment progress" />
        </div>

        {/* Next-Step Guidance Callout */}
        <div
          className={`mt-6 flex items-start gap-3 rounded-2xl border p-4 text-xs ${getToneBadgeClasses(
            nextStep.tone
          )}`}
        >
          <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <div>
            <p className="font-semibold">{nextStep.headline}</p>
            <p className="mt-0.5 leading-relaxed opacity-90">{nextStep.actionHint}</p>
          </div>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-4 text-xs sm:grid-cols-3">
          <div className="rounded-2xl border border-[#E8E3DC] bg-[#F8F6F2]/55 p-4">
            <span className="block font-mono text-[10px] uppercase tracking-[0.08em] text-[#77736F]">
              Recipient
            </span>
            <p className="mt-1.5 font-medium text-[#171717]">{order.customerName}</p>
            <p className="font-mono text-[#77736F]">{order.customerPhone}</p>
            <p className="mt-1 leading-relaxed text-[#77736F]">
              {order.shippingAddress.street_address}, {order.shippingAddress.area},{' '}
              {order.shippingAddress.district}, {order.shippingAddress.division}
            </p>
          </div>

          <div className="rounded-2xl border border-[#E8E3DC] bg-[#F8F6F2]/55 p-4">
            <span className="block font-mono text-[10px] uppercase tracking-[0.08em] text-[#77736F]">
              Payment
            </span>
            {order.payment ? (
              <>
                <p className="mt-1.5 font-medium text-[#171717]">
                  {PAYMENT_METHOD_LABELS[order.payment.paymentMethod]}
                </p>
                <span
                  className={`mt-1.5 inline-block rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-semibold ${
                    order.payment.status === 'paid'
                      ? 'border-[#849B83]/45 bg-[#849B83]/18 text-[#2F4430]'
                      : 'border-[#A83D42]/30 bg-white text-[#8E2F34]'
                  }`}
                >
                  {PAYMENT_STATUS_LABELS[
                    order.payment.status as keyof typeof PAYMENT_STATUS_LABELS
                  ] ?? order.payment.status}
                </span>
                {order.payment.manualReference && (
                  <p className="mt-1.5 font-mono text-[10.5px] text-[#77736F]">
                    Ref: {order.payment.manualReference}
                  </p>
                )}
                {order.payment.paidAt && (
                  <p className="mt-1 font-mono text-[10px] text-[#77736F]">
                    Verified: {new Date(order.payment.paidAt).toLocaleDateString('en-BD')}
                  </p>
                )}
              </>
            ) : (
              <p className="mt-1.5 text-[#77736F]">Pending verification</p>
            )}
          </div>

          <div className="rounded-2xl border border-[#E8E3DC] bg-[#F8F6F2]/55 p-4">
            <span className="block font-mono text-[10px] uppercase tracking-[0.08em] text-[#77736F]">
              Delivery
            </span>
            <p className="mt-1.5 font-medium capitalize text-[#171717]">
              {order.shipment?.status ? order.shipment.status.replace(/_/g, ' ') : 'Pending dispatch'}
            </p>
            {order.shipment?.courierName && (
              <p className="mt-1 text-[#77736F]">Courier: {order.shipment.courierName}</p>
            )}
            {order.shipment?.trackingNumber && (
              <p className="mt-1 font-mono text-[11px] text-[#A83D42]">
                Tracking: {order.shipment.trackingNumber}
              </p>
            )}
            {order.shipment?.dispatchedAt && (
              <p className="mt-1 font-mono text-[10px] text-[#77736F]">
                Dispatched: {new Date(order.shipment.dispatchedAt).toLocaleDateString('en-BD')}
              </p>
            )}
            {order.shipment?.deliveredAt && (
              <p className="mt-0.5 font-mono text-[10px] text-[#2F4430]">
                Delivered: {new Date(order.shipment.deliveredAt).toLocaleDateString('en-BD')}
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Delivery & Tracking Timeline (Customer-safe — internal notes hidden) */}
      {order.shipment && (
        <div className="rounded-3xl border border-[#E8E3DC] bg-white p-6">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-4">
            <div>
              <span className="font-mono text-[10.5px] uppercase tracking-[0.1em] text-[#77736F]">
                Delivery &amp; Courier Tracking
              </span>
              <h2 className="mt-0.5 font-serif text-xl text-[#171717]">
                {SHIPMENT_STATUS_LABELS[order.shipment.status as ShipmentStatus] ??
                  order.shipment.status.replace(/_/g, ' ')}
              </h2>
            </div>
            {order.shipment.trackingNumber && (
              <span className="rounded-full border border-[#E8E3DC] bg-[#F8F6F2] px-3 py-1 font-mono text-[11px] font-medium text-[#A83D42]">
                {order.shipment.courierName ? `${order.shipment.courierName}: ` : ''}
                {order.shipment.trackingNumber}
              </span>
            )}
          </div>
          <StatusProgressBar
            steps={getShipmentStageSteps(order.shipment.status)}
            label="Delivery progress"
          />
          <p className="mt-3 text-[11px] text-[#77736F]">
            Delivery timing is confirmed manually upon courier dispatch — no estimated arrival date is displayed unless recorded by staff or courier.
          </p>
        </div>
      )}

      {/* Items */}
      <div className="overflow-hidden rounded-3xl border border-[#E8E3DC] bg-white">
        <div className="border-b border-[#E8E3DC] bg-[#F8F6F2] px-6 py-3 font-mono text-[10.5px] uppercase tracking-[0.08em] text-[#77736F]">
          Order Items (Snapshot at Purchase)
        </div>
        <div className="divide-y divide-[#E8E3DC] px-6">
          {order.items.map((item) => (
            <div
              key={item.id}
              className="flex flex-wrap items-center justify-between gap-3 py-4 text-xs"
            >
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
          {order.discountBdt > 0 && (
            <div className="flex justify-between text-[#2F4430]">
              <span>Promo Discount{order.couponCode ? ` (${order.couponCode})` : ''}</span>
              <span className="font-mono">−{formatBdt(order.discountBdt)}</span>
            </div>
          )}
          {order.loyaltyDiscountBdt > 0 && (
            <div className="flex justify-between text-[#2F4430]">
              <span>
                Loyalty Redemption
                {order.loyaltyPointsRedeemed > 0 ? ` (${order.loyaltyPointsRedeemed} pts)` : ''}
              </span>
              <span className="font-mono">−{formatBdt(order.loyaltyDiscountBdt)}</span>
            </div>
          )}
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
      {gatewayStatuses && gatewayStatuses.length > 0 && (
        <OnlinePaymentPanel
          orderId={order.id}
          paymentStatus={order.payment?.status}
          orderStatus={order.status}
          gatewayStatuses={gatewayStatuses}
          callbackParam={paymentCallback}
        />
      )}

      {canCancel && (
        <form
          action={cancelAction}
          className="space-y-3 rounded-3xl border border-[#E8E3DC] bg-white p-6"
        >
          <input type="hidden" name="orderId" value={order.id} />
          <h2 className="flex items-center gap-2 text-sm font-semibold text-[#171717]">
            <XCircle className="h-4 w-4 text-[#A83D42]" aria-hidden="true" />
            <span>Cancel Order</span>
          </h2>
          <p className="text-xs text-[#77736F]">
            Because this order is still pending confirmation, you may cancel it and reserved stock
            will return to inventory automatically.
          </p>
          <StatusBanner state={cancelState} radius="xl" />
          <div className="flex flex-col gap-2.5 sm:flex-row">
            <input
              name="reason"
              required
              minLength={3}
              placeholder="Reason for cancellation..."
              aria-label="Reason for cancellation"
              className="flex-1 rounded-xl border border-[#E8E3DC] bg-[#F8F6F2]/40 px-3.5 py-2 text-xs text-[#171717] focus:border-[#A83D42] focus:bg-white focus:outline-none"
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
            <RotateCcw className="h-4 w-4 text-[#A83D42]" aria-hidden="true" />
            <span>Returns &amp; Refunds</span>
          </h2>
          <span className="font-mono text-[11px] text-[#77736F]">
            Verified paid balance:{' '}
            <strong className="text-[#171717]">{formatBdt(order.refundableBalanceBdt)}</strong>
          </span>
        </div>

        <StatusBanner state={refundState} radius="xl" />

        {canRequestRefund ? (
          <form action={refundAction} className="space-y-3 rounded-2xl bg-[#F8F6F2] p-4 text-xs">
            <input type="hidden" name="orderId" value={order.id} />
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <select
                name="reasonCategory"
                required
                aria-label="Refund reason category"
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
                aria-label="Requested refund amount in BDT"
                className="rounded-xl border border-[#E8E3DC] bg-white px-3 py-2 font-mono text-xs"
              />
            </div>
            <textarea
              name="customerNotes"
              rows={2}
              required
              minLength={5}
              placeholder="Explain the issue or defect in detail..."
              aria-label="Refund explanation"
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
            Refund claims only apply after payment is verified as <strong>Paid</strong>. Unpaid Cash
            on Delivery orders can be cancelled before dispatch instead.
          </p>
        )}

        {order.refunds.length > 0 && (
          <div className="divide-y divide-[#E8E3DC] rounded-2xl border border-[#E8E3DC]">
            {order.refunds.map((r) => (
              <div
                key={r.id}
                className="flex flex-wrap items-start justify-between gap-3 p-4 text-xs"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <strong className="text-[#171717]">{r.reasonCategory}</strong>
                    <span className="font-mono text-[11px] text-[#77736F]">
                      Requested: {formatBdt(r.requestedAmountBdt)}
                    </span>
                    {r.approvedAmountBdt !== null && (
                      <span className="font-mono text-[11px] font-medium text-[#2F4430]">
                        · Approved: {formatBdt(r.approvedAmountBdt)}
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-[#77736F]">{r.customerNotes}</p>
                  <p className="text-[10.5px] text-[#77736F]">
                    Return shipping: <span className="capitalize">{r.shippingResponsibility}</span>
                    {r.refundedAt &&
                      ` · Settled ${new Date(r.refundedAt).toLocaleDateString('en-BD')}`}
                  </p>
                </div>
                <span className="rounded-full border border-[#E8E3DC] bg-[#F8F6F2] px-2.5 py-0.5 font-mono text-[10px] font-medium text-[#242323]">
                  {REFUND_STATUS_LABELS[r.status]}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Vertical Status Timeline */}
      <div className="rounded-3xl border border-[#E8E3DC] bg-white p-6 sm:p-8">
        <h2 className="flex items-center gap-2 font-serif text-2xl text-[#171717]">
          <Clock className="h-5 w-5 text-[#A83D42]" aria-hidden="true" />
          <span>Order Timeline</span>
        </h2>
        {order.history.length === 0 ? (
          <p className="mt-3 text-xs text-[#77736F]">No order status updates logged yet.</p>
        ) : (
          <ol className="mt-5 space-y-4 border-l border-[#E8E3DC] pl-5">
            {order.history.map((h, idx) => (
              <li key={h.id} className="relative">
                <span
                  className={`absolute -left-[25px] top-1 h-2.5 w-2.5 rounded-full border-2 border-white ${
                    idx === order.history.length - 1 ? 'bg-[#A83D42]' : 'bg-[#849B83]'
                  }`}
                />
                <p className="text-xs font-semibold text-[#171717]">
                  {ORDER_STATUS_LABELS[h.toStatus] ?? h.toStatus}
                </p>
                {h.note && <p className="mt-0.5 text-xs text-[#77736F]">{h.note}</p>}
                <p className="mt-0.5 font-mono text-[10px] text-[#77736F]">
                  {new Date(h.createdAt).toLocaleString('en-BD')}
                </p>
              </li>
            ))}
          </ol>
        )}
      </div>
    </div>
  );
}
