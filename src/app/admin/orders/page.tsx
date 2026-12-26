import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowUpRight, Search } from 'lucide-react';
import { requireStaffUser } from '@/lib/auth/session';
import { getAdminOrders } from '@/lib/orders/queries';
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
  searchParams: Promise<{ q?: string; status?: string }>;
}

const STATUS_KEYS = Object.keys(ORDER_STATUS_LABELS) as OrderStatus[];

export default async function AdminOrdersPage({ searchParams }: Props) {
  await requireStaffUser('/admin/orders');
  const params = await searchParams;
  const rows = await getAdminOrders({ q: params.q, status: params.status });

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3 border-b border-[#E8E3DC] pb-4">
        <div>
          <span className="font-mono text-[10.5px] uppercase tracking-[0.1em] text-[#A83D42]">
            Fulfillment &amp; Payments
          </span>
          <h1 className="mt-1 font-serif text-3xl text-[#171717]">Orders</h1>
        </div>
        <span className="font-mono text-xs text-[#77736F]">{rows.length} order(s)</span>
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
            className="w-full rounded-lg border border-[#E8E3DC] bg-[#F8F6F2]/40 py-2 pr-3 pl-9 text-xs text-[#171717]"
          />
        </div>
        <select
          name="status"
          defaultValue={params.status ?? ''}
          className="rounded-lg border border-[#E8E3DC] bg-white px-3 py-2 text-xs"
        >
          <option value="">All Statuses</option>
          {STATUS_KEYS.map((s) => (
            <option key={s} value={s}>
              {ORDER_STATUS_LABELS[s]}
            </option>
          ))}
        </select>
        <button
          type="submit"
          className="rounded-lg bg-[#171717] px-4 py-2 text-xs font-medium text-[#F8F6F2] hover:bg-[#A83D42]"
        >
          Filter
        </button>
      </form>

      <div className="overflow-x-auto rounded-xl border border-[#E8E3DC] bg-white">
        {rows.length === 0 ? (
          <div className="p-10 text-center text-xs text-[#77736F]">
            No orders match the current filter.
          </div>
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
                    <p className="font-mono text-[10.5px] text-[#77736F]">{o.customerPhone}</p>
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
                      className={`inline-flex rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-medium ${
                        o.status === 'cancelled'
                          ? 'border-[#A83D42]/35 bg-[#A83D42]/12 text-[#8E2F34]'
                          : o.status === 'delivered' || o.status === 'confirmed'
                            ? 'border-[#849B83]/45 bg-[#849B83]/18 text-[#2F4430]'
                            : 'border-[#E8E3DC] bg-[#F8F6F2] text-[#242323]'
                      }`}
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
