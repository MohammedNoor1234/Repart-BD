'use client';

import { useActionState, useState } from 'react';
import Link from 'next/link';
import { AlertCircle, ArrowRight, CheckCircle2, Loader2, ShieldCheck } from 'lucide-react';
import { FilterSelect } from '@/components/marketplace/FilterSelect';
import {
  submitPartnerApplicationAction,
  type PartnerActionState,
} from '@/lib/partners/actions';
import { PARTNER_SERVICE_OPTIONS } from '@/lib/partners/validation';
import {
  BD_PHONE_ERROR_MESSAGE,
  BD_PHONE_PATTERN,
  BD_PHONE_PLACEHOLDER,
  sanitizeBdPhoneInput,
} from '@/lib/domain/validation';

interface Props {
  defaultName?: string;
  defaultPhone?: string;
  defaultEmail?: string;
}

const INITIAL_STATE: PartnerActionState = { status: 'idle' };

export function PartnerApplicationForm({
  defaultName = '',
  defaultPhone = '',
  defaultEmail = '',
}: Props) {
  const [state, formAction, pending] = useActionState(
    submitPartnerApplicationAction,
    INITIAL_STATE
  );
  const [selected, setSelected] = useState<string[]>(['Laptop & Notebook Repair']);

  const toggleService = (service: string) => {
    setSelected((prev) =>
      prev.includes(service) ? prev.filter((s) => s !== service) : [...prev, service]
    );
  };

  if (state.status === 'success' && state.applicationId) {
    return (
      <div className="rounded-3xl border border-[#849B83]/45 bg-white p-8 sm:p-10">
        <div className="inline-flex items-center gap-2 rounded-full bg-[#849B83]/18 px-3 py-1 font-mono text-[10.5px] uppercase tracking-[0.08em] text-[#2F4430]">
          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Application Received</span>
        </div>
        <h3 className="mt-4 font-serif text-3xl text-[#171717]">
          Thank you for applying to <span className="italic">RePart BD</span>
        </h3>
        <p className="mt-2 text-sm leading-relaxed text-[#77736F]">{state.message}</p>
        <p className="mt-4 rounded-xl border border-[#E8E3DC] bg-[#F8F6F2] px-4 py-2.5 font-mono text-[11px] text-[#242323]">
          Reference ID: {state.applicationId.slice(0, 8).toUpperCase()}
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link
            href="/parts"
            className="inline-flex items-center gap-2 rounded-full bg-[#171717] px-5 py-2.5 text-xs font-medium text-[#F8F6F2] hover:bg-[#A83D42]"
          >
            <span>Browse Spare Parts</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
          <Link
            href="/"
            className="rounded-full border border-[#E8E3DC] px-5 py-2.5 text-xs font-medium text-[#171717]"
          >
            Return Home
          </Link>
        </div>
      </div>
    );
  }

  return (
    <form
      action={formAction}
      className="space-y-5 rounded-3xl border border-[#E8E3DC] bg-white p-6 sm:p-9"
    >
      <div>
        <span className="font-mono text-[10.5px] uppercase tracking-[0.12em] text-[#A83D42]">
          Application Form
        </span>
        <h2 className="mt-1 font-serif text-3xl text-[#171717]">Register your repair business</h2>
        <p className="mt-1 text-xs text-[#77736F]">
          Applications are manually reviewed by our Dhaka team. No automated wholesale tier approval is implied.
        </p>
      </div>

      {state.status === 'error' && state.message && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-2xl border border-[#A83D42]/35 bg-[#A83D42]/[0.06] p-3.5 text-xs text-[#8E2F34]"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <div>
            <p className="font-medium">{state.message}</p>
            {state.fieldErrors && (
              <ul className="mt-1 list-disc pl-4">
                {Object.entries(state.fieldErrors).map(([k, v]) => (
                  <li key={k}>{v}</li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="pa-bname" className="block text-xs font-medium text-[#242323]">
            Business / Shop Name *
          </label>
          <input
            id="pa-bname"
            name="businessName"
            required
            placeholder="e.g., Mirpur Fix Lab"
            className="mt-1.5 w-full rounded-xl border border-[#E8E3DC] bg-[#F8F6F2]/40 px-3.5 py-2.5 text-sm text-[#171717] focus:border-[#A83D42] focus:bg-white focus:outline-none"
          />
        </div>

        <div>
          <label htmlFor="pa-contact" className="block text-xs font-medium text-[#242323]">
            Contact Person *
          </label>
          <input
            id="pa-contact"
            name="contactPerson"
            required
            defaultValue={defaultName}
            placeholder="Owner or lead technician"
            className="mt-1.5 w-full rounded-xl border border-[#E8E3DC] bg-[#F8F6F2]/40 px-3.5 py-2.5 text-sm text-[#171717] focus:border-[#A83D42] focus:bg-white focus:outline-none"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="pa-phone" className="block text-xs font-medium text-[#242323]">
            Phone Number (BD) *
          </label>
          <input
            id="pa-phone"
            name="phone"
            type="tel"
            inputMode="tel"
            required
            maxLength={14}
            pattern={BD_PHONE_PATTERN}
            title={BD_PHONE_ERROR_MESSAGE}
            defaultValue={sanitizeBdPhoneInput(defaultPhone)}
            onInput={(e) => {
              e.currentTarget.value = sanitizeBdPhoneInput(e.currentTarget.value);
            }}
            placeholder={BD_PHONE_PLACEHOLDER}
            className="mt-1.5 w-full rounded-xl border border-[#E8E3DC] bg-[#F8F6F2]/40 px-3.5 py-2.5 text-sm text-[#171717] focus:border-[#A83D42] focus:bg-white focus:outline-none"
          />
        </div>

        <div>
          <label htmlFor="pa-email" className="block text-xs font-medium text-[#242323]">
            Business Email *
          </label>
          <input
            id="pa-email"
            name="email"
            type="email"
            required
            autoComplete="email"
            defaultValue={defaultEmail}
            placeholder="shop@example.com"
            className="mt-1.5 w-full rounded-xl border border-[#E8E3DC] bg-[#F8F6F2]/40 px-3.5 py-2.5 text-sm text-[#171717] focus:border-[#A83D42] focus:bg-white focus:outline-none"
          />
        </div>
      </div>

      <div>
        <label htmlFor="pa-location" className="block text-xs font-medium text-[#242323]">
          Business Address / City *
        </label>
        <input
          id="pa-location"
          name="location"
          required
          placeholder="Market/Shop address, Thana, District"
          className="mt-1.5 w-full rounded-xl border border-[#E8E3DC] bg-[#F8F6F2]/40 px-3.5 py-2.5 text-sm text-[#171717] focus:border-[#A83D42] focus:bg-white focus:outline-none"
        />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="pa-type" className="block text-xs font-medium text-[#242323]">
            Business Type
          </label>
          <div className="mt-1.5">
            <FilterSelect
              id="pa-type"
              name="businessType"
              ariaLabel="Select business type"
              variant="field"
              defaultValue="Independent Repair Shop"
              options={[
                { value: 'Independent Repair Shop', label: 'Independent Repair Shop' },
                { value: 'Micro-Soldering Lab', label: 'Micro-Soldering Lab' },
                { value: 'Refurbishment / Reseller', label: 'Refurbishment / Reseller' },
                { value: 'Corporate IT Maintenance', label: 'Corporate IT Maintenance' },
                { value: 'University / Electronics Lab', label: 'University / Electronics Lab' },
              ]}
            />
          </div>
        </div>

        <div>
          <label htmlFor="pa-demand" className="block text-xs font-medium text-[#242323]">
            Estimated Monthly Demand
          </label>
          <input
            id="pa-demand"
            name="estimatedMonthlyDemand"
            placeholder="e.g., 10–25 spare parts / month"
            className="mt-1.5 w-full rounded-xl border border-[#E8E3DC] bg-[#F8F6F2]/40 px-3.5 py-2.5 text-sm text-[#171717] focus:border-[#A83D42] focus:bg-white focus:outline-none"
          />
        </div>
      </div>

      <div>
        <span className="block text-xs font-medium text-[#242323]">
          Services Offered / Repair Categories *
        </span>
        <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
          {PARTNER_SERVICE_OPTIONS.map((service) => {
            const active = selected.includes(service);
            return (
              <label
                key={service}
                className={`flex cursor-pointer items-center gap-2.5 rounded-xl border px-3.5 py-2.5 text-xs transition-colors ${
                  active
                    ? 'border-[#A83D42] bg-[#A83D42]/[0.06] text-[#171717]'
                    : 'border-[#E8E3DC] bg-white text-[#77736F] hover:text-[#171717]'
                }`}
              >
                <input
                  type="checkbox"
                  name="repairCategories"
                  value={service}
                  checked={active}
                  onChange={() => toggleService(service)}
                  className="h-3.5 w-3.5 accent-[#A83D42]"
                />
                <span>{service}</span>
              </label>
            );
          })}
        </div>
      </div>

      <div>
        <label htmlFor="pa-info" className="block text-xs font-medium text-[#242323]">
          Additional Business Details
        </label>
        <textarea
          id="pa-info"
          name="additionalInfo"
          rows={3}
          placeholder="Brands you service most often, donor-board needs, trade license availability, or questions..."
          className="mt-1.5 w-full rounded-xl border border-[#E8E3DC] bg-[#F8F6F2]/40 px-3.5 py-2.5 text-sm text-[#171717] focus:border-[#A83D42] focus:bg-white focus:outline-none"
        />
      </div>

      <label className="flex items-start gap-2.5 rounded-2xl border border-[#E8E3DC] bg-[#F8F6F2]/70 p-4 text-xs text-[#242323]">
        <input
          type="checkbox"
          name="contactConsent"
          required
          className="mt-0.5 h-4 w-4 accent-[#A83D42]"
        />
        <span>
          I consent to RePart BD contacting our business regarding partnership review and wholesale part availability.
        </span>
      </label>

      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        <span className="flex items-center gap-1.5 text-[11px] text-[#77736F]">
          <ShieldCheck className="h-3.5 w-3.5 text-[#849B83]" />
          Saved directly to <code className="font-mono">partner_applications</code>
        </span>
        <button
          type="submit"
          disabled={pending}
          className="inline-flex items-center gap-2 rounded-full bg-[#A83D42] px-7 py-3 text-xs font-medium text-white hover:bg-[#8E2F34] disabled:opacity-50"
        >
          {pending ? (
            <>
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              <span>Submitting...</span>
            </>
          ) : (
            <>
              <span>Submit Application</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </>
          )}
        </button>
      </div>
    </form>
  );
}
