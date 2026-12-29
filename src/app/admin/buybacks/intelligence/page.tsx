import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { AdminPageHeader } from '@/components/admin/AdminPageHeader';
import { BuybackIntelligenceClient } from '@/components/admin/BuybackIntelligenceClient';
import { requireStaffUser } from '@/lib/auth/session';
import {
  getBuybackAndEcosystemAnalytics,
  getRepairJobsForAdmin,
} from '@/lib/buyback/analytics';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Buyback Intelligence & Repairs | Admin',
};

export default async function AdminBuybackIntelligencePage() {
  const auth = await requireStaffUser('/admin/buybacks/intelligence');
  const [analytics, repairs] = await Promise.all([
    getBuybackAndEcosystemAnalytics(),
    getRepairJobsForAdmin(),
  ]);

  return (
    <div className="space-y-5">
      <Link
        href="/admin/buybacks"
        className="inline-flex items-center gap-1.5 text-xs font-medium text-[#77736F] hover:text-[#171717]"
      >
        <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
        <span>Back to Buybacks</span>
      </Link>

      <AdminPageHeader
        eyebrow="Phase 13 · Buyback Intelligence"
        title="Valuation, Analytics & Repairs"
        subtitle="Real-time buyback funnel, recovery yields, partner performance, configurable pricing rules, and repair-job assignments."
      />

      <BuybackIntelligenceClient
        analytics={analytics}
        repairs={repairs}
        isAdmin={auth.isAdmin}
      />
    </div>
  );
}
