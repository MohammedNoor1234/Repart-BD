'use client';

import { useActionState, useState } from 'react';
import Link from 'next/link';
import { CheckCircle2, ImagePlus, Loader2, PackageSearch } from 'lucide-react';
import { FilterSelect } from '@/components/marketplace/FilterSelect';
import { StatusBanner } from '@/components/shared/StatusBanner';
import {
  BD_PHONE_ERROR_MESSAGE,
  BD_PHONE_PATTERN,
  BD_PHONE_PLACEHOLDER,
  sanitizeBdPhoneInput,
} from '@/lib/domain/validation';
import { submitPartRequestAction, type SupportActionState } from '@/lib/support/actions';

const INITIAL_STATE: SupportActionState = { status: 'idle' };

const PART_CATEGORIES = [
  'Displays & Panels',
  'Memory (RAM)',
  'Storage (SSD / HDD)',
  'Power & Adapters',
  'Cooling & Fans',
  'Batteries',
  'Motherboards & Donor Boards',
  'Networking & Accessories',
  'Other',
];

interface PartRequestFormProps {
  defaultName?: string;
  defaultPhone?: string;
  defaultEmail?: string;
  isAuthenticated: boolean;
  configured: boolean;
}

export function PartRequestForm({
  defaultName = '',
  defaultPhone = '',
  defaultEmail = '',
  isAuthenticated,
  configured,
}: PartRequestFormProps) {
  const [state, formAction, pending] = useActionState(submitPartRequestAction, INITIAL_STATE);
  const [refPreview, setRefPreview] = useState<string | null>(null);
  const fe = state.fieldErrors ?? {};

  if (state.status === 'success') {
    return (
      <div className="rounded-2xl border border-[#849B83]/45 bg-[#849B83]/10 p-6 text-center">
        <CheckCircle2 className="mx-auto h-7 w-7 text-[#2F4430]" aria-hidden="true" />
        <h2 className="mt-3 font-serif text-2xl text-[#171717]">Sourcing Request Logged</h2>
        <p className="mx-auto mt-1.5 max-w-md text-xs leading-relaxed text-[#2F4430]">
          {state.message}
        </p>
        {isAuthenticated && (
          <Link
            href="/dashboard?tab=requests"
            className="mt-4 inline-flex items-center rounded-full bg-[#171717] px-5 py-2 text-xs font-medium text-[#F8F6F2] hover:bg-[#A83D42]"
          >
            Track in Customer Dashboard
          </Link>
        )}
      </div>
    );
  }

  return (
    <form action={formAction} className="space-y-4">
      <StatusBanner state={state} radius="xl" />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="pr-name" className="block text-xs font-medium text-[#242323]">
            Part Name *
          </label>
          <input
            id="pr-name"
            name="partName"
            type="text"
            required
            placeholder="e.g., 14-inch 30-pin eDP FHD IPS Panel"
            className="mt-1.5 w-full rounded-xl border border-[#E8E3DC] bg-[#F8F6F2]/40 px-3.5 py-2.5 text-sm text-[#171717] focus:border-[#A83D42] focus:bg-white focus:outline-none"
          />
          {fe.partName && <p className="mt-1 text-[11px] text-[#A83D42]">{fe.partName}</p>}
        </div>

        <div>
          <label htmlFor="pr-cat" className="block text-xs font-medium text-[#242323]">
            Category *
          </label>
          <div className="mt-1.5">
            <FilterSelect
              id="pr-cat"
              name="categoryName"
              ariaLabel="Select part category"
              variant="field"
              defaultValue={PART_CATEGORIES[0]}
              options={PART_CATEGORIES.map((cat) => ({ value: cat, label: cat }))}
            />
          </div>
          {fe.categoryName && <p className="mt-1 text-[11px] text-[#A83D42]">{fe.categoryName}</p>}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="sm:col-span-2">
          <label htmlFor="pr-model" className="block text-xs font-medium text-[#242323]">
            Compatible Brand &amp; Model *
          </label>
          <input
            id="pr-model"
            name="brandModel"
            type="text"
            required
            placeholder="e.g., Lenovo ThinkPad T480 / Dell Latitude 5400"
            className="mt-1.5 w-full rounded-xl border border-[#E8E3DC] bg-[#F8F6F2]/40 px-3.5 py-2.5 text-sm text-[#171717] focus:border-[#A83D42] focus:bg-white focus:outline-none"
          />
          {fe.brandModel && <p className="mt-1 text-[11px] text-[#A83D42]">{fe.brandModel}</p>}
        </div>

        <div>
          <label htmlFor="pr-qty" className="block text-xs font-medium text-[#242323]">
            Quantity *
          </label>
          <input
            id="pr-qty"
            name="quantity"
            type="number"
            min={1}
            max={500}
            defaultValue={1}
            required
            className="mt-1.5 w-full rounded-xl border border-[#E8E3DC] bg-[#F8F6F2]/40 px-3.5 py-2.5 font-mono text-sm text-[#171717] focus:border-[#A83D42] focus:bg-white focus:outline-none"
          />
          {fe.quantity && <p className="mt-1 text-[11px] text-[#A83D42]">{fe.quantity}</p>}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="pr-spec" className="block text-xs font-medium text-[#242323]">
            Connector / Revision / Part Number
          </label>
          <input
            id="pr-spec"
            name="specification"
            type="text"
            placeholder="Optional FRU, pin count, wattage, speed..."
            className="mt-1.5 w-full rounded-xl border border-[#E8E3DC] bg-[#F8F6F2]/40 px-3.5 py-2.5 text-sm text-[#171717] focus:border-[#A83D42] focus:bg-white focus:outline-none"
          />
        </div>

        <div>
          <label htmlFor="pr-budget" className="block text-xs font-medium text-[#242323]">
            Max Budget (BDT, Optional)
          </label>
          <input
            id="pr-budget"
            name="maxBudgetBdt"
            type="number"
            min={0}
            step="1"
            placeholder="e.g., 4500"
            className="mt-1.5 w-full rounded-xl border border-[#E8E3DC] bg-[#F8F6F2]/40 px-3.5 py-2.5 font-mono text-sm text-[#171717] focus:border-[#A83D42] focus:bg-white focus:outline-none"
          />
          {fe.maxBudgetBdt && <p className="mt-1 text-[11px] text-[#A83D42]">{fe.maxBudgetBdt}</p>}
        </div>
      </div>

      <div>
        <label htmlFor="pr-notes" className="block text-xs font-medium text-[#242323]">
          Condition Preference / Notes
        </label>
        <textarea
          id="pr-notes"
          name="notes"
          rows={3}
          placeholder="Let us know if Grade B or donor condition is acceptable, urgency, or delivery city..."
          className="mt-1.5 w-full rounded-xl border border-[#E8E3DC] bg-[#F8F6F2]/40 px-3.5 py-2.5 text-sm text-[#171717] focus:border-[#A83D42] focus:bg-white focus:outline-none"
        />
      </div>

      {isAuthenticated && (
        <div className="rounded-xl border border-dashed border-[#D8D1C7] bg-[#F8F6F2]/45 p-3.5">
          <label
            htmlFor="pr-ref-image"
            className="flex cursor-pointer items-center gap-2 text-xs font-medium text-[#242323]"
          >
            <ImagePlus className="h-4 w-4 text-[#A83D42]" aria-hidden="true" />
            <span>Reference Photo (Optional · JPEG/PNG/WebP, max 5 MB)</span>
          </label>
          <input
            id="pr-ref-image"
            name="referenceImage"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={(e) => {
              if (refPreview) URL.revokeObjectURL(refPreview);
              const file = e.target.files?.[0];
              setRefPreview(file ? URL.createObjectURL(file) : null);
            }}
            className="mt-2 block w-full text-xs text-[#77736F] file:mr-3 file:rounded-full file:border-0 file:bg-[#171717] file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-[#F8F6F2] hover:file:bg-[#A83D42]"
          />
          {refPreview && (
            <div className="mt-2.5 h-20 w-20 overflow-hidden rounded-lg border border-[#E8E3DC] bg-white">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={refPreview} alt="Reference preview" className="h-full w-full object-cover" />
            </div>
          )}
        </div>
      )}

      <div className="border-t border-[#E8E3DC] pt-4">
        <p className="mb-3 font-mono text-[10px] uppercase tracking-[0.08em] text-[#77736F]">
          Contact Information
        </p>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <label htmlFor="pr-contact-name" className="block text-xs font-medium text-[#242323]">
              Name *
            </label>
            <input
              id="pr-contact-name"
              name="contactName"
              type="text"
              required
              defaultValue={defaultName}
              className="mt-1 w-full rounded-xl border border-[#E8E3DC] bg-[#F8F6F2]/40 px-3.5 py-2 text-xs text-[#171717] focus:border-[#A83D42] focus:bg-white focus:outline-none"
            />
            {fe.contactName && <p className="mt-1 text-[11px] text-[#A83D42]">{fe.contactName}</p>}
          </div>
          <div>
            <label htmlFor="pr-contact-phone" className="block text-xs font-medium text-[#242323]">
              BD Mobile *
            </label>
            <input
              id="pr-contact-phone"
              name="contactPhone"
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
              className="mt-1 w-full rounded-xl border border-[#E8E3DC] bg-[#F8F6F2]/40 px-3.5 py-2 text-xs text-[#171717] focus:border-[#A83D42] focus:bg-white focus:outline-none"
            />
            {fe.contactPhone && <p className="mt-1 text-[11px] text-[#A83D42]">{fe.contactPhone}</p>}
          </div>
          <div>
            <label htmlFor="pr-contact-email" className="block text-xs font-medium text-[#242323]">
              Email Address *
            </label>
            <input
              id="pr-contact-email"
              name="contactEmail"
              type="email"
              required
              autoComplete="email"
              defaultValue={defaultEmail}
              placeholder="you@example.com"
              className="mt-1 w-full rounded-xl border border-[#E8E3DC] bg-[#F8F6F2]/40 px-3.5 py-2 text-xs text-[#171717] focus:border-[#A83D42] focus:bg-white focus:outline-none"
            />
            {fe.contactEmail && <p className="mt-1 text-[11px] text-[#A83D42]">{fe.contactEmail}</p>}
          </div>
        </div>
      </div>

      <button
        type="submit"
        disabled={pending || !configured}
        className="inline-flex items-center gap-2 rounded-full bg-[#A83D42] px-6 py-2.5 text-xs font-medium text-white transition-colors hover:bg-[#8E2F34] disabled:opacity-50"
      >
        {pending ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
        ) : (
          <PackageSearch className="h-3.5 w-3.5" aria-hidden="true" />
        )}
        <span>{pending ? 'Submitting...' : 'Submit Part Request'}</span>
      </button>
    </form>
  );
}
