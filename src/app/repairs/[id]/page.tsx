import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, Calendar, Clock, Wrench } from 'lucide-react';
import { CustomerDisputeForm } from '@/components/disputes/CustomerDisputeForm';
import { CustomerRepairCancelButton } from '@/components/repairs/CustomerRepairCancelButton';
import { requireAuthenticatedUser } from '@/lib/auth/session';
import { getToneBadgeClasses } from '@/lib/domain/customer-guidance';
import { formatBdt } from '@/lib/domain/pricing';
import { getCustomerRepairBookingById } from '@/lib/repairs/queries';
import {
  CUSTOMER_CANCELLABLE_REPAIR_STATUSES,
  getRepairStatusTone,
  REPAIR_SERVICE_METHOD_LABELS,
  REPAIR_STATUS_LABELS,
  type RepairStatus,
} from '@/lib/repairs/validation';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Repair Booking Status',
};

interface Props {
  params: Promise<{ id: string }>;
}

export default async function CustomerRepairDetailPage({ params }: Props) {
  const { id } = await params;
  const auth = await requireAuthenticatedUser(`/repairs/${id}`);
  const { booking } = await getCustomerRepairBookingById(auth.userId!, id);

  if (!booking) {
    notFound();
  }

  const label =
    REPAIR_STATUS_LABELS[booking.status as RepairStatus] ??
    booking.status.replace(/_/g, ' ');
  const canCancel = CUSTOMER_CANCELLABLE_REPAIR_STATUSES.has(booking.status);

  return (
    <div className="min-h-[80vh] bg-[#F8F6F2] py-10">
      <div className="mx-auto max-w-[1384px] space-y-6 px-5 sm:px-7 lg:px-10">
        <Link
          href="/dashboard?tab=repairs"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#77736F] hover:text-[#171717]"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Back to Repair Bookings</span>
        </Link>

        <div className="rounded-3xl border border-[#E8E3DC] bg-white p-6 sm:p-8">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E8E3DC] pb-5">
            <div>
              <span className="font-mono text-[11px] font-semibold text-[#A83D42]">
                {booking.referenceCode}
              </span>
              <h1 className="mt-1 font-serif text-3xl text-[#171717]">{booking.deviceSummary}</h1>
              <p className="mt-1 text-xs text-[#77736F]">
                Submitted {new Date(booking.createdAt).toLocaleString('en-BD')}
              </p>
            </div>
            <span
              className={`rounded-full border px-3 py-1 font-mono text-xs font-medium ${getToneBadgeClasses(
                getRepairStatusTone(booking.status)
              )}`}
            >
              {label}
            </span>
          </div>

          <div className="mt-5 grid grid-cols-1 gap-4 text-xs sm:grid-cols-3">
            <div className="rounded-2xl bg-[#F8F6F2] p-4">
              <span className="font-mono text-[10px] uppercase tracking-[0.06em] text-[#77736F]">
                Service Method
              </span>
              <p className="mt-1 font-medium text-[#171717]">
                {booking.serviceMethod
                  ? REPAIR_SERVICE_METHOD_LABELS[booking.serviceMethod]
                  : 'Confirmed by team'}
              </p>
              {booking.preferredDate && (
                <p className="mt-1 flex items-center gap-1 font-mono text-[10.5px] text-[#77736F]">
                  <Calendar className="h-3 w-3" aria-hidden="true" />
                  <span>{booking.preferredDate}</span>
                </p>
              )}
            </div>
            <div className="rounded-2xl bg-[#F8F6F2] p-4">
              <span className="font-mono text-[10px] uppercase tracking-[0.06em] text-[#77736F]">
                Estimated Cost
              </span>
              <p className="mt-1 font-mono text-base font-semibold text-[#171717]">
                {booking.estimatedCostBdt !== null ? formatBdt(booking.estimatedCostBdt) : 'Pending review'}
              </p>
            </div>
            <div className="rounded-2xl bg-[#F8F6F2] p-4">
              <span className="font-mono text-[10px] uppercase tracking-[0.06em] text-[#77736F]">
                Final Cost
              </span>
              <p className="mt-1 font-mono text-base font-semibold text-[#2F4430]">
                {booking.finalCostBdt !== null ? formatBdt(booking.finalCostBdt) : '—'}
              </p>
            </div>
          </div>

          <div className="mt-6 space-y-4 text-xs">
            <div>
              <h2 className="font-mono text-[10.5px] uppercase tracking-[0.08em] text-[#77736F]">
                Reported Issue
              </h2>
              <p className="mt-1.5 whitespace-pre-line rounded-2xl border border-[#E8E3DC] bg-[#F8F6F2]/50 p-4 leading-relaxed text-[#242323]">
                {booking.issueDescription}
              </p>
            </div>

            {booking.customerNotes && (
              <div>
                <h2 className="font-mono text-[10.5px] uppercase tracking-[0.08em] text-[#77736F]">
                  Updates &amp; Notes
                </h2>
                <p className="mt-1.5 whitespace-pre-line rounded-2xl border border-[#849B83]/35 bg-[#849B83]/10 p-4 leading-relaxed text-[#242323]">
                  {booking.customerNotes}
                </p>
              </div>
            )}

            {(booking.workPerformed || booking.partsUsed) && (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {booking.workPerformed && (
                  <div className="rounded-2xl border border-[#E8E3DC] p-4">
                    <h2 className="flex items-center gap-1.5 font-mono text-[10.5px] uppercase text-[#77736F]">
                      <Wrench className="h-3.5 w-3.5 text-[#849B83]" aria-hidden="true" />
                      <span>Work Performed</span>
                    </h2>
                    <p className="mt-1.5 whitespace-pre-line text-[#242323]">
                      {booking.workPerformed}
                    </p>
                  </div>
                )}
                {booking.partsUsed && (
                  <div className="rounded-2xl border border-[#E8E3DC] p-4">
                    <h2 className="font-mono text-[10.5px] uppercase text-[#77736F]">
                      Parts Used
                    </h2>
                    <p className="mt-1.5 whitespace-pre-line text-[#242323]">
                      {booking.partsUsed}
                    </p>
                  </div>
                )}
              </div>
            )}

            {booking.photos.length > 0 && (
              <div>
                <h2 className="font-mono text-[10.5px] uppercase tracking-[0.08em] text-[#77736F]">
                  Uploaded Photos
                </h2>
                <div className="mt-2 grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {booking.photos.map((p) =>
                    p.signedUrl ? (
                      <a
                        key={p.id}
                        href={p.signedUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="overflow-hidden rounded-xl border border-[#E8E3DC]"
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={p.signedUrl}
                          alt="Submitted device photo"
                          className="h-28 w-full object-cover"
                        />
                      </a>
                    ) : null
                  )}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Status History */}
        <section className="rounded-3xl border border-[#E8E3DC] bg-white p-6">
          <h2 className="flex items-center gap-2 font-serif text-2xl text-[#171717]">
            <Clock className="h-4 w-4 text-[#A83D42]" aria-hidden="true" />
            <span>Status History</span>
          </h2>
          {booking.history.length === 0 ? (
            <p className="mt-2 text-xs text-[#77736F]">
              Current status: <strong>{label}</strong> (last updated{' '}
              {new Date(booking.updatedAt).toLocaleString('en-BD')}). In-app status updates appear here as our team processes your device.
            </p>
          ) : (
            <ol className="mt-4 space-y-3 border-l border-[#E8E3DC] pl-4 text-xs">
              {booking.history.map((h) => (
                <li key={h.id} className="relative">
                  <span
                    aria-hidden="true"
                    className="absolute top-1.5 -left-[21px] h-2.5 w-2.5 rounded-full border-2 border-white bg-[#A83D42]"
                  />
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold text-[#171717]">
                      {REPAIR_STATUS_LABELS[h.toStatus as RepairStatus] ?? h.toStatus}
                    </span>
                    <span className="font-mono text-[10.5px] text-[#77736F]">
                      {new Date(h.createdAt).toLocaleString('en-BD')}
                    </span>
                  </div>
                  {h.note && <p className="mt-0.5 text-[#77736F]">{h.note}</p>}
                </li>
              ))}
            </ol>
          )}
        </section>

        {canCancel && <CustomerRepairCancelButton repairId={booking.id} />}

        <CustomerDisputeForm
          entityType="repair_job"
          entityId={booking.id}
          referenceLabel={booking.referenceCode}
        />
      </div>
    </div>
  );
}
