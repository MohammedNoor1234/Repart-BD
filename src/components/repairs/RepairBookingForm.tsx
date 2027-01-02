'use client';

import { useActionState, useRef, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  Calendar,
  CheckCircle2,
  Loader2,
  Upload,
  Wrench,
} from 'lucide-react';
import { FilterSelect } from '@/components/marketplace/FilterSelect';
import { StatusBanner } from '@/components/shared/StatusBanner';
import {
  submitRepairBookingAction,
  type RepairBookingActionState,
} from '@/lib/repairs/actions';
import {
  REPAIR_DEVICE_CATEGORIES,
  REPAIR_PHOTO_MAX_COUNT,
  REPAIR_SERVICE_METHODS,
} from '@/lib/repairs/validation';
import {
  BD_PHONE_ERROR_MESSAGE,
  BD_PHONE_PATTERN,
  BD_PHONE_PLACEHOLDER,
  sanitizeBdPhoneInput,
} from '@/lib/domain/validation';

const INITIAL_STATE: RepairBookingActionState = { status: 'idle' };

interface Props {
  defaults: {
    name: string;
    phone: string;
    serviceMethod?: 'dropoff' | 'pickup' | 'courier';
  };
}

function makeClientToken(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return '00000000-0000-4000-8000-000000000001';
}

export function RepairBookingForm({ defaults }: Props) {
  const [state, formAction, pending] = useActionState(
    submitRepairBookingAction,
    INITIAL_STATE
  );
  const [submissionToken] = useState<string>(() => makeClientToken());
  const [serviceMethod, setServiceMethod] = useState<'dropoff' | 'pickup' | 'courier'>(
    defaults.serviceMethod ?? 'dropoff'
  );
  const [selectedFiles, setSelectedFiles] = useState<string[]>([]);
  const submittingRef = useRef(false);

  if (state.status === 'success' && state.referenceCode) {
    return (
      <div className="rounded-3xl border border-[#849B83]/45 bg-white p-8 text-center sm:p-10">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#849B83]/18 text-[#2F4430]">
          <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
        </div>
        <span className="mt-4 block font-mono text-[10.5px] uppercase tracking-[0.12em] text-[#2F4430]">
          Booking Confirmed
        </span>
        <h2 className="mt-1 font-serif text-3xl text-[#171717]">
          Reference: <span className="font-mono text-2xl text-[#A83D42]">{state.referenceCode}</span>
        </h2>
        <p className="mx-auto mt-3 max-w-md text-xs leading-relaxed text-[#77736F]">
          {state.message || 'Your repair request has been saved. Our team will review it and update your booking status in your dashboard.'}
        </p>
        <p className="mx-auto mt-2 max-w-md text-[11px] text-[#77736F]">
          Updates appear inside your RePart BD Dashboard and notification feed. Automated SMS, email, or WhatsApp messages are not active yet.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          {state.repairId && (
            <Link
              href={`/repairs/${state.repairId}`}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#171717] px-5 py-2.5 text-xs font-medium text-[#F8F6F2] hover:bg-[#A83D42]"
            >
              <span>Track This Repair</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          )}
          <Link
            href="/dashboard?tab=repairs"
            className="rounded-full border border-[#E8E3DC] bg-[#F8F6F2] px-5 py-2.5 text-xs font-medium text-[#171717] hover:border-[#171717]"
          >
            View All Bookings
          </Link>
        </div>
      </div>
    );
  }

  const fe = state.fieldErrors ?? {};

  return (
    <form
      action={formAction}
      noValidate
      onSubmit={() => {
        if (submittingRef.current) return;
        submittingRef.current = true;
        setTimeout(() => {
          submittingRef.current = false;
        }, 1200);
      }}
      className="space-y-6 rounded-3xl border border-[#E8E3DC] bg-white p-6 sm:p-8"
    >
      <input type="hidden" name="submissionToken" value={submissionToken} />

      <div>
        <h2 className="flex items-center gap-2 font-serif text-2xl text-[#171717]">
          <Wrench className="h-5 w-5 text-[#A83D42]" aria-hidden="true" />
          <span>Device &amp; Fault Details</span>
        </h2>
        <p className="mt-1 text-xs text-[#77736F]">
          No repair fees are charged at submission. Staff will review your fault description and confirm availability, logistics, and any estimated BDT cost before work begins.
        </p>
      </div>

      <StatusBanner state={state} radius="xl" />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="rp-cat" className="block text-xs font-medium text-[#242323]">
            Device Category *
          </label>
          <div className="mt-1">
            <FilterSelect
              id="rp-cat"
              name="deviceCategory"
              ariaLabel="Select device category"
              variant="field"
              defaultValue="Smartphone"
              options={REPAIR_DEVICE_CATEGORIES.map((cat) => ({ value: cat, label: cat }))}
            />
          </div>
          {fe.deviceCategory && <p className="mt-1 text-[11px] text-[#A83D42]">{fe.deviceCategory}</p>}
        </div>

        <div>
          <label htmlFor="rp-brand" className="block text-xs font-medium text-[#242323]">
            Brand *
          </label>
          <input
            id="rp-brand"
            name="brandName"
            aria-required="true"
            placeholder="e.g., Samsung, Dell, HP, Xiaomi"
            className="mt-1 w-full rounded-xl border border-[#E8E3DC] bg-[#F8F6F2]/40 px-3.5 py-2.5 text-xs text-[#171717] focus:border-[#A83D42] focus:bg-white focus:outline-none"
          />
          {fe.brandName && <p className="mt-1 text-[11px] text-[#A83D42]">{fe.brandName}</p>}
        </div>

        <div>
          <label htmlFor="rp-model" className="block text-xs font-medium text-[#242323]">
            Model *
          </label>
          <input
            id="rp-model"
            name="modelName"
            aria-required="true"
            placeholder="e.g., Galaxy A54, Latitude 5420"
            className="mt-1 w-full rounded-xl border border-[#E8E3DC] bg-[#F8F6F2]/40 px-3.5 py-2.5 text-xs text-[#171717] focus:border-[#A83D42] focus:bg-white focus:outline-none"
          />
          {fe.modelName && <p className="mt-1 text-[11px] text-[#A83D42]">{fe.modelName}</p>}
        </div>

        <div>
          <label htmlFor="rp-details" className="block text-xs font-medium text-[#242323]">
            Additional Specs / Variant (Optional)
          </label>
          <input
            id="rp-details"
            name="deviceDetails"
            placeholder="e.g., 16GB RAM / 256GB, color, screen size"
            className="mt-1 w-full rounded-xl border border-[#E8E3DC] bg-[#F8F6F2]/40 px-3.5 py-2.5 text-xs text-[#171717] focus:border-[#A83D42] focus:bg-white focus:outline-none"
          />
        </div>
      </div>

      <div>
        <label htmlFor="rp-issue" className="block text-xs font-medium text-[#242323]">
          Problem Description *
        </label>
        <textarea
          id="rp-issue"
          name="issueDescription"
          rows={4}
          aria-required="true"
          placeholder="Describe symptoms clearly (e.g., cracked display, no power after water spill, charging port loose, overheating)..."
          className="mt-1 w-full rounded-xl border border-[#E8E3DC] bg-[#F8F6F2]/40 px-3.5 py-2.5 text-xs text-[#171717] focus:border-[#A83D42] focus:bg-white focus:outline-none"
        />
        {fe.issueDescription && (
          <p className="mt-1 text-[11px] text-[#A83D42]">{fe.issueDescription}</p>
        )}
      </div>

      <div className="space-y-2.5 border-t border-[#E8E3DC] pt-5">
        <span className="block text-xs font-semibold text-[#171717]">
          Preferred Service Method *
        </span>
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
          {REPAIR_SERVICE_METHODS.map((m) => (
            <label
              key={m.value}
              className={`flex cursor-pointer flex-col gap-1 rounded-2xl border p-3.5 text-xs transition-colors ${
                serviceMethod === m.value
                  ? 'border-[#A83D42] bg-[#A83D42]/[0.04]'
                  : 'border-[#E8E3DC] bg-white hover:border-[#171717]/30'
              }`}
            >
              <span className="flex items-center gap-2 font-medium text-[#171717]">
                <input
                  type="radio"
                  name="serviceMethod"
                  value={m.value}
                  checked={serviceMethod === m.value}
                  onChange={() => setServiceMethod(m.value)}
                  className="accent-[#A83D42]"
                />
                <span>{m.label}</span>
              </span>
              <span className="pl-5 text-[10.5px] leading-relaxed text-[#77736F]">
                {m.description}
              </span>
            </label>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 border-t border-[#E8E3DC] pt-5 sm:grid-cols-2">
        <div>
          <label htmlFor="rp-name" className="block text-xs font-medium text-[#242323]">
            Contact Name *
          </label>
          <input
            id="rp-name"
            name="contactName"
            defaultValue={defaults.name}
            aria-required="true"
            className="mt-1 w-full rounded-xl border border-[#E8E3DC] bg-[#F8F6F2]/40 px-3.5 py-2.5 text-xs text-[#171717] focus:border-[#A83D42] focus:bg-white focus:outline-none"
          />
          {fe.contactName && <p className="mt-1 text-[11px] text-[#A83D42]">{fe.contactName}</p>}
        </div>

        <div>
          <label htmlFor="rp-date" className="flex items-center gap-1.5 text-xs font-medium text-[#242323]">
            <Calendar className="h-3.5 w-3.5 text-[#77736F]" aria-hidden="true" />
            <span>Preferred Date (Optional, subject to confirmation)</span>
          </label>
          <input
            id="rp-date"
            name="preferredDate"
            type="date"
            className="mt-1 w-full rounded-xl border border-[#E8E3DC] bg-[#F8F6F2]/40 px-3.5 py-2.5 font-mono text-xs text-[#171717] focus:border-[#A83D42] focus:bg-white focus:outline-none"
          />
          {fe.preferredDate && <p className="mt-1 text-[11px] text-[#A83D42]">{fe.preferredDate}</p>}
        </div>

        <div>
          <label htmlFor="rp-phone" className="block text-xs font-medium text-[#242323]">
            Bangladeshi Phone *
          </label>
          <input
            id="rp-phone"
            name="contactPhone"
            type="tel"
            inputMode="tel"
            required
            maxLength={14}
            pattern={BD_PHONE_PATTERN}
            title={BD_PHONE_ERROR_MESSAGE}
            defaultValue={sanitizeBdPhoneInput(defaults.phone)}
            onInput={(e) => {
              e.currentTarget.value = sanitizeBdPhoneInput(e.currentTarget.value);
            }}
            placeholder={BD_PHONE_PLACEHOLDER}
            aria-required="true"
            className="mt-1 w-full rounded-xl border border-[#E8E3DC] bg-[#F8F6F2]/40 px-3.5 py-2.5 font-mono text-xs text-[#171717] focus:border-[#A83D42] focus:bg-white focus:outline-none"
          />
          {fe.contactPhone && <p className="mt-1 text-[11px] text-[#A83D42]">{fe.contactPhone}</p>}
        </div>

        <div>
          <label htmlFor="rp-wa" className="block text-xs font-medium text-[#242323]">
            WhatsApp Number (Optional)
          </label>
          <input
            id="rp-wa"
            name="contactWhatsapp"
            type="tel"
            inputMode="tel"
            maxLength={14}
            pattern={BD_PHONE_PATTERN}
            title={BD_PHONE_ERROR_MESSAGE}
            onInput={(e) => {
              e.currentTarget.value = sanitizeBdPhoneInput(e.currentTarget.value);
            }}
            placeholder={BD_PHONE_PLACEHOLDER}
            className="mt-1 w-full rounded-xl border border-[#E8E3DC] bg-[#F8F6F2]/40 px-3.5 py-2.5 font-mono text-xs text-[#171717] focus:border-[#A83D42] focus:bg-white focus:outline-none"
          />
          {fe.contactWhatsapp && (
            <p className="mt-1 text-[11px] text-[#A83D42]">{fe.contactWhatsapp}</p>
          )}
        </div>
      </div>

      <div>
        <label htmlFor="rp-notes" className="block text-xs font-medium text-[#242323]">
          Additional Customer Notes (Optional)
        </label>
        <textarea
          id="rp-notes"
          name="customerNotes"
          rows={2}
          placeholder="Preferred call window, accessories included, or pickup area notes (never share device passwords/PINs)."
          className="mt-1 w-full rounded-xl border border-[#E8E3DC] bg-[#F8F6F2]/40 px-3.5 py-2.5 text-xs text-[#171717] focus:border-[#A83D42] focus:bg-white focus:outline-none"
        />
      </div>

      <div>
        <label
          htmlFor="rp-photos"
          className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border border-dashed border-[#E8E3DC] bg-[#F8F6F2]/60 px-4 py-5 text-center transition-colors hover:border-[#A83D42]"
        >
          <Upload className="h-5 w-5 text-[#77736F]" aria-hidden="true" />
          <span className="mt-2 text-xs font-medium text-[#171717]">
            Attach Optional Device Photos (up to {REPAIR_PHOTO_MAX_COUNT})
          </span>
          <span className="mt-0.5 text-[11px] text-[#77736F]">
            JPEG, PNG, or WebP · Max 5 MB each · Stored privately for authorized staff review only
          </span>
          <input
            id="rp-photos"
            name="photos"
            type="file"
            multiple
            accept="image/jpeg,image/png,image/webp"
            onChange={(e) => {
              const files = Array.from(e.target.files ?? []).map((f) => f.name);
              setSelectedFiles(files);
            }}
            className="sr-only"
          />
        </label>
        {selectedFiles.length > 0 && (
          <p className="mt-2 text-[11px] text-[#2F4430]">
            Selected: {selectedFiles.join(', ')}
          </p>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E8E3DC] pt-5">
        <p className="text-[11px] text-[#77736F]">
          Never enter device unlock PINs, passwords, or private account credentials.
        </p>
        <button
          type="submit"
          disabled={pending}
          className="inline-flex items-center gap-2 rounded-full bg-[#A83D42] px-6 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#8E2F34] disabled:opacity-50"
        >
          {pending && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
          <span>{pending ? 'Submitting Booking...' : 'Submit Repair Booking'}</span>
        </button>
      </div>
    </form>
  );
}
