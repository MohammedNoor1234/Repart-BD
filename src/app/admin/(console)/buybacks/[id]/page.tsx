import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { requireStaffUser } from '@/lib/auth/session';
import { getAdminBuybackDetail } from '@/lib/buyback/queries';
import { getBuybackPricingRules } from '@/lib/buyback/analytics';
import { AdminBuybackDetailClient } from '@/components/admin/AdminBuybackDetailClient';
import { AdminMoveToTrashButton } from '@/components/admin/AdminMoveToTrashButton';

export const dynamic = 'force-dynamic';

interface Props {
  params: Promise<{ id: string }>;
}

export default async function AdminBuybackDetailPage({ params }: Props) {
  const auth = await requireStaffUser('/admin/buybacks');
  const { id } = await params;
  const [detail, pricingRules] = await Promise.all([
    getAdminBuybackDetail(id),
    getBuybackPricingRules(),
  ]);

  if (!detail) {
    notFound();
  }

  return (
    <div className="space-y-5">
      <Link
        href="/admin/buybacks"
        className="inline-flex items-center gap-1.5 text-xs font-medium text-[#77736F] hover:text-[#171717]"
      >
        <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
        <span>Back to Buyback Requests</span>
      </Link>

      <AdminBuybackDetailClient detail={detail} pricingRules={pricingRules} />

      {auth.isAdmin && (
        <AdminMoveToTrashButton
          entityType="buyback_request"
          entityId={detail.request.id}
          label={`${detail.request.referenceCode} (${detail.request.brandName} ${detail.request.modelName})`}
        />
      )}
    </div>
  );
}
