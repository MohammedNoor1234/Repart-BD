import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { requireAuthenticatedUser } from '@/lib/auth/session';
import { getCustomerOrderById } from '@/lib/orders/queries';
import { CustomerDisputeForm } from '@/components/disputes/CustomerDisputeForm';
import { CustomerOrderDetailClient } from '@/components/orders/CustomerOrderDetailClient';
import { getPaymentGatewayStatuses } from '@/lib/payments/service';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Order Details',
};

interface Props {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ placed?: string; payment?: string }>;
}

export default async function CustomerOrderDetailPage({ params, searchParams }: Props) {
  const { id } = await params;
  const qs = await searchParams;
  const nextPath = qs.placed === '1' ? `/orders/${id}?placed=1` : `/orders/${id}`;
  const auth = await requireAuthenticatedUser(nextPath);

  if (!auth.userId) {
    notFound();
  }

  const order = await getCustomerOrderById(id, auth.userId);
  if (!order) {
    notFound();
  }

  return (
    <div className="min-h-[80vh] bg-[#F8F6F2] py-10">
      <div className="mx-auto max-w-[1384px] space-y-5 px-5 sm:px-7 lg:px-10">
        <Link
          href="/dashboard"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#77736F] hover:text-[#171717]"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Back to Dashboard</span>
        </Link>

        <CustomerOrderDetailClient
          order={order}
          justPlaced={qs.placed === '1'}
          gatewayStatuses={getPaymentGatewayStatuses()}
          paymentCallback={qs.payment}
        />

        <CustomerDisputeForm
          entityType="order"
          entityId={order.id}
          referenceLabel={order.orderNumber}
        />
      </div>
    </div>
  );
}
