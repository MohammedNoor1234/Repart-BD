import type { Metadata } from 'next';
import Link from 'next/link';
import { AdminPageHeader } from '@/components/admin/AdminPageHeader';
import { requireStaffUser } from '@/lib/auth/session';
import { createAdminRealmSupabaseClient } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = {
  title: 'Delivery Management',
  robots: { index: false, follow: false },
};

export default async function AdminDeliveryPage() {
  await requireStaffUser('/admin/delivery');
  const supabase = await createAdminRealmSupabaseClient();

  const { data } = await supabase
    .from('shipments')
    .select(
      'id, order_id, courier_name, tracking_number, status, updated_at, orders(order_number, customer_name, customer_phone, division, district)'
    )
    .order('updated_at', { ascending: false })
    .limit(120);

  const rows = data ?? [];

  return (
    <div className="space-y-6">
      <AdminPageHeader
        eyebrow="Sales Management"
        title="Delivery Management"
        subtitle="Track courier dispatch, shipment milestones, and order handoffs across Bangladesh."
      />

      <div className="overflow-hidden rounded-2xl border border-[#E8E3DC] bg-white">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[740px] text-left text-xs">
            <thead className="border-b border-[#E8E3DC] bg-[#F8F6F2] font-mono text-[10px] uppercase text-[#77736F]">
              <tr>
                <th className="px-4 py-3">Order</th>
                <th className="px-4 py-3">Destination</th>
                <th className="px-4 py-3">Courier</th>
                <th className="px-4 py-3">Tracking #</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E8E3DC]">
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-[#77736F]">
                    No shipment records yet.
                  </td>
                </tr>
              ) : (
                rows.map((s) => {
                  const ord = (Array.isArray(s.orders) ? s.orders[0] : s.orders) as {
                    order_number?: string;
                    customer_name?: string;
                    division?: string;
                    district?: string;
                  } | null;
                  return (
                    <tr key={s.id}>
                      <td className="px-4 py-3 font-mono font-semibold text-[#A83D42]">
                        {ord?.order_number ?? s.order_id.slice(0, 8)}
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-medium text-[#171717]">{ord?.customer_name ?? '—'}</p>
                        <p className="text-[11px] text-[#77736F]">
                          {[ord?.district, ord?.division].filter(Boolean).join(', ') || '—'}
                        </p>
                      </td>
                      <td className="px-4 py-3">{s.courier_name || 'Unassigned'}</td>
                      <td className="px-4 py-3 font-mono text-[#77736F]">
                        {s.tracking_number || '—'}
                      </td>
                      <td className="px-4 py-3">
                        <span className="rounded-full bg-[#F8F6F2] px-2.5 py-0.5 font-mono text-[10px] uppercase text-[#242323]">
                          {String(s.status ?? 'pending').replace(/_/g, ' ')}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <Link
                          href={`/admin/orders/${s.order_id}`}
                          className="rounded-lg border border-[#E8E3DC] px-3 py-1.5 text-[11px] font-medium text-[#171717] hover:border-[#A83D42] hover:text-[#A83D42]"
                        >
                          Update Shipment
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
