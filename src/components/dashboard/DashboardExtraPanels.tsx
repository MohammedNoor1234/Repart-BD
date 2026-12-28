import Link from 'next/link';
import { ArrowRight, Handshake, PackageSearch } from 'lucide-react';
import { EmptyState } from '@/components/shared/EmptyState';
import { getToneBadgeClasses } from '@/lib/domain/customer-guidance';
import { formatBdt } from '@/lib/domain/pricing';
import { PARTNER_STATUS_LABELS } from '@/lib/partners/validation';
import {
  getPartRequestBadgeTone,
  PART_REQUEST_STATUS_LABELS,
} from '@/lib/support/validation';
import type { CustomerPartnerApplicationSummary } from '@/lib/partners/queries';
import type { CustomerPartRequestRow } from '@/lib/support/queries';

export function CustomerPartRequestsPanel({
  items,
  error,
}: {
  items: CustomerPartRequestRow[];
  error?: string | null;
}) {
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-serif text-2xl text-[#171717]">Your Part Requests</h2>
          <p className="text-xs text-[#77736F]">
            Track spare-part sourcing requests submitted to our Dhaka recovery lab.
          </p>
        </div>
        <Link
          href="/request-part"
          className="rounded-full bg-[#A83D42] px-4 py-2 text-xs font-medium text-white hover:bg-[#8E2F34]"
        >
          + Request a Part
        </Link>
      </div>

      {error ? (
        <div
          role="alert"
          className="rounded-2xl border border-[#A83D42]/35 bg-[#A83D42]/[0.06] p-4 text-xs text-[#8E2F34]"
        >
          Could not load your part requests: {error}
        </div>
      ) : items.length === 0 ? (
        <EmptyState
          icon={PackageSearch}
          title="No part requests submitted yet"
          description="Need a display, board, or adapter not currently listed? Submit a sourcing request and our team will check incoming inventory."
          actionLabel="Request a Part"
          actionHref="/request-part"
        />
      ) : (
        <div className="divide-y divide-[#E8E3DC] rounded-2xl border border-[#E8E3DC] bg-white">
          {items.map((item) => (
            <div
              key={item.id}
              className="flex flex-col justify-between gap-3 p-4 text-xs sm:flex-row sm:items-center sm:p-5"
            >
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-[10.5px] uppercase tracking-[0.06em] text-[#77736F]">
                    {item.categoryName}
                  </span>
                  <span
                    className={`rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-medium ${getToneBadgeClasses(
                      getPartRequestBadgeTone(item.status)
                    )}`}
                  >
                    {PART_REQUEST_STATUS_LABELS[item.status] ?? item.status}
                  </span>
                </div>
                <p className="text-sm font-medium text-[#171717]">
                  {item.partName}{' '}
                  <span className="font-normal text-[#77736F]">× {item.quantity}</span>
                </p>
                <p className="text-[11px] text-[#77736F]">
                  Compatible: <strong className="font-medium text-[#242323]">{item.brandModel}</strong>
                  {item.maxBudgetBdt !== null && ` · Max budget: ${formatBdt(item.maxBudgetBdt)}`}
                </p>
              </div>
              <span className="shrink-0 font-mono text-[10.5px] text-[#77736F]">
                {new Date(item.createdAt).toLocaleDateString('en-BD', { dateStyle: 'medium' })}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function CustomerPartnerStatusSummary({
  applications,
}: {
  applications: CustomerPartnerApplicationSummary[];
}) {
  return (
    <section className="rounded-2xl border border-[#E8E3DC] bg-white p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E8E3DC] pb-3.5">
        <div className="flex items-center gap-2">
          <Handshake className="h-4 w-4 text-[#A83D42]" aria-hidden="true" />
          <div>
            <h2 className="font-serif text-2xl text-[#171717]">Partner Applications</h2>
            <p className="text-[11px] text-[#77736F]">
              Applicant-safe status only (internal review notes remain private).
            </p>
          </div>
        </div>
        <Link
          href="/partners"
          className="inline-flex items-center gap-1 text-xs font-medium text-[#A83D42] hover:underline"
        >
          <span>{applications.length > 0 ? 'Manage on Partners' : 'Apply as Partner'}</span>
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </div>

      {applications.length === 0 ? (
        <p className="mt-4 text-xs text-[#77736F]">
          Run a repair shop in Bangladesh? Submit a wholesale partnership application on the Partners page.
        </p>
      ) : (
        <div className="mt-3 divide-y divide-[#E8E3DC]/80">
          {applications.slice(0, 3).map((app) => (
            <div
              key={app.id}
              className="flex flex-wrap items-center justify-between gap-2 py-3 text-xs"
            >
              <div>
                <p className="font-medium text-[#171717]">{app.businessName}</p>
                <p className="text-[11px] text-[#77736F]">{app.location}</p>
              </div>
              <span
                className={`rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-medium ${getToneBadgeClasses(
                  app.status === 'approved'
                    ? 'positive'
                    : app.status === 'rejected'
                      ? 'danger'
                      : 'neutral'
                )}`}
              >
                {PARTNER_STATUS_LABELS[app.status] ?? app.status}
              </span>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
