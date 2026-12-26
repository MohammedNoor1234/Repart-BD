import { requireStaffUser } from '@/lib/auth/session';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { ComingNextPanel } from '@/components/admin/ComingNextPanel';

export const dynamic = 'force-dynamic';

export default async function AdminOrdersPage() {
  await requireStaffUser('/admin/orders');
  const supabase = await createServerSupabaseClient();
  const [orders, payments, shipments] = await Promise.all([
    supabase.from('orders').select('id', { count: 'exact', head: true }),
    supabase.from('payments').select('id', { count: 'exact', head: true }),
    supabase.from('shipments').select('id', { count: 'exact', head: true }),
  ]);

  return (
    <ComingNextPanel
      section="Fulfillment"
      title="Orders & Payments"
      description="Atomic checkout and manual bKash/Nagad/COD verification tables are ready in PostgreSQL."
      metrics={[
        { label: 'Orders', value: orders.count ?? 0 },
        { label: 'Payments', value: payments.count ?? 0 },
        { label: 'Shipments', value: shipments.count ?? 0 },
      ]}
      plannedFeatures={[
        'Review customer orders, snapshots, and fulfillment states',
        'Verify manual bKash, Nagad, bank transfer, and COD payments',
        'Record manual courier tracking numbers and delivery confirmation',
      ]}
    />
  );
}
