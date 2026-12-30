import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { AdminRepairDetailClient } from '@/components/admin/AdminRepairDetailClient';
import { requireStaffUser } from '@/lib/auth/session';
import { getAdminRepairBookingById } from '@/lib/repairs/queries';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Repair Booking Detail | Admin',
};

interface Props {
  params: Promise<{ id: string }>;
}

export default async function AdminRepairDetailPage({ params }: Props) {
  const { id } = await params;
  await requireStaffUser(`/admin/repairs/${id}`);

  const result = await getAdminRepairBookingById(id);
  if (!result.booking) {
    if (result.error && /unauthorized/i.test(result.error)) {
      return (
        <div className="space-y-4">
          <Link
            href="/admin/repairs"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#77736F] hover:text-[#171717]"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Back to Repair Bookings</span>
          </Link>
          <div
            role="alert"
            className="rounded-xl border border-[#A83D42]/35 bg-[#A83D42]/[0.06] p-6 text-xs text-[#8E2F34]"
          >
            {result.error}
          </div>
        </div>
      );
    }
    notFound();
  }

  return (
    <div className="space-y-5">
      <Link
        href="/admin/repairs"
        className="inline-flex items-center gap-1.5 text-xs font-medium text-[#77736F] hover:text-[#171717]"
      >
        <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
        <span>Back to Repair Bookings</span>
      </Link>

      <AdminRepairDetailClient
        booking={result.booking}
        isAdmin={result.isAdmin}
        enhancedSchemaReady={result.enhancedSchemaReady}
        technicians={result.technicians}
        approvedPartners={result.approvedPartners}
      />
    </div>
  );
}
