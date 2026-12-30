'use client';

import { useActionState } from 'react';
import {
  Clock,
  Loader2,
  Lock,
  MessageCircle,
  Phone,
  Save,
  Wrench,
} from 'lucide-react';
import { StatusBanner } from '@/components/shared/StatusBanner';
import { getToneBadgeClasses } from '@/lib/domain/customer-guidance';
import { toTelHref, toWhatsAppHref } from '@/lib/domain/phone';
import { formatBdt } from '@/lib/domain/pricing';
import {
  adminUpdateRepairBookingAction,
  technicianUpdateRepairAction,
  type RepairBookingActionState,
} from '@/lib/repairs/actions';
import {
  getPermittedNextRepairStatuses,
  getRepairStatusTone,
  LEGACY_0009_REPAIR_STATUSES,
  REPAIR_SERVICE_METHOD_LABELS,
  REPAIR_STATUS_LABELS,
  type RepairStatus,
} from '@/lib/repairs/validation';
import type {
  AdminRepairBooking,
  AssignableTechnician,
} from '@/lib/repairs/queries';

const INITIAL_STATE: RepairBookingActionState = { status: 'idle' };

interface Props {
  booking: AdminRepairBooking;
  isAdmin: boolean;
  enhancedSchemaReady: boolean;
  technicians: AssignableTechnician[];
  approvedPartners: { id: string; businessName: string; location: string }[];
}

export function AdminRepairDetailClient({
  booking,
  isAdmin,
  enhancedSchemaReady,
  technicians,
  approvedPartners,
}: Props) {
  const actionFn = isAdmin ? adminUpdateRepairBookingAction : technicianUpdateRepairAction;
  const [state, formAction, pending] = useActionState(actionFn, INITIAL_STATE);

  const permitted = getPermittedNextRepairStatuses(
    booking.status,
    isAdmin ? 'admin' : 'technician'
  ).filter((s) => enhancedSchemaReady || LEGACY_0009_REPAIR_STATUSES.has(s) || s === booking.status);

  const telHref = toTelHref(booking.contactPhone);
  const waHref = toWhatsAppHref(
    booking.contactWhatsapp || booking.contactPhone,
    `Hello ${booking.contactName}, regarding your RePart BD repair booking ${booking.referenceCode} (${booking.deviceSummary}).`
  );

  return (
    <div className="space-y-6">
      {/* Header Summary Card */}
      <div className="rounded-2xl border border-[#E8E3DC] bg-white p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E8E3DC] pb-4">
          <div>
            <span className="font-mono text-[11px] font-semibold text-[#A83D42]">
              {booking.referenceCode}
            </span>
            <h1 className="mt-1 font-serif text-3xl text-[#171717]">{booking.deviceSummary}</h1>
            <p className="mt-1 text-xs text-[#77736F]">
              {booking.deviceCategory ? `${booking.deviceCategory} · ` : ''}
              Submitted {new Date(booking.createdAt).toLocaleString('en-BD')}
              {booking.serviceMethod
                ? ` · ${REPAIR_SERVICE_METHOD_LABELS[booking.serviceMethod]}`
                : ''}
              {booking.preferredDate ? ` · Preferred date: ${booking.preferredDate}` : ''}
            </p>
          </div>
          <span
            className={`rounded-full border px-3 py-1 font-mono text-[11px] font-medium ${getToneBadgeClasses(
              getRepairStatusTone(booking.status)
            )}`}
          >
            {REPAIR_STATUS_LABELS[booking.status as RepairStatus] ?? booking.status}
          </span>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 text-xs sm:grid-cols-3">
          <div className="rounded-xl bg-[#F8F6F2] p-4">
            <span className="font-mono text-[10px] uppercase text-[#77736F]">Customer Contact</span>
            <p className="mt-1 font-semibold text-[#171717]">{booking.contactName}</p>
            <p className="font-mono text-[11px] text-[#77736F]">{booking.contactPhone}</p>
            {booking.contactWhatsapp && (
              <p className="font-mono text-[10.5px] text-[#77736F]">
                WhatsApp: {booking.contactWhatsapp}
              </p>
            )}
            <div className="mt-2.5 flex flex-wrap gap-2">
              {telHref && (
                <a
                  href={telHref}
                  className="inline-flex items-center gap-1 rounded-full border border-[#E8E3DC] bg-white px-3 py-1 text-[11px] font-medium text-[#171717] hover:border-[#A83D42] hover:text-[#A83D42]"
                >
                  <Phone className="h-3 w-3" /> Call
                </a>
              )}
              {waHref && (
                <a
                  href={waHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded-full border border-[#849B83]/45 bg-[#849B83]/15 px-3 py-1 text-[11px] font-medium text-[#2F4430] hover:bg-[#849B83]/25"
                >
                  <MessageCircle className="h-3 w-3" /> WhatsApp
                </a>
              )}
            </div>
          </div>

          <div className="rounded-xl bg-[#F8F6F2] p-4">
            <span className="font-mono text-[10px] uppercase text-[#77736F]">Assigned Technician</span>
            <p className="mt-1 font-semibold text-[#171717]">
              {booking.assignedTechnicianName ?? 'Unassigned'}
            </p>
            <span className="mt-2 block font-mono text-[10px] uppercase text-[#77736F]">
              Estimate / Final
            </span>
            <p className="mt-0.5 font-mono text-[#171717]">
              {booking.estimatedCostBdt !== null ? formatBdt(booking.estimatedCostBdt) : '—'}
              {' / '}
              {booking.finalCostBdt !== null ? formatBdt(booking.finalCostBdt) : '—'}
            </p>
          </div>

          <div className="rounded-xl bg-[#F8F6F2] p-4">
            <span className="font-mono text-[10px] uppercase text-[#77736F]">Reported Problem</span>
            <p className="mt-1 whitespace-pre-line text-[#242323]">{booking.issueDescription}</p>
          </div>
        </div>

        {booking.photos.length > 0 && (
          <div className="mt-5 border-t border-[#E8E3DC] pt-4">
            <span className="font-mono text-[10px] uppercase text-[#77736F]">
              Submitted Device Photos (Private Signed URLs)
            </span>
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
                      alt="Repair device photo"
                      className="h-28 w-full object-cover"
                    />
                  </a>
                ) : null
              )}
            </div>
          </div>
        )}
      </div>

      {/* Role-Scoped Update Form */}
      <form
        action={formAction}
        className="space-y-5 rounded-2xl border border-[#E8E3DC] bg-white p-5 sm:p-6"
      >
        <input type="hidden" name="repairId" value={booking.id} />

        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E8E3DC] pb-3">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-[#171717]">
            <Wrench className="h-4 w-4 text-[#A83D42]" aria-hidden="true" />
            <span>{isAdmin ? 'Admin Operations & Assignment' : 'Technician Progress Update'}</span>
          </h2>
          {!isAdmin && (
            <span className="inline-flex items-center gap-1 rounded-full bg-[#F8F6F2] px-2.5 py-1 font-mono text-[10px] text-[#77736F]">
              <Lock className="h-3 w-3" /> Pricing &amp; assignment are admin-only
            </span>
          )}
        </div>

        <StatusBanner state={state} radius="xl" />

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4 text-xs">
          <div>
            <label htmlFor="rb-status" className="block text-[11px] font-medium text-[#242323]">
              Booking Status
            </label>
            <select
              id="rb-status"
              name="status"
              defaultValue={booking.status}
              className="mt-1 w-full rounded-lg border border-[#E8E3DC] bg-white px-3 py-2 text-xs text-[#171717]"
            >
              {permitted.map((s) => (
                <option key={s} value={s}>
                  {REPAIR_STATUS_LABELS[s]}
                </option>
              ))}
            </select>
          </div>

          {isAdmin && (
            <>
              <div>
                <label htmlFor="rb-tech" className="block text-[11px] font-medium text-[#242323]">
                  Assign Technician
                </label>
                <select
                  id="rb-tech"
                  name="assignedTechnicianId"
                  defaultValue={booking.assignedTechnicianId ?? ''}
                  className="mt-1 w-full rounded-lg border border-[#E8E3DC] bg-white px-3 py-2 text-xs text-[#171717]"
                >
                  <option value="">Unassigned</option>
                  {technicians.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name} ({t.roles.join('/')})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="rb-partner" className="block text-[11px] font-medium text-[#242323]">
                  Repair Partner (Optional)
                </label>
                <select
                  id="rb-partner"
                  name="partnerApplicationId"
                  defaultValue={booking.partnerApplicationId ?? ''}
                  className="mt-1 w-full rounded-lg border border-[#E8E3DC] bg-white px-3 py-2 text-xs text-[#171717]"
                >
                  <option value="">In-house lab</option>
                  {approvedPartners.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.businessName} ({p.location})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label htmlFor="rb-est" className="block text-[11px] font-medium text-[#242323]">
                    Est. (BDT)
                  </label>
                  <input
                    id="rb-est"
                    name="estimatedCostBdt"
                    type="number"
                    min={0}
                    defaultValue={booking.estimatedCostBdt ?? ''}
                    className="mt-1 w-full rounded-lg border border-[#E8E3DC] px-2.5 py-2 font-mono text-xs"
                  />
                </div>
                <div>
                  <label htmlFor="rb-final" className="block text-[11px] font-medium text-[#242323]">
                    Final (BDT)
                  </label>
                  <input
                    id="rb-final"
                    name="finalCostBdt"
                    type="number"
                    min={0}
                    defaultValue={booking.finalCostBdt ?? ''}
                    className="mt-1 w-full rounded-lg border border-[#E8E3DC] px-2.5 py-2 font-mono text-xs"
                  />
                </div>
              </div>
            </>
          )}
        </div>

        <div className="grid grid-cols-1 gap-4 text-xs sm:grid-cols-2">
          <div className="rounded-xl border border-[#A83D42]/25 bg-[#A83D42]/[0.03] p-4">
            <label
              htmlFor="rb-internal"
              className="flex items-center gap-1.5 text-[11px] font-semibold text-[#8E2F34]"
            >
              <Lock className="h-3.5 w-3.5" />
              <span>Internal Diagnosis Notes (Staff Only — Hidden from Customer)</span>
            </label>
            <textarea
              id="rb-internal"
              name="diagnosisNotes"
              rows={3}
              defaultValue={booking.diagnosisNotes}
              placeholder="Board findings, internal notes, bench measurements..."
              className="mt-2 w-full rounded-lg border border-[#E8E3DC] bg-white px-3 py-2 text-xs text-[#171717]"
            />
          </div>

          <div className="rounded-xl border border-[#849B83]/40 bg-[#849B83]/[0.06] p-4">
            <label
              htmlFor="rb-customer"
              className="block text-[11px] font-semibold text-[#2F4430]"
            >
              Customer-Visible Notes (Shown in Customer Tracking)
            </label>
            <textarea
              id="rb-customer"
              name="customerNotes"
              rows={3}
              defaultValue={booking.customerNotes}
              placeholder="Clear update shown to the customer on their tracking page..."
              className="mt-2 w-full rounded-lg border border-[#E8E3DC] bg-white px-3 py-2 text-xs text-[#171717]"
            />
          </div>

          <div>
            <label htmlFor="rb-work" className="block text-[11px] font-medium text-[#242323]">
              Work Performed {enhancedSchemaReady ? '' : '(Persists after migration 0012)'}
            </label>
            <textarea
              id="rb-work"
              name="workPerformed"
              rows={2}
              defaultValue={booking.workPerformed}
              disabled={!enhancedSchemaReady}
              placeholder="Summary of repair steps performed..."
              className="mt-1 w-full rounded-lg border border-[#E8E3DC] bg-white px-3 py-2 text-xs text-[#171717] disabled:bg-[#F8F6F2]"
            />
          </div>

          <div>
            <label htmlFor="rb-parts" className="block text-[11px] font-medium text-[#242323]">
              Parts Used {enhancedSchemaReady ? '' : '(Persists after migration 0012)'}
            </label>
            <textarea
              id="rb-parts"
              name="partsUsed"
              rows={2}
              defaultValue={booking.partsUsed}
              disabled={!enhancedSchemaReady}
              placeholder="SKUs or components replaced..."
              className="mt-1 w-full rounded-lg border border-[#E8E3DC] bg-white px-3 py-2 text-xs text-[#171717] disabled:bg-[#F8F6F2]"
            />
          </div>
        </div>

        <div>
          <label htmlFor="rb-hist-note" className="block text-[11px] font-medium text-[#242323]">
            Status History Update Note (Optional)
          </label>
          <input
            id="rb-hist-note"
            name="historyNote"
            placeholder="Short explanation recorded in the booking timeline..."
            className="mt-1 w-full rounded-lg border border-[#E8E3DC] bg-[#F8F6F2]/40 px-3 py-2 text-xs text-[#171717]"
          />
        </div>

        <button
          type="submit"
          disabled={pending}
          className="inline-flex items-center gap-2 rounded-lg bg-[#171717] px-5 py-2.5 text-xs font-medium text-[#F8F6F2] hover:bg-[#A83D42] disabled:opacity-50"
        >
          {pending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
          <span>{pending ? 'Saving...' : 'Save Repair Update'}</span>
        </button>
      </form>

      {/* Immutable History Timeline */}
      <section className="rounded-2xl border border-[#E8E3DC] bg-white p-5">
        <h2 className="flex items-center gap-2 text-sm font-semibold text-[#171717]">
          <Clock className="h-4 w-4 text-[#A83D42]" aria-hidden="true" />
          <span>Status History</span>
        </h2>
        {booking.history.length === 0 ? (
          <p className="mt-2 text-xs text-[#77736F]">
            {enhancedSchemaReady
              ? 'No status transitions logged yet.'
              : 'Detailed history timeline unlocks once draft migration 0012 is applied.'}
          </p>
        ) : (
          <ol className="mt-3 space-y-3 border-l border-[#E8E3DC] pl-4 text-xs">
            {booking.history.map((h) => (
              <li key={h.id} className="relative">
                <span
                  aria-hidden="true"
                  className="absolute top-1.5 -left-[21px] h-2.5 w-2.5 rounded-full border-2 border-white bg-[#171717]"
                />
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold text-[#171717]">
                    {h.fromStatus ? `${REPAIR_STATUS_LABELS[h.fromStatus as RepairStatus] ?? h.fromStatus} → ` : ''}
                    {REPAIR_STATUS_LABELS[h.toStatus as RepairStatus] ?? h.toStatus}
                  </span>
                  <span className="font-mono text-[10.5px] text-[#77736F]">
                    {new Date(h.createdAt).toLocaleString('en-BD')} · {h.changedByName}
                  </span>
                </div>
                {h.note && <p className="mt-0.5 text-[#77736F]">{h.note}</p>}
              </li>
            ))}
          </ol>
        )}
      </section>
    </div>
  );
}
