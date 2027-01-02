'use client';

import { useActionState } from 'react';
import Link from 'next/link';
import { CheckCircle2, Loader2, Store } from 'lucide-react';
import { FilterSelect } from '@/components/marketplace/FilterSelect';
import { StatusBanner } from '@/components/shared/StatusBanner';
import { submitSellerApplicationAction, type SellerActionState } from '@/lib/sellers/actions';
import { SELLER_BUSINESS_TYPES } from '@/lib/sellers/validation';
import {
  BD_PHONE_ERROR_MESSAGE,
  BD_PHONE_PATTERN,
  BD_PHONE_PLACEHOLDER,
  sanitizeBdPhoneInput,
} from '@/lib/domain/validation';

const INITIAL_STATE: SellerActionState = { status: 'idle' };

export function SellerApplicationForm({
  defaults,
}: {
  defaults: { contactPerson: string; phone: string };
}) {
  const [state, formAction, pending] = useActionState(
    submitSellerApplicationAction,
    INITIAL_STATE
  );
  const fe = state.fieldErrors ?? {};

  if (state.status === 'success') {
    return (
      <div className="rounded-3xl border border-[#849B83]/45 bg-white p-8 text-center sm:p-10">
        <CheckCircle2 className="mx-auto h-10 w-10 text-[#2F4430]" aria-hidden="true" />
        <h2 className="mt-3 font-serif text-3xl text-[#171717]">Application Received</h2>
        <p className="mx-auto mt-2 max-w-md text-xs text-[#77736F]">{state.message}</p>
        <Link
          href="/seller"
          className="mt-6 inline-flex rounded-full bg-[#171717] px-6 py-2.5 text-xs font-medium text-[#F8F6F2] hover:bg-[#A83D42]"
        >
          Open Seller Dashboard
        </Link>
      </div>
    );
  }

  return (
    <form
      action={formAction}
      noValidate
      className="space-y-5 rounded-3xl border border-[#E8E3DC] bg-white p-6 sm:p-8"
    >
      <h2 className="flex items-center gap-2 font-serif text-2xl text-[#171717]">
        <Store className="h-5 w-5 text-[#A83D42]" aria-hidden="true" />
        <span>Seller Onboarding Application</span>
      </h2>
      <p className="text-xs text-[#77736F]">
        Approved sellers can submit spare parts for administrator review. Private application data
        is never exposed to other customers. Default commission is set by admins upon approval.
      </p>

      <StatusBanner state={state} radius="xl" />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="sl-biz" className="block text-xs font-medium text-[#242323]">
            Business Name *
          </label>
          <input
            id="sl-biz"
            name="businessName"
            placeholder="e.g., Dhaka Tech Parts BD"
            className="mt-1 w-full rounded-xl border border-[#E8E3DC] bg-[#F8F6F2]/40 px-3.5 py-2.5 text-xs"
          />
          {fe.businessName && <p className="mt-1 text-[11px] text-[#A83D42]">{fe.businessName}</p>}
        </div>

        <div>
          <label htmlFor="sl-person" className="block text-xs font-medium text-[#242323]">
            Contact Person *
          </label>
          <input
            id="sl-person"
            name="contactPerson"
            defaultValue={defaults.contactPerson}
            className="mt-1 w-full rounded-xl border border-[#E8E3DC] bg-[#F8F6F2]/40 px-3.5 py-2.5 text-xs"
          />
          {fe.contactPerson && <p className="mt-1 text-[11px] text-[#A83D42]">{fe.contactPerson}</p>}
        </div>

        <div>
          <label htmlFor="sl-phone" className="block text-xs font-medium text-[#242323]">
            Bangladeshi Phone *
          </label>
          <input
            id="sl-phone"
            name="phone"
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
            className="mt-1 w-full rounded-xl border border-[#E8E3DC] bg-[#F8F6F2]/40 px-3.5 py-2.5 font-mono text-xs"
          />
          {fe.phone && <p className="mt-1 text-[11px] text-[#A83D42]">{fe.phone}</p>}
        </div>

        <div>
          <label htmlFor="sl-type" className="block text-xs font-medium text-[#242323]">
            Business Type *
          </label>
          <div className="mt-1">
            <FilterSelect
              id="sl-type"
              name="businessType"
              ariaLabel="Select seller business type"
              variant="field"
              defaultValue="retail_shop"
              options={SELLER_BUSINESS_TYPES.map((t) => ({ value: t.value, label: t.label }))}
            />
          </div>
        </div>

        <div className="sm:col-span-2">
          <label htmlFor="sl-addr" className="block text-xs font-medium text-[#242323]">
            Complete Business Address *
          </label>
          <input
            id="sl-addr"
            name="businessAddress"
            placeholder="Market / Shop no., Road, Area, District"
            className="mt-1 w-full rounded-xl border border-[#E8E3DC] bg-[#F8F6F2]/40 px-3.5 py-2.5 text-xs"
          />
          {fe.businessAddress && (
            <p className="mt-1 text-[11px] text-[#A83D42]">{fe.businessAddress}</p>
          )}
        </div>
      </div>

      <button
        type="submit"
        disabled={pending}
        className="inline-flex items-center gap-2 rounded-full bg-[#A83D42] px-6 py-2.5 text-xs font-semibold text-white hover:bg-[#8E2F34] disabled:opacity-50"
      >
        {pending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
        <span>{pending ? 'Submitting...' : 'Submit Seller Application'}</span>
      </button>
    </form>
  );
}
