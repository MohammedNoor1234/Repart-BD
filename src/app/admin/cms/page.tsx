import type { Metadata } from 'next';
import Link from 'next/link';
import { AlertCircle, ShieldAlert } from 'lucide-react';
import { AdminCmsClient } from '@/components/admin/AdminCmsClient';
import { AdminPageHeader } from '@/components/admin/AdminPageHeader';
import { MetricCard } from '@/components/shared/MetricCard';
import { requireStaffUser } from '@/lib/auth/session';
import { getAdminCmsData } from '@/lib/cms/queries';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export const metadata: Metadata = {
  title: 'CMS & Audit Logs | Admin',
};

interface Props {
  searchParams: Promise<{
    tab?: string;
    q?: string;
    entityType?: string;
    action?: string;
    page?: string;
  }>;
}

export default async function AdminCmsPage({ searchParams }: Props) {
  const auth = await requireStaffUser('/admin/cms');
  const params = await searchParams;

  // Strictly restrict CMS editing and audit_logs to administrators (not technicians).
  if (auth.configured && !auth.isAdmin) {
    return (
      <div className="space-y-5">
        <AdminPageHeader
          eyebrow="Administrator Only"
          title="CMS & Audit Logs"
          subtitle="Restricted to administrator accounts."
        />
        <div
          role="alert"
          className="rounded-2xl border border-[#A83D42]/35 bg-white p-6 text-xs text-[#242323]"
        >
          <div className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.08em] text-[#8E2F34]">
            <ShieldAlert className="h-4 w-4" aria-hidden="true" />
            <span>Administrator Privileges Required</span>
          </div>
          <p className="mt-2 leading-relaxed text-[#77736F]">
            Your account has staff/technician access, which allows operational queues (Buybacks,
            Inspections, Inventory, Orders, Messages, and Part Requests). Editing FAQs, Content
            Pages, Site Settings, and reading <code className="font-mono">audit_logs</code> are
            strictly restricted to <code className="font-mono">admin</code> roles.
          </p>
          <Link
            href="/admin"
            className="mt-4 inline-flex rounded-full bg-[#171717] px-4 py-2 font-medium text-[#F8F6F2] hover:bg-[#A83D42]"
          >
            Back to Overview
          </Link>
        </div>
      </div>
    );
  }

  const data = await getAdminCmsData(params);

  return (
    <div className="space-y-5">
      <AdminPageHeader
        eyebrow="Website & Audit"
        title="CMS & Audit Logs"
        subtitle="Admin-only management for FAQs, content pages, brand/shipping settings, and read-only redacted audit logs."
      />

      {data.errors.length > 0 && (
        <div
          role="alert"
          className="space-y-1 rounded-2xl border border-[#A83D42]/35 bg-[#A83D42]/[0.06] px-4 py-3 text-xs text-[#8E2F34]"
        >
          <div className="flex items-center gap-2 font-medium">
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Some CMS sections could not be loaded:</span>
          </div>
          <ul className="list-disc pl-6 text-[11px]">
            {data.errors.map((err) => (
              <li key={err}>{err}</li>
            ))}
          </ul>
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
        <MetricCard label="FAQs" value={data.configured ? data.faqs.length : null} size="compact" />
        <MetricCard
          label="Content Pages"
          value={data.configured ? data.pages.length : null}
          size="compact"
        />
        <MetricCard
          label="Settings Groups"
          value={data.configured ? 2 : null}
          hint="Brand & Shipping"
          size="compact"
        />
        <MetricCard
          label="Audit Entries"
          value={data.auditTotal}
          hasError={data.errors.some((e) => e.startsWith('Audit Logs'))}
          size="compact"
        />
      </div>

      {data.configured && <AdminCmsClient data={data} initialTab={params.tab} />}
    </div>
  );
}
