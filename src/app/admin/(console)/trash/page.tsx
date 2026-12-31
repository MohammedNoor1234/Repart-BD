import type { Metadata } from 'next';
import { AlertCircle } from 'lucide-react';
import { AdminPageHeader } from '@/components/admin/AdminPageHeader';
import { AdminTrashClient } from '@/components/admin/AdminTrashClient';
import { requireAdminUser } from '@/lib/auth/session';
import { getAdminTrashBinItems } from '@/lib/trash/queries';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Trash Bin | Admin',
};

export default async function AdminTrashPage() {
  await requireAdminUser('/admin/trash');
  const { migrationPending, rows, error } = await getAdminTrashBinItems();

  return (
    <div className="space-y-6">
      <AdminPageHeader
        eyebrow="Retention & Recovery · 5-Day Window"
        title="Trash Bin"
        subtitle="Review, restore, or permanently purge soft-deleted products, buyback requests, and part requests."
        count={rows.length}
        countLabel="item"
      />

      {migrationPending && (
        <div className="flex items-start gap-2.5 rounded-2xl border border-[#C65B60]/40 bg-[#A83D42]/[0.06] p-4 text-xs leading-relaxed text-[#8E2F34]">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>
            <strong>Migration Pending:</strong> Soft-delete columns are not active yet. Apply draft
            migration <code>supabase/migrations/0015_trash_bin.sql</code> to Staging first, verify,
            and then apply to Production to activate the Trash Bin and 5-day cron cleanup.
          </span>
        </div>
      )}

      {error && (
        <div className="rounded-2xl border border-red-300 bg-red-50 p-4 text-xs text-red-900">
          {error}
        </div>
      )}

      {!migrationPending && <AdminTrashClient rows={rows} />}
    </div>
  );
}
