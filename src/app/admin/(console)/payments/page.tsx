import type { Metadata } from 'next';
import Link from 'next/link';
import { AdminPageHeader } from '@/components/admin/AdminPageHeader';
import { requireStaffUser } from '@/lib/auth/session';
import { formatBdt } from '@/lib/domain/pricing';
import { PAYMENT_METHOD_LABELS, PAYMENT_STATUS_LABELS } from '@/lib/orders/validation';
import { createAdminRealmSupabaseClient } from '@/lib/supabase/server';
import type { PaymentMethod } from '@/types/domain';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = {
  title: 'Payments Management',
  robots: { index: false, follow: false },
};

export default async function AdminPaymentsPage() {
  await requireStaffUser('/admin/payments');
  const supabase = await createAdminRealmSupabaseClient();

  const { data } = await supabase
    .from('payments')
    .select(
      'id, order_id, method, amount_bdt, status, manual_reference, verified_at, created_at, orders(order_number, customer_name, customer_phone)'
    )
    .order('created_at', { ascending: false })
    .limit(120);

  const rows = data ?? [];

  return (
    <div className="space-y-6">
      <AdminPageHeader
        eyebrow="Sales Management"
        title="Payments & Verification"
        subtitle="Review Cash on Delivery and manual bKash / Nagad / bank transfer references linked to real orders."
      />

      <div className="overflow-hidden rounded-2xl border border-[#E8E3DC] bg-white">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[740px] text-left text-xs">
            <thead className="border-b border-[#E8E3DC] bg-[#F8F6F2] font-mono text-[10px] uppercase text-[#77736F]">
              <tr>
                <th className="px-4 py-3">Order</th>
                <th className="px-4 py-3">Customer</th>
                <th className="px-4 py-3">Method</th>
                <th className="px-4 py-3">Reference</th>
                <th className="px-4 py-3 text-right">Amount</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E8E3DC]">
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-[#77736F]">
                    No payment records found yet.
                  </td>
                </tr>
              ) : (
                rows.map((p) => {
                  const ord = (Array.isArray(p.orders) ? p.orders[0] : p.orders) as {
                    order_number?: string;
                    customer_name?: string;
                    customer_phone?: string;
                  } | null;
                  return (
                    <tr key={p.id}>
                      <td className="px-4 py-3 font-mono font-semibold text-[#A83D42]">
                        {ord?.order_number ?? p.order_id.slice(0, 8)}
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-medium text-[#171717]">{ord?.customer_name ?? '—'}</p>
                        <p className="font-mono text-[10px] text-[#77736F]">{ord?.customer_phone ?? ''}</p>
                      </td>
                      <td className="px-4 py-3">
                        {PAYMENT_METHOD_LABELS[p.method as PaymentMethod] ?? p.method}
                      </td>
                      <td className="px-4 py-3 font-mono text-[#77736F]">
                        {p.manual_reference || '—'}
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-semibold text-[#171717]">
                        {formatBdt(Number(p.amount_bdt))}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`rounded-full px-2.5 py-0.5 font-mono text-[10px] font-medium ${
                            p.status === 'paid'
                              ? 'bg-[#849B83]/18 text-[#2F4430]'
                              : p.status === 'failed' || p.status === 'cancelled'
                                ? 'bg-red-50 text-red-900'
                                : 'bg-amber-50 text-amber-900'
                          }`}
                        >
                          {PAYMENT_STATUS_LABELS[p.status as keyof typeof PAYMENT_STATUS_LABELS] ??
                            p.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <Link
                          href={`/admin/orders/${p.order_id}`}
                          className="rounded-lg border border-[#E8E3DC] px-3 py-1.5 text-[11px] font-medium text-[#171717] hover:border-[#A83D42] hover:text-[#A83D42]"
                        >
                          Verify / Manage
                        </Link>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
