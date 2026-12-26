import { requireStaffUser } from '@/lib/auth/session';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { ComingNextPanel } from '@/components/admin/ComingNextPanel';

export const dynamic = 'force-dynamic';

export default async function AdminInventoryPage() {
  await requireStaffUser('/admin/inventory');
  const supabase = await createServerSupabaseClient();
  const [products, movements] = await Promise.all([
    supabase.from('products').select('id', { count: 'exact', head: true }),
    supabase.from('inventory_movements').select('id', { count: 'exact', head: true }),
  ]);

  return (
    <ComingNextPanel
      section="Warehouse"
      title="Inventory Ledger"
      description="Stock quantities are protected by non-negative CHECK constraints and adjust_inventory_atomic()."
      metrics={[
        { label: 'Tracked SKUs', value: products.count ?? 0 },
        { label: 'Ledger Movements', value: movements.count ?? 0 },
      ]}
      plannedFeatures={[
        'View live stock balances and low-stock threshold alerts',
        'Record manual stock adjustments through adjust_inventory_atomic()',
        'Promote recovered buyback components directly into SKU stock',
      ]}
    />
  );
}
