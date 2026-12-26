'use client';

import { useActionState } from 'react';
import { AlertCircle, CheckCircle2, History, Loader2 } from 'lucide-react';
import {
  updatePartnerApplicationAction,
  type PartnerActionState,
} from '@/lib/partners/actions';
import { PARTNER_STATUS_LABELS } from '@/lib/partners/validation';
import type { PartnerApplicationRow, PartnerAuditEntry } from '@/lib/partners/queries';

interface Props {
  application: PartnerApplicationRow;
  auditHistory: PartnerAuditEntry[];
}

const INITIAL_STATE: PartnerActionState = { status: 'idle' };

export function AdminPartnerDetailClient({ application, auditHistory }: Props) {
  const [state, formAction, pending] = useActionState(
    updatePartnerApplicationAction,
    INITIAL_STATE
  );

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-[#E8E3DC] bg-white p-5">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E8E3DC] pb-4">
          <div>
            <span className="font-mono text-[10.5px] uppercase tracking-[0.1em] text-[#A83D42]">
              Partner Application · {application.id.slice(0, 8).toUpperCase()}
            </span>
            <h1 className="mt-1 font-serif text-3xl text-[#171717]">
              {application.businessName}
            </h1>
            <p className="mt-1 text-xs text-[#77736F]">
              Submitted {new Date(application.createdAt).toLocaleString('en-BD')}
            </p>
          </div>
          <span
            className={`rounded-full border px-3.5 py-1 font-mono text-[11px] font-semibold ${
              application.status === 'approved'
                ? 'border-[#849B83]/45 bg-[#849B83]/18 text-[#2F4430]'
                : application.status === 'rejected'
                  ? 'border-[#A83D42]/35 bg-[#A83D42]/12 text-[#8E2F34]'
                  : 'border-[#E8E3DC] bg-[#F8F6F2] text-[#242323]'
            }`}
          >
            {PARTNER_STATUS_LABELS[application.status]}
          </span>
        </div>

        <dl className="mt-5 grid grid-cols-1 gap-4 text-xs sm:grid-cols-2 lg:grid-cols-3">
          <DetailItem label="Contact Person" value={application.contactPerson} />
          <DetailItem label="Phone" value={application.phone} mono />
          <DetailItem label="Email" value={application.email ?? 'Not provided'} />
          <DetailItem label="Location / Address" value={application.location} />
          <DetailItem
            label="Estimated Monthly Demand"
            value={application.estimatedMonthlyDemand || 'Not specified'}
          />
          <DetailItem
            label="Contact Consent"
            value={application.contactConsent ? 'Confirmed (TRUE)' : 'No'}
          />
        </dl>

        <div className="mt-5 border-t border-[#E8E3DC] pt-4">
          <span className="block font-mono text-[10px] uppercase tracking-[0.08em] text-[#77736F]">
            Repair Categories / Services Offered
          </span>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {application.repairCategories.length === 0 ? (
              <span className="text-xs text-[#77736F]">None specified</span>
            ) : (
              application.repairCategories.map((cat) => (
                <span
                  key={cat}
                  className="rounded-md border border-[#E8E3DC] bg-[#F8F6F2] px-2.5 py-1 text-xs font-medium text-[#171717]"
                >
                  {cat}
                </span>
              ))
            )}
          </div>
        </div>

        {application.additionalInfo && (
          <div className="mt-4 rounded-lg bg-[#F8F6F2] p-3.5 text-xs text-[#242323]">
            <span className="block font-mono text-[10px] uppercase text-[#77736F]">
              Additional Business Details
            </span>
            <p className="mt-1 leading-relaxed">{application.additionalInfo}</p>
          </div>
        )}
      </div>

      {/* Admin Decision Form */}
      <form
        action={formAction}
        className="space-y-4 rounded-xl border border-[#E8E3DC] bg-white p-5"
      >
        <input type="hidden" name="applicationId" value={application.id} />
        <h2 className="text-sm font-semibold text-[#171717]">Administrative Review &amp; Decision</h2>

        {state.status === 'success' && state.message && (
          <div className="flex items-center gap-2 rounded-lg border border-[#849B83]/45 bg-[#849B83]/15 p-3 text-xs text-[#2F4430]">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{state.message}</span>
          </div>
        )}
        {state.status === 'error' && state.message && (
          <div className="flex items-center gap-2 rounded-lg border border-[#A83D42]/35 bg-[#A83D42]/[0.06] p-3 text-xs text-[#8E2F34]">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{state.message}</span>
          </div>
        )}

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div>
            <label htmlFor="ap-status" className="block text-[11px] font-medium text-[#242323]">
              Application Status
            </label>
            <select
              id="ap-status"
              name="status"
              defaultValue={application.status}
              className="mt-1 w-full rounded-lg border border-[#E8E3DC] bg-white px-3 py-2 text-xs text-[#171717]"
            >
              <option value="pending">Pending Review</option>
              <option value="under_review">Under Review</option>
              <option value="approved">Approved</option>
              <option value="rejected">Rejected</option>
            </select>
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="ap-notes" className="block text-[11px] font-medium text-[#242323]">
              Internal Admin Notes
            </label>
            <input
              id="ap-notes"
              name="adminNotes"
              defaultValue={application.adminNotes}
              placeholder="Verification notes, call summary, or rejection reason..."
              className="mt-1 w-full rounded-lg border border-[#E8E3DC] bg-[#F8F6F2]/40 px-3 py-2 text-xs text-[#171717] focus:border-[#A83D42] focus:bg-white focus:outline-none"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={pending}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#171717] px-5 py-2 text-xs font-medium text-[#F8F6F2] hover:bg-[#A83D42] disabled:opacity-50"
        >
          {pending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
          <span>Save Decision</span>
        </button>
      </form>

      {/* Audit History from public.audit_logs */}
      <div className="rounded-xl border border-[#E8E3DC] bg-white p-5">
        <h2 className="flex items-center gap-2 text-sm font-semibold text-[#171717]">
          <History className="h-4 w-4 text-[#A83D42]" />
          <span>Administrative Audit History</span>
        </h2>
        {auditHistory.length === 0 ? (
          <p className="mt-2 text-xs text-[#77736F]">
            No administrative review actions recorded yet.
          </p>
        ) : (
          <ol className="mt-3 divide-y divide-[#E8E3DC] text-xs">
            {auditHistory.map((h) => (
              <li key={h.id} className="flex flex-wrap items-baseline justify-between gap-2 py-2.5">
                <div>
                  <span className="font-mono text-[10.5px] font-semibold text-[#A83D42]">
                    {h.action}
                  </span>
                  {h.newValues && (
                    <span className="ml-2 text-[#242323]">
                      Status → <strong>{String(h.newValues.status ?? '')}</strong>
                      {h.newValues.admin_notes
                        ? ` · Note: "${String(h.newValues.admin_notes)}"`
                        : ''}
                    </span>
                  )}
                </div>
                <span className="font-mono text-[10px] text-[#77736F]">
                  {new Date(h.createdAt).toLocaleString('en-BD')}
                </span>
              </li>
            ))}
          </ol>
        )}
      </div>
    </div>
  );
}

function DetailItem({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div>
      <dt className="font-mono text-[10px] uppercase tracking-[0.06em] text-[#77736F]">{label}</dt>
      <dd className={`mt-1 text-[#171717] ${mono ? 'font-mono font-medium' : 'font-medium'}`}>
        {value}
      </dd>
    </div>
  );
}
