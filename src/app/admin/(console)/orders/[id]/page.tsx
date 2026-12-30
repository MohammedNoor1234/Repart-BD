import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { requireStaffUser } from '@/lib/auth/session';
import { getAdminOrderById } from '@/lib/orders/queries';
import { AdminOrderDetailClient } from '@/components/admin/AdminOrderDetailClient';
import { getCourierStatuses } from '@/lib/couriers/service';
import { getPaymentGatewayStatuses } from '@/lib/payments/service';

export const dynamic = 'force-dynamic';

interface Props {
  params: Promise<{ id: string }>;
}

export default async function AdminOrderDetailPage({ params }: Props) {
  await requireStaffUser('/admin/orders');
  const { id } = await params;
  const order = await getAdminOrderById(id);

  if (!order) {
    notFound();
  }

  return (
    <div className="space-y-5">
      <Link
        href="/admin/orders"
        className="inline-flex items-center gap-1.5 text-xs font-medium text-[#77736F] hover:text-[#171717]"
      >
        <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
        <span>Back to Orders</span>
      </Link>

      <AdminOrderDetailClient
        order={order}
        courierStatuses={getCourierStatuses()}
        gatewayStatuses={getPaymentGatewayStatuses()}
      />
    </div>
  );
}
