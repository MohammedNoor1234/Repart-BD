'use client';

import { useActionState } from 'react';
import {
  ClipboardCheck,
  ExternalLink,
  FileText,
  Loader2,
  Lock,
  ShieldAlert,
  Trash2,
  Upload,
} from 'lucide-react';
import { StatusBanner } from '@/components/shared/StatusBanner';
import {
  removeInspectionEvidenceAction,
  saveDeviceInspectionAction,
  uploadInspectionEvidenceAction,
  type BuybackActionState,
} from '@/lib/buyback/actions';
import type { AdminBuybackDetail } from '@/lib/buyback/queries';

interface DeviceInspectionFormProps {
  buybackRequestId: string;
  inspection: AdminBuybackDetail['inspection'];
  /** Expanded bench layout adds full damage, missing parts, and notes fields. */
  variant?: 'compact' | 'bench';
}

const INITIAL_STATE: BuybackActionState = { status: 'idle' };

export function DeviceInspectionForm({
  buybackRequestId,
  inspection,
  variant = 'compact',
}: DeviceInspectionFormProps) {
  const [inspState, inspAction, inspPending] = useActionState(
    saveDeviceInspectionAction,
    INITIAL_STATE
  );
  const [evUploadState, evUploadAction, evUploadPending] = useActionState(
    uploadInspectionEvidenceAction,
    INITIAL_STATE
  );
  const [evRemoveState, evRemoveAction, evRemovePending] = useActionState(
    removeInspectionEvidenceAction,
    INITIAL_STATE
  );
  const idPrefix = `insp-${variant}-${buybackRequestId}`;
  const evidenceFiles = inspection?.evidenceFiles ?? [];

  return (
    <div className="space-y-4">
    <form
      action={inspAction}
      className="space-y-3 rounded-xl border border-[#E8E3DC] bg-white p-5"
    >
      <input type="hidden" name="buybackRequestId" value={buybackRequestId} />

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="flex items-center gap-2 text-sm font-semibold text-[#171717]">
            <ClipboardCheck className="h-4 w-4 text-[#A83D42]" aria-hidden="true" />
            <span>Technical Inspection (Staff-Only)</span>
          </h2>
          {variant === 'bench' && (
            <p className="mt-0.5 text-[11px] text-[#77736F]">
              Saving automatically advances <code className="font-mono text-[#171717]">received</code>{' '}
              requests to <code className="font-mono text-[#171717]">inspecting</code>.
            </p>
          )}
        </div>
        {inspection && (
          <span className="rounded bg-[#849B83]/20 px-2 py-0.5 font-mono text-[10px] text-[#2F4430]">
            Saved
          </span>
        )}
      </div>

      <StatusBanner state={inspState} radius="xl" align="start" />

      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        <div>
          <label
            htmlFor={`${idPrefix}-condition`}
            className="mb-1 block font-mono text-[10px] uppercase tracking-[0.06em] text-[#77736F]"
          >
            Received condition *
          </label>
          <input
            id={`${idPrefix}-condition`}
            name="receivedCondition"
            required
            defaultValue={inspection?.receivedCondition ?? ''}
            placeholder="e.g. Cracked glass, frame straight"
            className="w-full rounded-lg border border-[#E8E3DC] px-3 py-2 text-xs text-[#171717] focus:border-[#A83D42] focus:outline-none"
          />
        </div>
        <div>
          <label
            htmlFor={`${idPrefix}-power`}
            className="mb-1 block font-mono text-[10px] uppercase tracking-[0.06em] text-[#77736F]"
          >
            Power status *
          </label>
          <input
            id={`${idPrefix}-power`}
            name="powerStatus"
            required
            defaultValue={inspection?.powerStatus ?? ''}
            placeholder="e.g. Boots to BIOS / No power"
            className="w-full rounded-lg border border-[#E8E3DC] px-3 py-2 text-xs text-[#171717] focus:border-[#A83D42] focus:outline-none"
          />
        </div>
      </div>

      <div>
        <label
          htmlFor={`${idPrefix}-serial`}
          className="mb-1 flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.06em] text-[#8E2F34]"
        >
          <ShieldAlert className="h-3 w-3" aria-hidden="true" />
          <span>Restricted Serial / IMEI (never shown publicly)</span>
        </label>
        <input
          id={`${idPrefix}-serial`}
          name="restrictedDeviceIdentifier"
          defaultValue={inspection?.restrictedDeviceIdentifier ?? ''}
          placeholder="Internal IMEI, serial number, or service tag"
          className="w-full rounded-lg border border-[#A83D42]/30 bg-[#A83D42]/[0.03] px-3 py-2 font-mono text-xs text-[#171717] focus:border-[#A83D42] focus:outline-none"
        />
      </div>

      {variant === 'bench' && (
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <div>
            <label
              htmlFor={`${idPrefix}-damage`}
              className="mb-1 block font-mono text-[10px] uppercase tracking-[0.06em] text-[#77736F]"
            >
              Physical damage observed
            </label>
            <textarea
              id={`${idPrefix}-damage`}
              name="physicalDamage"
              rows={2}
              defaultValue={inspection?.physicalDamage ?? ''}
              placeholder="Scratches, dents, water indicators, hinge wear..."
              className="w-full rounded-lg border border-[#E8E3DC] px-3 py-2 text-xs text-[#171717] focus:border-[#A83D42] focus:outline-none"
            />
          </div>
          <div>
            <label
              htmlFor={`${idPrefix}-missing`}
              className="mb-1 block font-mono text-[10px] uppercase tracking-[0.06em] text-[#77736F]"
            >
              Missing components
            </label>
            <textarea
              id={`${idPrefix}-missing`}
              name="missingComponents"
              rows={2}
              defaultValue={inspection?.missingComponents ?? ''}
              placeholder="RAM, SSD, charger, back cover, screws..."
              className="w-full rounded-lg border border-[#E8E3DC] px-3 py-2 text-xs text-[#171717] focus:border-[#A83D42] focus:outline-none"
            />
          </div>
        </div>
      )}

      <div>
        <label
          htmlFor={`${idPrefix}-tests`}
          className="mb-1 block font-mono text-[10px] uppercase tracking-[0.06em] text-[#77736F]"
        >
          Functional bench test results
        </label>
        <textarea
          id={`${idPrefix}-tests`}
          name="functionalTestResults"
          rows={variant === 'bench' ? 3 : 2}
          defaultValue={inspection?.functionalTestResults ?? ''}
          placeholder="Display, touch, ports, charging, camera, speaker, thermal checks..."
          className="w-full rounded-lg border border-[#E8E3DC] px-3 py-2 text-xs text-[#171717] focus:border-[#A83D42] focus:outline-none"
        />
      </div>

      <div>
        <label
          htmlFor={`${idPrefix}-salvage`}
          className="mb-1 block font-mono text-[10px] uppercase tracking-[0.06em] text-[#77736F]"
        >
          Estimated salvageable parts / value notes
        </label>
        <input
          id={`${idPrefix}-salvage`}
          name="estimatedSalvageNotes"
          defaultValue={inspection?.estimatedSalvageNotes ?? ''}
          placeholder="Parts worth harvesting and rough BDT valuation notes"
          className="w-full rounded-lg border border-[#E8E3DC] px-3 py-2 text-xs text-[#171717] focus:border-[#A83D42] focus:outline-none"
        />
      </div>

      {variant === 'bench' && (
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <div>
            <label
              htmlFor={`${idPrefix}-ownership-notes`}
              className="mb-1 block font-mono text-[10px] uppercase tracking-[0.06em] text-[#77736F]"
            >
              Ownership verification notes
            </label>
            <input
              id={`${idPrefix}-ownership-notes`}
              name="ownershipVerificationNotes"
              defaultValue={inspection?.ownershipVerificationNotes ?? ''}
              placeholder="Invoice/box match, activation lock check"
              className="w-full rounded-lg border border-[#E8E3DC] px-3 py-2 text-xs text-[#171717] focus:border-[#A83D42] focus:outline-none"
            />
          </div>
          <div>
            <label
              htmlFor={`${idPrefix}-internal-notes`}
              className="mb-1 block font-mono text-[10px] uppercase tracking-[0.06em] text-[#77736F]"
            >
              Internal technician notes
            </label>
            <input
              id={`${idPrefix}-internal-notes`}
              name="inspectionNotes"
              defaultValue={inspection?.inspectionNotes ?? ''}
              placeholder="Additional bench observations"
              className="w-full rounded-lg border border-[#E8E3DC] px-3 py-2 text-xs text-[#171717] focus:border-[#A83D42] focus:outline-none"
            />
          </div>
        </div>
      )}

      <div className="flex flex-wrap gap-4 pt-1 text-xs text-[#242323]">
        <label className="inline-flex items-center gap-1.5">
          <input
            type="checkbox"
            name="ownershipVerified"
            defaultChecked={inspection?.ownershipVerified ?? false}
            className="accent-[#849B83]"
          />
          <span>Ownership verified</span>
        </label>
        <label className="inline-flex items-center gap-1.5">
          <input
            type="checkbox"
            name="batterySafetyOk"
            defaultChecked={inspection?.batterySafetyOk ?? true}
            className="accent-[#849B83]"
          />
          <span>Battery safe (no swelling)</span>
        </label>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        <button
          type="submit"
          disabled={inspPending}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#171717] px-4 py-2 text-xs font-medium text-[#F8F6F2] transition-colors hover:bg-[#A83D42] disabled:opacity-60"
        >
          {inspPending && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
          <span>Save Inspection Record</span>
        </button>
        {inspection && (
          <span className="font-mono text-[10px] text-[#77736F]">
            Last saved {new Date(inspection.inspectedAt).toLocaleString('en-BD')}
          </span>
        )}
      </div>
    </form>

    {/* Staff-Only Private Inspection Evidence (private `inspection-evidence` bucket) */}
    <section className="space-y-3 rounded-xl border border-[#E8E3DC] bg-white p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="flex items-center gap-2 text-sm font-semibold text-[#171717]">
            <Lock className="h-4 w-4 text-[#A83D42]" aria-hidden="true" />
            <span>Private Inspection Evidence ({evidenceFiles.length}/10)</span>
          </h3>
          <p className="mt-0.5 text-[11px] text-[#77736F]">
            Stored in the private staff-only <code className="font-mono">inspection-evidence</code>{' '}
            bucket (JPEG, PNG, WebP, or PDF up to 8 MB). Never visible to customers.
          </p>
        </div>
      </div>

      <StatusBanner state={evUploadState} size="compact" radius="lg" />
      <StatusBanner state={evRemoveState} size="compact" radius="lg" />

      {!inspection ? (
        <p className="rounded-lg bg-[#F8F6F2] px-3.5 py-2.5 text-xs text-[#77736F]">
          Save the technical inspection record above first to unlock private evidence uploads.
        </p>
      ) : (
        <form action={evUploadAction} className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
          <input type="hidden" name="buybackRequestId" value={buybackRequestId} />
          <input
            type="file"
            name="evidence"
            required
            accept="image/jpeg,image/png,image/webp,application/pdf"
            aria-label="Upload private inspection evidence file"
            className="flex-1 rounded-lg border border-[#E8E3DC] bg-[#F8F6F2]/50 px-3 py-1.5 text-xs text-[#242323] file:mr-3 file:rounded-full file:border-0 file:bg-[#171717] file:px-3 file:py-1 file:text-[11px] file:font-medium file:text-[#F8F6F2]"
          />
          <button
            type="submit"
            disabled={evUploadPending || evidenceFiles.length >= 10}
            className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg bg-[#A83D42] px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-[#8E2F34] disabled:opacity-50"
          >
            {evUploadPending ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <Upload className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span>Upload Evidence</span>
          </button>
        </form>
      )}

      {evidenceFiles.length > 0 && (
        <ul className="divide-y divide-[#E8E3DC] rounded-lg border border-[#E8E3DC]">
          {evidenceFiles.map((file) => (
            <li
              key={file.path}
              className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-xs"
            >
              <div className="flex min-w-0 items-center gap-2">
                <FileText className="h-4 w-4 shrink-0 text-[#77736F]" aria-hidden="true" />
                {file.url ? (
                  <a
                    href={file.url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 truncate font-mono text-[11px] text-[#171717] hover:text-[#A83D42] hover:underline"
                  >
                    <span className="truncate">{file.fileName}</span>
                    <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
                  </a>
                ) : (
                  <span className="truncate font-mono text-[11px] text-[#77736F]">
                    {file.fileName} (URL unavailable)
                  </span>
                )}
              </div>
              <form action={evRemoveAction}>
                <input type="hidden" name="buybackRequestId" value={buybackRequestId} />
                <input type="hidden" name="storagePath" value={file.path} />
                <button
                  type="submit"
                  disabled={evRemovePending}
                  className="inline-flex items-center gap-1 rounded-full border border-[#E8E3DC] px-2.5 py-1 text-[11px] text-[#8E2F34] hover:border-[#A83D42] hover:bg-[#A83D42]/[0.05] disabled:opacity-50"
                >
                  <Trash2 className="h-3 w-3" aria-hidden="true" />
                  <span>Remove</span>
                </button>
              </form>
            </li>
          ))}
        </ul>
      )}
    </section>
    </div>
  );
}
