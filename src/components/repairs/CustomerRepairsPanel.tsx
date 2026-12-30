import Link from 'next/link';
import { Wrench } from 'lucide-react';
import { EmptyState } from '@/components/shared/EmptyState';
import { getToneBadgeClasses } from '@/lib/domain/customer-guidance';
import { formatBdt } from '@/lib/domain/pricing';
import {
  getRepairStatusTone,
  REPAIR_SERVICE_METHOD_LABELS,
  REPAIR_STATUS_LABELS,
  type RepairStatus,
} from '@/lib/repairs/validation';
import type { CustomerRepairBooking } from '@/lib/repairs/queries';

export function CustomerRepairsPanel({
  items,
  error,
}: {
  items: CustomerRepairBooking[];
  error?: string | null;
}) {
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-serif text-2xl text-[#171717]">Your Repair Bookings</h2>
          <p className="text-xs text-[#77736F]">
            Live in-app status tracking for devices submitted to RePart BD Hardware Lab.
          </p>
        </div>
        <Link
          href="/repairs"
          className="rounded-full bg-[#A83D42] px-4 py-2 text-xs font-medium text-white hover:bg-[#8E2F34]"
        >
          + Book a Repair
        </Link>
      </div>

      {error ? (
        <div
          role="alert"
          className="rounded-2xl border border-[#A83D42]/35 bg-[#A83D42]/[0.06] p-4 text-xs text-[#8E2F34]"
        >
          Could not load your repair bookings: {error}
        </div>
      ) : items.length === 0 ? (
        <EmptyState
          icon={Wrench}
          title="No repair bookings yet"
          description="Need a phone, laptop, or monitor repaired? Submit a booking request to receive an RPR tracking reference."
          actionLabel="Book a Repair"
          actionHref="/repairs"
        />
      ) : (
        <div className="divide-y divide-[#E8E3DC] rounded-2xl border border-[#E8E3DC] bg-white">
          {items.map((item) => {
            const statusLabel =
              REPAIR_STATUS_LABELS[item.status as RepairStatus] ??
              item.status.replace(/_/g, ' ');
            const tone = getRepairStatusTone(item.status);
            return (
              <div
                key={item.id}
                className="flex flex-col justify-between gap-3 p-4 text-xs sm:flex-row sm:items-center sm:p-5"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-[10.5px] font-semibold text-[#A83D42]">
                      {item.referenceCode}
                    </span>
                    <span
                      className={`rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-medium ${getToneBadgeClasses(tone)}`}
                    >
                      {statusLabel}
                    </span>
                  </div>
                  <p className="text-sm font-medium text-[#171717]">{item.deviceSummary}</p>
                  <p className="line-clamp-1 text-[11px] text-[#77736F]">
                    {item.issueDescription}
                  </p>
                  <p className="text-[11px] text-[#77736F]">
                    {item.serviceMethod
                      ? REPAIR_SERVICE_METHOD_LABELS[item.serviceMethod]
                      : 'Service booking'}
                    {item.estimatedCostBdt !== null &&
                      ` · Est: ${formatBdt(item.estimatedCostBdt)}`}
                    {item.finalCostBdt !== null &&
                      ` · Final: ${formatBdt(item.finalCostBdt)}`}
                    {' · '}
                    {new Date(item.createdAt).toLocaleDateString('en-BD', {
                      dateStyle: 'medium',
                    })}
                  </p>
                </div>
                <Link
                  href={`/repairs/${item.id}`}
                  className="inline-flex shrink-0 items-center justify-center rounded-full border border-[#E8E3DC] bg-[#F8F6F2] px-4 py-2 font-medium text-[#171717] hover:border-[#A83D42] hover:text-[#A83D42]"
                >
                  Track Booking
                </Link>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
