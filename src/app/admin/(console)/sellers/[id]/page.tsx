import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { AdminSellerDetailClient } from '@/components/admin/AdminSellerDetailClient';
import { requireAdminUser } from '@/lib/auth/session';
import { getAdminSellerDetail } from '@/lib/sellers/queries';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Manage Seller | Admin',
};

export default async function AdminSellerDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  await requireAdminUser(`/admin/sellers/${id}`);
  const detail = await getAdminSellerDetail(id);

  if (detail.migrationPending) {
    return (
      <div className="rounded-xl border border-amber-200 bg-amber-50 p-5 text-xs text-amber-900">
        Apply draft migration <code>0013_seller_marketplace_and_delivery.sql</code> first.
      </div>
    );
  }
  if (!detail.seller) {
    notFound();
  }

  return (
    <div className="space-y-5">
      <Link
        href="/admin/sellers"
        className="inline-flex items-center gap-1.5 text-xs font-medium text-[#77736F] hover:text-[#171717]"
      >
        <ArrowLeft className="h-3.5 w-3.5" /> Back to Sellers
      </Link>
      <AdminSellerDetailClient
        seller={detail.seller}
        products={detail.products}
        payouts={detail.payouts}
        payoutSummary={detail.payoutSummary}
      />
    </div>
  );
}
