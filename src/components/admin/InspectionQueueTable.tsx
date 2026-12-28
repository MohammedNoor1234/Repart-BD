import Link from 'next/link';
import {
  AlertTriangle,
  ArrowUpRight,
  BatteryCharging,
  ClipboardCheck,
  Clock,
  ShieldCheck,
  ShieldOff,
} from 'lucide-react';
import { AdminEmptyRow } from '@/components/admin/AdminEmptyRow';
import { formatWaitDuration, type InspectionQueueRow } from '@/lib/buyback/inspections';
import { getBuybackBadgeTone, getToneBadgeClasses } from '@/lib/domain/customer-guidance';
import { formatBdt } from '@/lib/domain/pricing';
import { BUYBACK_STATUS_LABELS } from '@/lib/domain/status';

interface InspectionQueueTableProps {
  title: string;
  subtitle: string;
  badgeLabel: string;
  badgeTone: 'red' | 'sage' | 'neutral';
  rows: InspectionQueueRow[];
  emptyTitle: string;
  emptyDescription: string;
  resetHref?: string;
  nowMs?: number;
}

const BADGE_CLASSES = {
  red: 'border-[#A83D42]/30 bg-[#A83D42]/10 text-[#8E2F34]',
  sage: 'border-[#849B83]/45 bg-[#849B83]/18 text-[#2F4430]',
  neutral: 'border-[#E8E3DC] bg-[#F8F6F2] text-[#77736F]',
};

export function InspectionQueueTable({
  title,
  subtitle,
  badgeLabel,
  badgeTone,
  rows,
  emptyTitle,
  emptyDescription,
  resetHref,
  nowMs,
}: InspectionQueueTableProps) {
  return (
    <section className="overflow-hidden rounded-xl border border-[#E8E3DC] bg-white">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E8E3DC] bg-[#F8F6F2]/75 px-4 py-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-sm font-semibold text-[#171717]">{title}</h2>
            <span
              className={`rounded-full border px-2 py-0.5 font-mono text-[10px] font-medium ${BADGE_CLASSES[badgeTone]}`}
            >
              {badgeLabel}
            </span>
          </div>
          <p className="mt-0.5 text-[11px] text-[#77736F]">{subtitle}</p>
        </div>
        <span className="font-mono text-[10.5px] text-[#77736F]">
          {rows.length} {rows.length === 1 ? 'device' : 'devices'}
        </span>
      </div>

      {rows.length === 0 ? (
        <AdminEmptyRow
          title={emptyTitle}
          description={emptyDescription}
          resetHref={resetHref}
        />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] text-left text-xs">
            <thead className="border-b border-[#E8E3DC] bg-[#F8F6F2] font-mono text-[10px] uppercase tracking-[0.06em] text-[#77736F]">
              <tr>
                <th className="px-4 py-2.5">Reference &amp; Receipt</th>
                <th className="px-4 py-2.5">Device &amp; Condition</th>
                <th className="px-4 py-2.5">Customer</th>
                <th className="px-4 py-2.5">Bench Checks</th>
                <th className="px-4 py-2.5">Status</th>
                <th className="px-4 py-2.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E8E3DC]">
              {rows.map((row) => {
                const waitLabel = formatWaitDuration(row.receivedAt ?? row.createdAt, nowMs);
                const methodLabel = row.receiptMethod ?? row.pickupPreference;

                return (
                  <tr key={row.id} className="align-top hover:bg-[#F8F6F2]/45">
                    <td className="px-4 py-3">
                      <p className="font-mono font-semibold text-[#171717]">{row.referenceCode}</p>
                      <p className="mt-1 inline-flex items-center gap-1 font-mono text-[10px] text-[#77736F]">
                        <Clock className="h-3 w-3 shrink-0" aria-hidden="true" />
                        <span>{waitLabel}</span>
                      </p>
                      <p className="mt-0.5 text-[10.5px] uppercase text-[#77736F]">
                        {methodLabel}
                        {row.packageCondition ? ` · ${row.packageCondition}` : ''}
                      </p>
                      {row.trackingReference && (
                        <p className="font-mono text-[10px] text-[#77736F]">
                          TRK: {row.trackingReference}
                        </p>
                      )}
                    </td>

                    <td className="px-4 py-3">
                      <p className="font-medium text-[#171717]">
                        {row.brandName} {row.modelName}
                      </p>
                      <p className="text-[10.5px] text-[#77736F]">
                        {row.categoryName} · Powers on:{' '}
                        <strong className="text-[#242323]">{row.powersOn ? 'Yes' : 'No'}</strong>
                      </p>
                      <p className="mt-0.5 max-w-[230px] truncate text-[11px] text-[#77736F]">
                        {row.conditionSummary}
                      </p>
                      {row.expectedPriceBdt !== null && (
                        <p className="mt-0.5 font-mono text-[10px] text-[#77736F]">
                          Expected: {formatBdt(row.expectedPriceBdt)}
                        </p>
                      )}
                    </td>

                    <td className="px-4 py-3">
                      <p className="text-[#171717]">{row.contactName}</p>
                      <p className="font-mono text-[10.5px] text-[#77736F]">{row.contactPhone}</p>
                    </td>

                    <td className="px-4 py-3">
                      {!row.inspection ? (
                        <span className="inline-flex items-center gap-1 rounded-full border border-[#E8E3DC] bg-[#F8F6F2] px-2 py-0.5 font-mono text-[10px] text-[#77736F]">
                          <ClipboardCheck className="h-3 w-3" aria-hidden="true" />
                          <span>Log pending</span>
                        </span>
                      ) : (
                        <div className="space-y-1">
                          <div className="flex flex-wrap gap-1">
                            <span
                              className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-mono text-[10px] ${
                                row.inspection.ownershipVerified
                                  ? 'border-[#849B83]/45 bg-[#849B83]/18 text-[#2F4430]'
                                  : 'border-[#A83D42]/35 bg-[#A83D42]/10 text-[#8E2F34]'
                              }`}
                            >
                              {row.inspection.ownershipVerified ? (
                                <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                              ) : (
                                <ShieldOff className="h-3 w-3" aria-hidden="true" />
                              )}
                              <span>
                                {row.inspection.ownershipVerified ? 'Owned' : 'Unverified'}
                              </span>
                            </span>
                            <span
                              className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-mono text-[10px] ${
                                row.inspection.batterySafetyOk
                                  ? 'border-[#849B83]/45 bg-[#849B83]/18 text-[#2F4430]'
                                  : 'border-[#A83D42]/35 bg-[#A83D42]/10 text-[#8E2F34]'
                              }`}
                            >
                              {row.inspection.batterySafetyOk ? (
                                <BatteryCharging className="h-3 w-3" aria-hidden="true" />
                              ) : (
                                <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                              )}
                              <span>{row.inspection.batterySafetyOk ? 'Safe' : 'Battery risk'}</span>
                            </span>
                          </div>
                          <p className="font-mono text-[10px] text-[#77736F]">
                            {row.inspection.powerStatus}
                          </p>
                        </div>
                      )}
                    </td>

                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-medium ${getToneBadgeClasses(
                          getBuybackBadgeTone(row.status)
                        )}`}
                      >
                        {BUYBACK_STATUS_LABELS[row.status] ?? row.status}
                      </span>
                      {row.readyForFinalOffer && (
                        <p className="mt-1 font-mono text-[10px] font-medium text-[#2F4430]">
                          Ready for final offer
                        </p>
                      )}
                    </td>

                    <td className="px-4 py-3 text-right">
                      <div className="flex flex-col items-end gap-1.5">
                        <Link
                          href={`/admin/inspections/${row.id}`}
                          className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-medium transition-colors ${
                            row.status === 'received'
                              ? 'bg-[#A83D42] text-white hover:bg-[#8E2F34]'
                              : 'bg-[#171717] text-[#F8F6F2] hover:bg-[#A83D42]'
                          }`}
                        >
                          <span>
                            {row.status === 'received' ? 'Start Inspection' : 'Open Bench'}
                          </span>
                          <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
                        </Link>
                        <Link
                          href={
                            row.readyForFinalOffer
                              ? `/admin/buybacks/${row.id}#quotations`
                              : `/admin/buybacks/${row.id}`
                          }
                          className="font-mono text-[10px] text-[#77736F] underline-offset-2 hover:text-[#171717] hover:underline"
                        >
                          {row.readyForFinalOffer ? 'Issue Final Offer' : 'Buyback Record'}
                        </Link>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
