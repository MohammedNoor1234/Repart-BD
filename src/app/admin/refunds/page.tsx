import { requireStaffUser } from '@/lib/auth/session';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { ComingNextPanel } from '@/components/admin/ComingNextPanel';

export const dynamic = 'force-dynamic';

export default async function AdminRefundsPage() {
  await requireStaffUser('/admin/refunds');
  const supabase = await createServerSupabaseClient();
  const [refunds, items] = await Promise.all([
    supabase.from('refunds').select('id', { count: 'exact', head: true }),
    supabase.from('refund_items').select('id', { count: 'exact', head: true }),
  ]);

  return (
    <ComingNextPanel
      section="Returns"
      title="Refunds Management"
      description="Refund eligibility caps and line-item quantity validation triggers are active in migration 0004."
      metrics={[
        { label: 'Refund Claims', value: refunds.count ?? 0 },
        { label: 'Returned Line Items', value: items.count ?? 0 },
      ]}
      plannedFeatures={[
        'Review refund requests against paid order balances',
        'Assign return shipping responsibility and record admin decisions',
        'Maintain audited refund status transitions',
      ]}
    />
  );
}
