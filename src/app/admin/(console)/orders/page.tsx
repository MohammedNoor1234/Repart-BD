import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowUpRight, MessageCircle, Phone, Search } from 'lucide-react';
import { AdminEmptyRow } from '@/components/admin/AdminEmptyRow';
import { AdminPageHeader } from '@/components/admin/AdminPageHeader';
import { requireStaffUser } from '@/lib/auth/session';
import { getOrderBadgeTone, getToneBadgeClasses } from '@/lib/domain/customer-guidance';
import { toTelHref, toWhatsAppHref } from '@/lib/domain/phone';
import { getAdminOrders } from '@/lib/orders/queries';
import { getCourierStatuses } from '@/lib/couriers/service';
import { getPaymentGatewayStatuses } from '@/lib/payments/service';
import {
  ORDER_STATUS_LABELS,
  PAYMENT_METHOD_LABELS,
  PAYMENT_STATUS_LABELS,
} from '@/lib/orders/validation';
import { formatBdt } from '@/lib/domain/pricing';
import type { OrderStatus } from '@/types/domain';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Orders & Payments | Admin',
};

interface Props {
  searchParams: Promise<{ q?: string; status?: string; payment?: string }>;
}

const STATUS_KEYS = Object.keys(ORDER_STATUS_LABELS) as OrderStatus[];
const QUICK_FILTERS: { label: string; status?: OrderStatus }[] = [
  { label: 'All' },
  { label: 'Pending', status: 'pending_confirmation' },
  { label: 'Confirmed', status: 'confirmed' },
  { label: 'Processing', status: 'processing' },
  { label: 'Shipped', status: 'shipped' },
  { label: 'Delivered', status: 'delivered' },
  { label: 'Cancelled', status: 'cancelled' },
];

export default async function AdminOrdersPage({ searchParams }: Props) {
  await requireStaffUser('/admin/orders');
  const params = await searchParams;
  const rows = await getAdminOrders({
    q: params.q,
    status: params.status,
    paymentStatus: params.payment,
  });
  const paymentStatuses = getPaymentGatewayStatuses();
  const courierStatuses = getCourierStatuses();
  const hasFilters = Boolean(params.q || params.status || params.payment);

  return (
    <div className="space-y-5">
      <AdminPageHeader
        eyebrow="Fulfillment & Payments"
        title="Orders"
        subtitle="Confirm orders, verify manual COD/MFS payments, log courier tracking, and handle cancellations."
        count={rows.length}
        countLabel="order"
        actions={
          <Link
            href="/admin/refunds"
            className="rounded-lg border border-[#E8E3DC] bg-white px-3.5 py-2 text-xs font-medium text-[#171717] hover:border-[#171717]"
          >
            Refunds Queue
          </Link>
        }
      />

      {/* Provider Readiness Strip (bKash, Nagad, Steadfast, Pathao) */}
      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-[#E8E3DC] bg-white px-4 py-3 text-[11px]">
        <span className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#77736F]">
          Gateways &amp; Couriers:
        </span>
        {[...paymentStatuses, ...courierStatuses].map((item) => (
          <span
            key={item.provider}
            title={
              item.configured
                ? `${item.label} (${item.mode})`
                : `Missing env: ${item.missingEnvVars.join(', ')}`
            }
            className={`rounded-full border px-2.5 py-0.5 font-mono text-[10px] ${
              item.configured
                ? 'border-[#849B83]/45 bg-[#849B83]/18 text-[#2F4430]'
                : 'border-[#E8E3DC] bg-[#F8F6F2] text-[#77736F]'
            }`}
          >
            {item.provider}: {item.mode === 'unconfigured' ? 'manual only' : item.mode}
          </span>
        ))}
      </div>

      {/* Quick status tabs */}
      <div className="flex flex-wrap gap-1.5">
        {QUICK_FILTERS.map((f) => {
          const active = (params.status ?? '') === (f.status ?? '');
          const href = f.status
            ? `/admin/orders?status=${encodeURIComponent(f.status)}${
                params.q ? `&q=${encodeURIComponent(params.q)}` : ''
              }`
            : params.q
              ? `/admin/orders?q=${encodeURIComponent(params.q)}`
              : '/admin/orders';

          return (
            <Link
              key={f.label}
              href={href}
              className={`rounded-full border px-3 py-1 text-[11px] font-medium transition-colors ${
                active
                  ? 'border-[#171717] bg-[#171717] text-[#F8F6F2]'
                  : 'border-[#E8E3DC] bg-white text-[#77736F] hover:border-[#A83D42] hover:text-[#171717]'
              }`}
            >
              {f.label}
            </Link>
          );
        })}
      </div>

      <form
        method="GET"
        action="/admin/orders"
        className="flex flex-col gap-2.5 rounded-xl border border-[#E8E3DC] bg-white p-3.5 sm:flex-row"
      >
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-[#77736F]" />
          <input
            type="search"
            name="q"
            defaultValue={params.q ?? ''}
            placeholder="Search RPO order number, customer name, or phone..."
            aria-label="Search orders"
            className="w-full rounded-lg border border-[#E8E3DC] bg-[#F8F6F2]/40 py-2 pr-3 pl-9 text-xs text-[#171717] focus:border-[#A83D42] focus:bg-white focus:outline-none"
          />
        </div>
        <select
          name="status"
          defaultValue={params.status ?? ''}
          aria-label="Filter orders by status"
          className="rounded-lg border border-[#E8E3DC] bg-white px-3 py-2 text-xs"
        >
          <option value="">All Fulfillment Statuses</option>
          {STATUS_KEYS.map((s) => (
            <option key={s} value={s}>
              {ORDER_STATUS_LABELS[s]}
            </option>
          ))}
        </select>
        <select
          name="payment"
          defaultValue={params.payment ?? ''}
          aria-label="Filter orders by payment status"
          className="rounded-lg border border-[#E8E3DC] bg-white px-3 py-2 text-xs"
        >
          <option value="">All Payment States</option>
          {Object.entries(PAYMENT_STATUS_LABELS).map(([k, label]) => (
            <option key={k} value={k}>
              {label}
            </option>
          ))}
        </select>
        <div className="flex gap-1.5">
          <button
            type="submit"
            className="flex-1 rounded-lg bg-[#171717] px-4 py-2 text-xs font-medium text-[#F8F6F2] hover:bg-[#A83D42] sm:flex-none"
          >
            Filter
          </button>
          {hasFilters && (
            <Link
              href="/admin/orders"
              className="rounded-lg border border-[#E8E3DC] px-3 py-2 text-xs text-[#77736F] hover:text-[#171717]"
            >
              Reset
            </Link>
          )}
        </div>
      </form>

      <div className="overflow-x-auto rounded-xl border border-[#E8E3DC] bg-white">
        {rows.length === 0 ? (
          <AdminEmptyRow
            title="No orders found"
            description="No customer orders match the selected status or search query."
            resetHref={hasFilters ? '/admin/orders' : undefined}
          />
        ) : (
          <table className="w-full min-w-[820px] text-left text-xs">
            <thead className="border-b border-[#E8E3DC] bg-[#F8F6F2] font-mono text-[10px] uppercase tracking-[0.06em] text-[#77736F]">
              <tr>
                <th className="px-4 py-3">Order</th>
                <th className="px-4 py-3">Customer</th>
                <th className="px-4 py-3">Items</th>
                <th className="px-4 py-3">Payment</th>
                <th className="px-4 py-3 text-right">Total</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E8E3DC]">
              {rows.map((o) => (
                <tr key={o.id} className="hover:bg-[#F8F6F2]/50">
                  <td className="px-4 py-3">
                    <span className="font-mono font-semibold text-[#171717]">{o.orderNumber}</span>
                    <p className="font-mono text-[10px] text-[#77736F]">
                      {new Date(o.createdAt).toLocaleDateString('en-BD')}
                    </p>
                  </td>
                  <td className="px-4 py-3">
                    <p className="font-medium text-[#171717]">{o.customerName}</p>
                    <div className="mt-1 flex flex-wrap items-center gap-1.5">
                      <span className="font-mono text-[10.5px] text-[#77736F]">{o.customerPhone}</span>
                      {toTelHref(o.customerPhone) && (
                        <a
                          href={toTelHref(o.customerPhone)!}
                          aria-label={`Call ${o.customerName}`}
                          className="inline-flex h-5 w-5 items-center justify-center rounded-full border border-[#E8E3DC] bg-white text-[#171717] hover:border-[#A83D42] hover:text-[#A83D42]"
                        >
                          <Phone className="h-2.5 w-2.5" />
                        </a>
                      )}
                      {toWhatsAppHref(
                        o.customerPhone,
                        `Hello ${o.customerName}, regarding your RePart BD order ${o.orderNumber}.`
                      ) && (
                        <a
                          href={toWhatsAppHref(
                            o.customerPhone,
                            `Hello ${o.customerName}, regarding your RePart BD order ${o.orderNumber}.`
                          )!}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label={`WhatsApp ${o.customerName}`}
                          className="inline-flex h-5 w-5 items-center justify-center rounded-full border border-[#849B83]/45 bg-[#849B83]/15 text-[#2F4430] hover:bg-[#849B83]/25"
                        >
                          <MessageCircle className="h-2.5 w-2.5" />
                        </a>
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-3 font-mono text-[#77736F]">{o.itemCount} unit(s)</td>
                  <td className="px-4 py-3">
                    <p className="text-[#171717]">
                      {o.paymentMethod ? PAYMENT_METHOD_LABELS[o.paymentMethod] : '—'}
                    </p>
                    <p
                      className={`font-mono text-[10px] ${
                        o.paymentStatus === 'paid' ? 'text-[#2F4430]' : 'text-[#8E2F34]'
                      }`}
                    >
                      {o.paymentStatus
                        ? PAYMENT_STATUS_LABELS[o.paymentStatus as keyof typeof PAYMENT_STATUS_LABELS] ??
                          o.paymentStatus
                        : '—'}
                    </p>
                  </td>
                  <td className="px-4 py-3 text-right font-mono font-semibold text-[#171717]">
                    {formatBdt(o.totalBdt)}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`inline-flex rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-medium ${getToneBadgeClasses(
                        getOrderBadgeTone(o.status)
                      )}`}
                    >
                      {ORDER_STATUS_LABELS[o.status]}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <Link
                      href={`/admin/orders/${o.id}`}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#E8E3DC] bg-white px-2.5 py-1 font-medium text-[#171717] hover:border-[#A83D42] hover:text-[#A83D42]"
                    >
                      <span>Manage</span>
                      <ArrowUpRight className="h-3 w-3" />
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
