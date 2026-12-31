import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { AlertCircle, ArrowLeft } from 'lucide-react';
import { PrintInvoiceButton } from '@/components/shared/PrintInvoiceButton';
import { requireAuthenticatedUser } from '@/lib/auth/session';
import { getSiteBrandSettings } from '@/lib/data/repository';
import { isOrderInvoiceEligible } from '@/lib/domain/invoices';
import { formatBdt } from '@/lib/domain/pricing';
import { getAdminOrderById, getCustomerOrderById } from '@/lib/orders/queries';
import {
  ORDER_STATUS_LABELS,
  PAYMENT_METHOD_LABELS,
  PAYMENT_STATUS_LABELS,
} from '@/lib/orders/validation';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Order Invoice',
  robots: { index: false, follow: false },
};

interface Props {
  params: Promise<{ id: string }>;
}

export default async function OrderInvoicePage({ params }: Props) {
  const { id } = await params;
  const auth = await requireAuthenticatedUser(`/orders/${id}/invoice`);

  if (!auth.userId) {
    notFound();
  }

  // Owners view their own invoice; verified staff may also open via RBAC.
  const order = auth.isStaff
    ? await getAdminOrderById(id)
    : await getCustomerOrderById(id, auth.userId);

  if (!order) {
    notFound();
  }

  const { brand } = await getSiteBrandSettings();
  const eligible = isOrderInvoiceEligible(order.status);

  return (
    <div className="min-h-screen bg-[#F8F6F2] py-8 print:bg-white print:py-0">
      <div className="mx-auto max-w-3xl space-y-5 px-4 sm:px-6 print:max-w-none print:px-0">
        <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
          <Link
            href={auth.isStaff ? `/admin/orders/${order.id}` : `/orders/${order.id}`}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#77736F] hover:text-[#171717]"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Back to Order</span>
          </Link>
          {eligible && <PrintInvoiceButton />}
        </div>

        {!eligible ? (
          <div className="rounded-3xl border border-amber-300 bg-amber-50 p-6 text-xs text-amber-900">
            <div className="flex items-start gap-2.5">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <div>
                <p className="text-sm font-semibold">Invoice not available yet</p>
                <p className="mt-1">
                  Order <strong className="font-mono">{order.orderNumber}</strong> is currently{' '}
                  <strong>{ORDER_STATUS_LABELS[order.status] ?? order.status}</strong>. Invoices are
                  issued only for confirmed, non-cancelled orders.
                </p>
              </div>
            </div>
          </div>
        ) : (
          <article className="rounded-3xl border border-[#E8E3DC] bg-white p-7 sm:p-10 print:rounded-none print:border-0 print:p-6">
            <header className="flex flex-wrap items-start justify-between gap-6 border-b border-[#E8E3DC] pb-6">
              <div>
                <p className="font-mono text-[10.5px] uppercase tracking-[0.12em] text-[#A83D42]">
                  {brand.name} · Hardware Lab
                </p>
                <h1 className="mt-1 font-serif text-3xl text-[#171717]">Order Invoice</h1>
                <p className="mt-1 text-xs text-[#77736F]">{brand.hubAddress}</p>
                <p className="text-xs text-[#77736F]">
                  {brand.supportEmail} · {brand.supportPhone}
                </p>
              </div>
              <div className="text-left text-xs sm:text-right">
                <p className="font-mono text-[10px] uppercase text-[#77736F]">Order Reference</p>
                <p className="font-mono text-lg font-semibold text-[#171717]">{order.orderNumber}</p>
                <p className="mt-2 text-[#77736F]">
                  Date:{' '}
                  <strong className="text-[#171717]">
                    {new Date(order.createdAt).toLocaleDateString('en-BD', { dateStyle: 'medium' })}
                  </strong>
                </p>
                <p className="text-[#77736F]">
                  Status:{' '}
                  <strong className="text-[#171717]">
                    {ORDER_STATUS_LABELS[order.status] ?? order.status}
                  </strong>
                </p>
              </div>
            </header>

            <section className="mt-6 grid grid-cols-1 gap-4 text-xs sm:grid-cols-2">
              <div className="rounded-xl border border-[#E8E3DC] bg-[#F8F6F2]/60 p-4">
                <p className="font-mono text-[10px] uppercase text-[#77736F]">Billed To</p>
                <p className="mt-1 text-sm font-semibold text-[#171717]">{order.customerName}</p>
                <p className="text-[#77736F]">{order.customerPhone}</p>
                {order.customerEmail && <p className="text-[#77736F]">{order.customerEmail}</p>}
                <p className="mt-1 text-[#242323]">
                  {order.shippingAddress.street_address}, {order.shippingAddress.area},{' '}
                  {order.shippingAddress.district}, {order.shippingAddress.division}
                </p>
              </div>
              <div className="rounded-xl border border-[#E8E3DC] bg-[#F8F6F2]/60 p-4">
                <p className="font-mono text-[10px] uppercase text-[#77736F]">Payment Summary</p>
                <p className="mt-1 text-[#242323]">
                  Method:{' '}
                  <strong>
                    {order.payment
                      ? (PAYMENT_METHOD_LABELS[
                          order.payment.paymentMethod as keyof typeof PAYMENT_METHOD_LABELS
                        ] ?? order.payment.paymentMethod)
                      : 'Not recorded'}
                  </strong>
                </p>
                <p className="mt-0.5 text-[#242323]">
                  Payment Status:{' '}
                  <strong>
                    {order.payment
                      ? (PAYMENT_STATUS_LABELS[
                          order.payment.status as keyof typeof PAYMENT_STATUS_LABELS
                        ] ?? order.payment.status)
                      : 'Pending'}
                  </strong>
                </p>
                {order.payment?.manualReference && (
                  <p className="mt-0.5 font-mono text-[11px] text-[#77736F]">
                    Ref: {order.payment.manualReference}
                  </p>
                )}
              </div>
            </section>

            <section className="mt-6 overflow-x-auto">
              <table className="w-full min-w-[460px] text-left text-xs">
                <thead className="border-b border-[#E8E3DC] bg-[#F8F6F2] font-mono text-[10px] uppercase text-[#77736F]">
                  <tr>
                    <th className="px-3 py-2.5">Item</th>
                    <th className="px-3 py-2.5">SKU</th>
                    <th className="px-3 py-2.5 text-right">Qty</th>
                    <th className="px-3 py-2.5 text-right">Unit Price</th>
                    <th className="px-3 py-2.5 text-right">Line Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E8E3DC]">
                  {order.items.map((item) => (
                    <tr key={item.id}>
                      <td className="px-3 py-2.5 font-medium text-[#171717]">
                        {item.nameSnapshot}
                      </td>
                      <td className="px-3 py-2.5 font-mono text-[11px] text-[#77736F]">
                        {item.skuSnapshot}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono">{item.quantity}</td>
                      <td className="px-3 py-2.5 text-right font-mono">
                        {formatBdt(item.unitPriceBdt)}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono font-semibold text-[#171717]">
                        {formatBdt(item.lineTotalBdt)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>

            <section className="mt-6 flex justify-end">
              <dl className="w-full max-w-xs space-y-1.5 text-xs">
                <div className="flex justify-between text-[#77736F]">
                  <dt>Subtotal</dt>
                  <dd className="font-mono text-[#171717]">{formatBdt(order.subtotalBdt)}</dd>
                </div>
                {order.discountBdt > 0 && (
                  <div className="flex justify-between text-[#2F4430]">
                    <dt>Promo{order.couponCode ? ` (${order.couponCode})` : ''}</dt>
                    <dd className="font-mono">−{formatBdt(order.discountBdt)}</dd>
                  </div>
                )}
                {order.loyaltyDiscountBdt > 0 && (
                  <div className="flex justify-between text-[#2F4430]">
                    <dt>
                      Loyalty
                      {order.loyaltyPointsRedeemed > 0 ? ` (${order.loyaltyPointsRedeemed} pts)` : ''}
                    </dt>
                    <dd className="font-mono">−{formatBdt(order.loyaltyDiscountBdt)}</dd>
                  </div>
                )}
                <div className="flex justify-between text-[#77736F]">
                  <dt>Delivery Charges</dt>
                  <dd className="font-mono text-[#171717]">{formatBdt(order.deliveryFeeBdt)}</dd>
                </div>
                <div className="flex justify-between border-t border-[#E8E3DC] pt-2 text-sm font-semibold text-[#171717]">
                  <dt>Total (BDT)</dt>
                  <dd className="font-mono">{formatBdt(order.totalBdt)}</dd>
                </div>
              </dl>
            </section>

            <footer className="mt-8 border-t border-[#E8E3DC] pt-4 text-[10.5px] text-[#77736F]">
              This document reflects the recorded order and payment state in RePart BD. Payment is
              considered complete only when verified by RePart BD staff or an approved gateway.
            </footer>
          </article>
        )}
      </div>
    </div>
  );
}
