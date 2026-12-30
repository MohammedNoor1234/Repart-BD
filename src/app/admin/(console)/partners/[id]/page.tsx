import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { requireStaffUser } from '@/lib/auth/session';
import { getAdminPartnerApplicationById } from '@/lib/partners/queries';
import { AdminPartnerDetailClient } from '@/components/admin/AdminPartnerDetailClient';

export const dynamic = 'force-dynamic';

interface Props {
  params: Promise<{ id: string }>;
}

export default async function AdminPartnerDetailPage({ params }: Props) {
  await requireStaffUser('/admin/partners');
  const { id } = await params;
  const result = await getAdminPartnerApplicationById(id);

  if (!result) {
    notFound();
  }

  return (
    <div className="space-y-5">
      <Link
        href="/admin/partners"
        className="inline-flex items-center gap-1.5 text-xs font-medium text-[#77736F] hover:text-[#171717]"
      >
        <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
        <span>Back to Partner Applications</span>
      </Link>

      <AdminPartnerDetailClient
        application={result.application}
        auditHistory={result.auditHistory}
      />
    </div>
  );
}
