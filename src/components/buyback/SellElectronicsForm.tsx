'use client';

import { useActionState, useRef, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ImagePlus,
  Loader2,
  ShieldAlert,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { FilterSelect } from '@/components/marketplace/FilterSelect';
import { submitBuybackAction, type BuybackActionState } from '@/lib/buyback/actions';
import { formatBdt } from '@/lib/domain/pricing';
import {
  BD_PHONE_ERROR_MESSAGE,
  BD_PHONE_PATTERN,
  BD_PHONE_PLACEHOLDER,
  bdPhoneRegex,
  sanitizeBdPhoneInput,
} from '@/lib/domain/validation';
import type { BuybackFormOptions } from '@/lib/buyback/queries';

interface StepValidationIssue {
  step: number;
  fieldId: string;
  message: string;
}

interface SellElectronicsFormProps {
  options: BuybackFormOptions;
}

const INITIAL_STATE: BuybackActionState = { status: 'idle' };

const STEPS = [
  { num: 1, label: 'Device' },
  { num: 2, label: 'Condition & Photos' },
  { num: 3, label: 'Collection & Policy' },
  { num: 4, label: 'Review & Submit' },
];

export function SellElectronicsForm({ options }: SellElectronicsFormProps) {
  const [step, setStep] = useState(1);
  const [state, formAction, pending] = useActionState(submitBuybackAction, INITIAL_STATE);

  // Controlled state strictly for UX previews & review step (real validation runs on server)
  const [categoryId, setCategoryId] = useState(options.categories[0]?.id ?? '');
  const [brandId, setBrandId] = useState('');
  const [brandName, setBrandName] = useState('');
  const [modelName, setModelName] = useState('');
  const [approximateAge, setApproximateAge] = useState('');
  const [conditionSummary, setConditionSummary] = useState('');
  const [faultDescription, setFaultDescription] = useState('');
  const [powersOn, setPowersOn] = useState<'true' | 'false'>('false');
  const [accessoriesIncluded, setAccessoriesIncluded] = useState('');
  const [missingParts, setMissingParts] = useState('');
  const [expectedPriceBdt, setExpectedPriceBdt] = useState('');
  const [pickupPreference, setPickupPreference] = useState<'pickup' | 'dropoff' | 'courier'>('pickup');
  const [contactName, setContactName] = useState(options.profileDefaults.fullName);
  const [contactPhone, setContactPhone] = useState(options.profileDefaults.phone);
  const [contactEmail, setContactEmail] = useState(options.profileDefaults.email);
  const [collectionAddress, setCollectionAddress] = useState(options.savedAddresses[0]?.formatted ?? '');
  const [ownershipConfirmed, setOwnershipConfirmed] = useState(false);
  const [policyAccepted, setPolicyAccepted] = useState(false);
  const [dataWipeAcknowledged, setDataWipeAcknowledged] = useState(false);

  const [previews, setPreviews] = useState<{ name: string; size: number; url: string }[]>([]);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [stepErrors, setStepErrors] = useState<StepValidationIssue[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const validateStep = (targetStep: number): StepValidationIssue[] => {
    const issues: StepValidationIssue[] = [];
    if (targetStep === 1) {
      if (!categoryId.trim()) {
        issues.push({ step: 1, fieldId: 'bb-category', message: 'Please select a device category.' });
      }
      if (brandName.trim().length < 2) {
        issues.push({ step: 1, fieldId: 'bb-brand-name', message: 'Brand name is required (min 2 characters).' });
      }
      if (modelName.trim().length < 2) {
        issues.push({ step: 1, fieldId: 'bb-model-name', message: 'Device model is required (min 2 characters).' });
      }
    } else if (targetStep === 2) {
      if (conditionSummary.trim().length < 5) {
        issues.push({
          step: 2,
          fieldId: 'bb-condition',
          message: 'Describe overall physical condition (min 5 characters).',
        });
      }
      if (faultDescription.trim().length < 10) {
        issues.push({
          step: 2,
          fieldId: 'bb-faults',
          message: 'Describe faults or damage clearly (min 10 characters).',
        });
      }
      if (photoError) {
        issues.push({ step: 2, fieldId: 'bb-photos', message: photoError });
      }
    } else if (targetStep === 3) {
      if (contactName.trim().length < 2) {
        issues.push({ step: 3, fieldId: 'bb-cname', message: 'Contact name is required (min 2 characters).' });
      }
      if (!bdPhoneRegex.test(contactPhone.trim())) {
        issues.push({
          step: 3,
          fieldId: 'bb-cphone',
          message: BD_PHONE_ERROR_MESSAGE,
        });
      }
      if (!contactEmail.trim()) {
        issues.push({ step: 3, fieldId: 'bb-cemail', message: 'Email address is required.' });
      } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail.trim())) {
        issues.push({ step: 3, fieldId: 'bb-cemail', message: 'Enter a valid email address.' });
      }
      if (collectionAddress.trim().length < 8) {
        issues.push({
          step: 3,
          fieldId: 'bb-address',
          message: 'Provide a complete collection or return address (min 8 characters).',
        });
      }
      if (!ownershipConfirmed) {
        issues.push({
          step: 3,
          fieldId: 'bb-ownership',
          message: 'You must confirm lawful ownership of the device.',
        });
      }
      if (!policyAccepted) {
        issues.push({
          step: 3,
          fieldId: 'bb-policy',
          message: 'You must accept the inspection and return-shipping policy.',
        });
      }
      if (!dataWipeAcknowledged) {
        issues.push({
          step: 3,
          fieldId: 'bb-wipe',
          message: 'Please acknowledge the data-wipe and personal-data warning.',
        });
      }
    }
    return issues;
  };

  const focusFieldAfterStepSwitch = (fieldId: string) => {
    window.requestAnimationFrame(() => {
      const el = document.getElementById(fieldId);
      if (el instanceof HTMLElement) {
        el.focus({ preventScroll: false });
      }
    });
  };

  const handleContinue = () => {
    const issues = validateStep(step);
    if (issues.length > 0) {
      setStepErrors(issues);
      focusFieldAfterStepSwitch(issues[0].fieldId);
      return;
    }
    setStepErrors([]);
    setStep((s) => Math.min(4, s + 1));
  };

  const handleFormSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    const allIssues = [...validateStep(1), ...validateStep(2), ...validateStep(3)];
    if (allIssues.length > 0) {
      e.preventDefault();
      const first = allIssues[0];
      setStepErrors(allIssues);
      setStep(first.step);
      focusFieldAfterStepSwitch(first.fieldId);
      return;
    }
    setStepErrors([]);
  };

  const filteredModels = options.models.filter(
    (m) => (!brandId || m.brandId === brandId) && (!categoryId || m.categoryId === categoryId)
  );

  const selectedCategoryName = options.categories.find((c) => c.id === categoryId)?.name ?? '—';

  const handleFilesChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setPhotoError(null);
    const files = Array.from(e.target.files ?? []);
    if (files.length > 5) {
      setPhotoError('Please select at most 5 photographs.');
      if (fileInputRef.current) fileInputRef.current.value = '';
      setPreviews([]);
      return;
    }
    for (const f of files) {
      if (!['image/jpeg', 'image/png', 'image/webp'].includes(f.type)) {
        setPhotoError(`"${f.name}" must be JPEG, PNG, or WebP.`);
        if (fileInputRef.current) fileInputRef.current.value = '';
        setPreviews([]);
        return;
      }
      if (f.size > 5 * 1024 * 1024) {
        setPhotoError(`"${f.name}" exceeds the 5 MB limit.`);
        if (fileInputRef.current) fileInputRef.current.value = '';
        setPreviews([]);
        return;
      }
    }
    setPreviews(
      files.map((f) => ({
        name: f.name,
        size: f.size,
        url: URL.createObjectURL(f),
      }))
    );
  };

  const clearPhotos = () => {
    previews.forEach((p) => URL.revokeObjectURL(p.url));
    setPreviews([]);
    setPhotoError(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  // Genuine server-confirmed submission view
  if (state.status === 'success' && state.referenceCode) {
    return (
      <div className="rounded-3xl border border-[#849B83]/45 bg-white p-8 sm:p-10">
        <div className="inline-flex items-center gap-2 rounded-full bg-[#849B83]/18 px-3.5 py-1 font-mono text-[10.5px] font-medium uppercase tracking-[0.08em] text-[#2F4430]">
          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Submission Saved to Database</span>
        </div>

        <h2 className="mt-4 font-serif text-4xl text-[#171717]">
          Buyback request <span className="italic text-[#A83D42]">received</span>
        </h2>
        <p className="mt-2 text-sm text-[#77736F]">{state.message}</p>

        <div className="mt-6 rounded-2xl border border-[#E8E3DC] bg-[#F8F6F2] p-5">
          <span className="block font-mono text-[10px] uppercase tracking-[0.1em] text-[#77736F]">
            Your Tracking Reference
          </span>
          <span className="mt-1 block font-mono text-2xl font-semibold tracking-tight text-[#171717]">
            {state.referenceCode}
          </span>
          <p className="mt-2 text-xs text-[#77736F]">
            Device: <strong className="text-[#171717]">{brandName} {modelName}</strong> · Current status: <strong className="text-[#171717]">Submitted</strong>
          </p>
        </div>

        <div className="mt-7 flex flex-wrap gap-3">
          <Link
            href={`/track-request?ref=${encodeURIComponent(state.referenceCode)}`}
            className="inline-flex items-center gap-2 rounded-full bg-[#171717] px-6 py-3 text-xs font-medium text-[#F8F6F2] hover:bg-[#A83D42]"
          >
            <span>Track Request Status</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
          <Link
            href="/dashboard"
            className="inline-flex items-center rounded-full border border-[#E8E3DC] bg-white px-5 py-3 text-xs font-medium text-[#171717] hover:bg-[#F8F6F2]"
          >
            Open Dashboard
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Stepper */}
      <div className="glass-panel flex flex-wrap items-center justify-between gap-2 rounded-2xl p-2">
        {STEPS.map((s) => {
          const active = step === s.num;
          const done = step > s.num;
          return (
            <button
              key={s.num}
              type="button"
              onClick={() => setStep(s.num)}
              className={`flex flex-1 items-center justify-center gap-2 rounded-xl px-3 py-2 text-xs font-medium transition-colors ${
                active
                  ? 'bg-[#171717] text-[#F8F6F2]'
                  : done
                    ? 'bg-[#849B83]/18 text-[#2F4430]'
                    : 'text-[#77736F] hover:bg-white'
              }`}
            >
              <span className="font-mono text-[10.5px]">0{s.num}</span>
              <span className="hidden sm:inline">{s.label}</span>
            </button>
          );
        })}
      </div>

      {/* Form (noValidate prevents browser crashes on hidden inactive steps; all steps validate client- and server-side) */}
      <form
        action={formAction}
        noValidate
        onSubmit={handleFormSubmit}
        className="rounded-3xl border border-[#E8E3DC] bg-white p-6 sm:p-8 space-y-6"
      >
        {stepErrors.length > 0 && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-2xl border border-[#A83D42]/35 bg-[#A83D42]/[0.06] p-4 text-xs text-[#8E2F34]"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <div>
              <p className="font-medium">Please complete the highlighted fields before continuing:</p>
              <ul className="mt-1.5 list-disc space-y-0.5 pl-4">
                {stepErrors.map((issue) => (
                  <li key={`${issue.step}-${issue.fieldId}`}>
                    <button
                      type="button"
                      onClick={() => {
                        setStep(issue.step);
                        focusFieldAfterStepSwitch(issue.fieldId);
                      }}
                      className="text-left underline decoration-[#A83D42]/45 underline-offset-2 hover:text-[#171717]"
                    >
                      Step {issue.step}: {issue.message}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}

        {state.status === 'error' && state.message && (
          <div className="flex items-start gap-2.5 rounded-2xl border border-[#A83D42]/35 bg-[#A83D42]/[0.06] p-4 text-xs text-[#8E2F34]">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <div>
              <p className="font-medium">{state.message}</p>
              {state.fieldErrors && (
                <ul className="mt-1.5 list-disc space-y-0.5 pl-4">
                  {Object.entries(state.fieldErrors).map(([k, v]) => (
                    <li key={k}>{v}</li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}

        {/* STEP 1: DEVICE */}
        <div className={step === 1 ? 'space-y-5' : 'hidden'}>
          <div>
            <h2 className="font-serif text-3xl text-[#171717]">1. Identify your device</h2>
            <p className="mt-1 text-xs text-[#77736F]">
              Select the category, brand, and model so our technicians can evaluate recovery value accurately.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="bb-category" className="block text-xs font-medium text-[#242323]">
                Device Category *
              </label>
              <div className="mt-1.5">
                <FilterSelect
                  id="bb-category"
                  name="categoryId"
                  ariaLabel="Select device category"
                  variant="field"
                  value={categoryId}
                  onChangeValue={setCategoryId}
                  options={options.categories.map((c) => ({ value: c.id, label: c.name }))}
                />
              </div>
            </div>

            <div>
              <label htmlFor="bb-brand-select" className="block text-xs font-medium text-[#242323]">
                Select Brand (or type below)
              </label>
              <div className="mt-1.5">
                <FilterSelect
                  id="bb-brand-select"
                  name="brandId"
                  ariaLabel="Select device brand"
                  variant="field"
                  value={brandId}
                  onChangeValue={(id) => {
                    setBrandId(id);
                    const found = options.brands.find((b) => b.id === id);
                    if (found) setBrandName(found.name);
                  }}
                  options={[
                    { value: '', label: 'Other / Custom Brand' },
                    ...options.brands.map((b) => ({ value: b.id, label: b.name })),
                  ]}
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="bb-brand-name" className="block text-xs font-medium text-[#242323]">
                Brand Name *
              </label>
              <input
                id="bb-brand-name"
                name="brandName"
                type="text"
                aria-required="true"
                value={brandName}
                onChange={(e) => setBrandName(e.target.value)}
                placeholder="e.g., Dell, Samsung, Xiaomi"
                className="mt-1.5 w-full rounded-xl border border-[#E8E3DC] bg-[#F8F6F2]/40 px-3.5 py-2.5 text-sm text-[#171717] focus:border-[#A83D42] focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="bb-model-name" className="block text-xs font-medium text-[#242323]">
                Device Model *
              </label>
              <input
                id="bb-model-name"
                name="modelName"
                type="text"
                list="bb-known-models"
                aria-required="true"
                value={modelName}
                onChange={(e) => setModelName(e.target.value)}
                placeholder="Select or enter custom model"
                className="mt-1.5 w-full rounded-xl border border-[#E8E3DC] bg-[#F8F6F2]/40 px-3.5 py-2.5 text-sm text-[#171717] focus:border-[#A83D42] focus:bg-white focus:outline-none"
              />
              {filteredModels.length > 0 && (
                <datalist id="bb-known-models">
                  {filteredModels.map((m) => (
                    <option key={m.id} value={m.name} />
                  ))}
                </datalist>
              )}
            </div>
          </div>

          <div className="max-w-xs">
            <label htmlFor="bb-age" className="block text-xs font-medium text-[#242323]">
              Approximate Age <span className="font-normal text-[#77736F]">(Optional)</span>
            </label>
            <input
              id="bb-age"
              name="approximateAge"
              type="text"
              value={approximateAge}
              onChange={(e) => setApproximateAge(e.target.value)}
              placeholder="e.g., 3 years"
              className="mt-1.5 w-full rounded-xl border border-[#E8E3DC] bg-[#F8F6F2]/40 px-3.5 py-2.5 text-sm text-[#171717] focus:border-[#A83D42] focus:bg-white focus:outline-none"
            />
          </div>
        </div>

        {/* STEP 2: CONDITION & PHOTOS */}
        <div className={step === 2 ? 'space-y-5' : 'hidden'}>
          <div>
            <h2 className="font-serif text-3xl text-[#171717]">2. Condition, faults &amp; photos</h2>
            <p className="mt-1 text-xs text-[#77736F]">
              Be honest about faults and damage so our initial estimate stays close to the final post-inspection offer.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="bb-condition" className="block text-xs font-medium text-[#242323]">
                Overall Physical Condition *
              </label>
              <input
                id="bb-condition"
                name="conditionSummary"
                type="text"
                aria-required="true"
                value={conditionSummary}
                onChange={(e) => setConditionSummary(e.target.value)}
                placeholder="e.g., Cracked left hinge, clean screen"
                className="mt-1.5 w-full rounded-xl border border-[#E8E3DC] bg-[#F8F6F2]/40 px-3.5 py-2.5 text-sm text-[#171717] focus:border-[#A83D42] focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <span className="block text-xs font-medium text-[#242323]">Does the device power on? *</span>
              <input type="hidden" name="powersOn" value={powersOn} />
              <div className="mt-1.5 grid grid-cols-2 gap-2">
                {(['true', 'false'] as const).map((val) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => setPowersOn(val)}
                    className={`rounded-xl border px-3 py-2.5 text-xs font-medium transition-colors ${
                      powersOn === val
                        ? val === 'true'
                          ? 'border-[#849B83] bg-[#849B83]/18 text-[#2F4430]'
                          : 'border-[#A83D42] bg-[#A83D42]/12 text-[#8E2F34]'
                        : 'border-[#E8E3DC] bg-white text-[#77736F]'
                    }`}
                  >
                    {val === 'true' ? 'Yes, powers on' : 'No / Dead'}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div>
            <label htmlFor="bb-faults" className="block text-xs font-medium text-[#242323]">
              Detailed Faults &amp; Damage *
            </label>
            <textarea
              id="bb-faults"
              name="faultDescription"
              rows={4}
              aria-required="true"
              value={faultDescription}
              onChange={(e) => setFaultDescription(e.target.value)}
              placeholder="Describe screen issues, liquid damage, battery swelling, dead ports, BIOS/motherboard faults, etc."
              className="mt-1.5 w-full rounded-xl border border-[#E8E3DC] bg-[#F8F6F2]/40 px-3.5 py-2.5 text-sm text-[#171717] focus:border-[#A83D42] focus:bg-white focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label htmlFor="bb-accessories" className="block text-xs font-medium text-[#242323]">
                Accessories Included
              </label>
              <input
                id="bb-accessories"
                name="accessoriesIncluded"
                type="text"
                value={accessoriesIncluded}
                onChange={(e) => setAccessoriesIncluded(e.target.value)}
                placeholder="Original charger, box"
                className="mt-1.5 w-full rounded-xl border border-[#E8E3DC] bg-[#F8F6F2]/40 px-3.5 py-2 text-sm text-[#171717] focus:border-[#A83D42] focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="bb-missing" className="block text-xs font-medium text-[#242323]">
                Missing Parts
              </label>
              <input
                id="bb-missing"
                name="missingParts"
                type="text"
                value={missingParts}
                onChange={(e) => setMissingParts(e.target.value)}
                placeholder="e.g., SSD removed, no battery"
                className="mt-1.5 w-full rounded-xl border border-[#E8E3DC] bg-[#F8F6F2]/40 px-3.5 py-2 text-sm text-[#171717] focus:border-[#A83D42] focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="bb-price" className="block text-xs font-medium text-[#242323]">
                Expected Price (BDT)
              </label>
              <input
                id="bb-price"
                name="expectedPriceBdt"
                type="number"
                min={0}
                max={500000}
                step="1"
                value={expectedPriceBdt}
                onChange={(e) => setExpectedPriceBdt(e.target.value)}
                placeholder="Optional estimate"
                className="mt-1.5 w-full rounded-xl border border-[#E8E3DC] bg-[#F8F6F2]/40 px-3.5 py-2 text-sm text-[#171717] focus:border-[#A83D42] focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          {/* Private photo upload */}
          <div className="rounded-2xl border border-dashed border-[#A83D42]/35 bg-[#F8F6F2]/70 p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="flex items-center gap-2 text-xs font-semibold text-[#171717]">
                  <ImagePlus className="h-4 w-4 text-[#A83D42]" aria-hidden="true" />
                  <span>Upload Device Photos (Private Storage)</span>
                </p>
                <p className="mt-0.5 text-[11px] text-[#77736F]">
                  Up to 5 images · JPEG, PNG, or WebP · Max 5 MB each · Accessible only to you and verified staff.
                </p>
              </div>
              {previews.length > 0 && (
                <button
                  type="button"
                  onClick={clearPhotos}
                  className="inline-flex items-center gap-1 rounded-full border border-[#E8E3DC] bg-white px-3 py-1 text-[11px] text-[#77736F] hover:text-[#A83D42]"
                >
                  <Trash2 className="h-3 w-3" /> Clear
                </button>
              )}
            </div>

            <input
              ref={fileInputRef}
              id="bb-photos"
              name="photos"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              multiple
              onChange={handleFilesChange}
              className="mt-3 block w-full text-xs text-[#77736F] file:mr-4 file:rounded-full file:border-0 file:bg-[#171717] file:px-4 file:py-1.5 file:text-xs file:font-medium file:text-[#F8F6F2] hover:file:bg-[#A83D42]"
            />

            {photoError && <p className="mt-2 text-xs text-[#A83D42]">{photoError}</p>}

            {previews.length > 0 && (
              <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-5">
                {previews.map((p) => (
                  <div key={p.url} className="overflow-hidden rounded-xl border border-[#E8E3DC] bg-white">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={p.url} alt={p.name} className="h-20 w-full object-cover" />
                    <p className="truncate px-2 py-1 font-mono text-[9.5px] text-[#77736F]">
                      {(p.size / 1024).toFixed(0)} KB
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* STEP 3: COLLECTION, WARNING & CONSENT */}
        <div className={step === 3 ? 'space-y-5' : 'hidden'}>
          <div>
            <h2 className="font-serif text-3xl text-[#171717]">3. Collection &amp; safety confirmations</h2>
            <p className="mt-1 text-xs text-[#77736F]">
              Choose how to send your device and review mandatory ownership &amp; data-hygiene requirements.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
            {(
              [
                { value: 'pickup', title: 'Pickup (Dhaka)', sub: 'Collector pickup scheduled manually' },
                { value: 'dropoff', title: 'Hub Drop-off', sub: 'Mirpur-10 Dhaka recovery hub' },
                { value: 'courier', title: 'Courier', sub: 'Nationwide parcel dispatch' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setPickupPreference(opt.value)}
                className={`rounded-2xl border p-4 text-left transition-colors ${
                  pickupPreference === opt.value
                    ? 'border-[#A83D42] bg-[#A83D42]/[0.06]'
                    : 'border-[#E8E3DC] bg-white hover:border-[#171717]/30'
                }`}
              >
                <span className="block text-sm font-semibold text-[#171717]">{opt.title}</span>
                <span className="mt-0.5 block text-[11px] text-[#77736F]">{opt.sub}</span>
              </button>
            ))}
          </div>
          <input type="hidden" name="pickupPreference" value={pickupPreference} />

          {options.savedAddresses.length > 0 && (
            <div className="rounded-xl border border-[#E8E3DC] bg-[#F8F6F2]/70 p-3">
              <span className="block font-mono text-[10px] uppercase tracking-[0.08em] text-[#77736F]">
                Use Saved Address
              </span>
              <div className="mt-2 flex flex-wrap gap-2">
                {options.savedAddresses.map((addr) => (
                  <button
                    key={addr.id}
                    type="button"
                    onClick={() => {
                      setContactName(addr.recipientName);
                      setContactPhone(addr.phone);
                      setCollectionAddress(addr.formatted);
                    }}
                    className="rounded-full border border-[#E8E3DC] bg-white px-3 py-1 text-[11px] font-medium text-[#171717] hover:border-[#A83D42]"
                  >
                    {addr.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label htmlFor="bb-cname" className="block text-xs font-medium text-[#242323]">
                Contact Name *
              </label>
              <input
                id="bb-cname"
                name="contactName"
                type="text"
                aria-required="true"
                value={contactName}
                onChange={(e) => setContactName(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-[#E8E3DC] bg-[#F8F6F2]/40 px-3.5 py-2 text-sm text-[#171717] focus:border-[#A83D42] focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="bb-cphone" className="block text-xs font-medium text-[#242323]">
                BD Mobile Number *
              </label>
              <input
                id="bb-cphone"
                name="contactPhone"
                type="tel"
                inputMode="tel"
                required
                maxLength={14}
                pattern={BD_PHONE_PATTERN}
                title={BD_PHONE_ERROR_MESSAGE}
                aria-required="true"
                value={contactPhone}
                onChange={(e) => setContactPhone(sanitizeBdPhoneInput(e.target.value))}
                placeholder={BD_PHONE_PLACEHOLDER}
                className="mt-1.5 w-full rounded-xl border border-[#E8E3DC] bg-[#F8F6F2]/40 px-3.5 py-2 text-sm text-[#171717] focus:border-[#A83D42] focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="bb-cemail" className="block text-xs font-medium text-[#242323]">
                Email Address *
              </label>
              <input
                id="bb-cemail"
                name="contactEmail"
                type="email"
                required
                autoComplete="email"
                aria-required="true"
                placeholder="you@example.com"
                value={contactEmail}
                onChange={(e) => setContactEmail(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-[#E8E3DC] bg-[#F8F6F2]/40 px-3.5 py-2 text-sm text-[#171717] focus:border-[#A83D42] focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label htmlFor="bb-address" className="block text-xs font-medium text-[#242323]">
              Collection / Return Address *
            </label>
            <textarea
              id="bb-address"
              name="collectionAddress"
              rows={2}
              aria-required="true"
              value={collectionAddress}
              onChange={(e) => setCollectionAddress(e.target.value)}
              placeholder="House, Road, Area, District, Division"
              className="mt-1.5 w-full rounded-xl border border-[#E8E3DC] bg-[#F8F6F2]/40 px-3.5 py-2 text-sm text-[#171717] focus:border-[#A83D42] focus:bg-white focus:outline-none"
            />
          </div>

          {/* Mandatory Data-Wipe Warning */}
          <div className="flex items-start gap-3 rounded-2xl border border-[#A83D42]/35 bg-[#A83D42]/[0.06] p-4">
            <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-[#A83D42]" aria-hidden="true" />
            <div className="text-xs leading-relaxed text-[#242323]">
              <p className="font-semibold text-[#8E2F34]">Personal Data &amp; Password Warning</p>
              <p className="mt-1">
                Never submit device PINs, unlock passwords, OTPs, or banking credentials. Before handing over a device, remove SIM cards and SD cards, back up your files, and factory-reset / wipe storage if it powers on.
              </p>
            </div>
          </div>

          <div className="space-y-3 rounded-2xl border border-[#E8E3DC] bg-[#F8F6F2]/60 p-4 text-xs text-[#242323]">
            <label className="flex items-start gap-2.5">
              <input
                id="bb-ownership"
                type="checkbox"
                name="ownershipConfirmed"
                checked={ownershipConfirmed}
                onChange={(e) => setOwnershipConfirmed(e.target.checked)}
                aria-required="true"
                className="mt-0.5 h-4 w-4 accent-[#A83D42]"
              />
              <span>I confirm I am the lawful owner (or authorized representative) of this device.</span>
            </label>
            <label className="flex items-start gap-2.5">
              <input
                id="bb-policy"
                type="checkbox"
                name="policyAccepted"
                checked={policyAccepted}
                onChange={(e) => setPolicyAccepted(e.target.checked)}
                aria-required="true"
                className="mt-0.5 h-4 w-4 accent-[#A83D42]"
              />
              <span>
                I accept the inspection workflow and return-shipping policy. If I reject the final post-inspection offer, my device will never be harvested.
              </span>
            </label>
            <label className="flex items-start gap-2.5">
              <input
                id="bb-wipe"
                type="checkbox"
                name="dataWipeAcknowledged"
                checked={dataWipeAcknowledged}
                onChange={(e) => setDataWipeAcknowledged(e.target.checked)}
                aria-required="true"
                className="mt-0.5 h-4 w-4 accent-[#A83D42]"
              />
              <span>
                I have read the data-wipe warning and will not share passwords or leave SIM/SD cards inside.
              </span>
            </label>
          </div>
        </div>

        {/* STEP 4: REVIEW & SUBMIT */}
        <div className={step === 4 ? 'space-y-5' : 'hidden'}>
          <div>
            <h2 className="font-serif text-3xl text-[#171717]">4. Review &amp; submit</h2>
            <p className="mt-1 text-xs text-[#77736F]">
              Verify every detail below before generating your official <code className="font-mono">RPB-</code> tracking reference.
            </p>
          </div>

          <dl className="grid grid-cols-1 gap-4 rounded-2xl border border-[#E8E3DC] bg-[#F8F6F2]/60 p-5 text-xs sm:grid-cols-2">
            <ReviewRow label="Category" value={selectedCategoryName} />
            <ReviewRow label="Device" value={`${brandName || '—'} ${modelName || ''}`} />
            <ReviewRow label="Powers On" value={powersOn === 'true' ? 'Yes' : 'No / Dead'} />
            <ReviewRow label="Approximate Age" value={approximateAge || 'Not specified'} />
            <ReviewRow label="Condition Summary" value={conditionSummary || '—'} />
            <ReviewRow label="Accessories" value={accessoriesIncluded || 'None listed'} />
            <ReviewRow label="Missing Parts" value={missingParts || 'None listed'} />
            <ReviewRow
              label="Expected Price"
              value={expectedPriceBdt ? formatBdt(Number(expectedPriceBdt)) : 'Open to estimate'}
            />
            <ReviewRow label="Collection Method" value={pickupPreference.toUpperCase()} />
            <ReviewRow label="Photos Attached" value={`${previews.length} file(s)`} />
            <ReviewRow label="Contact" value={`${contactName || '—'} · ${contactPhone || '—'}`} />
            <ReviewRow label="Address" value={collectionAddress || '—'} />
          </dl>

          <div className="rounded-2xl border border-[#E8E3DC] bg-white p-4 text-xs text-[#77736F]">
            <strong className="text-[#171717]">Fault description:</strong> {faultDescription || '—'}
          </div>

          <div className="flex items-center gap-2 text-[11px] text-[#77736F]">
            <ShieldCheck className="h-4 w-4 shrink-0 text-[#849B83]" aria-hidden="true" />
            <span>
              Your request and photos are stored privately for inspection review. All fields are re-validated on the server.
            </span>
          </div>
        </div>

        {/* Navigation Buttons */}
        <div className="flex items-center justify-between border-t border-[#E8E3DC] pt-5">
          <button
            type="button"
            disabled={step === 1}
            onClick={() => setStep((s) => Math.max(1, s - 1))}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#E8E3DC] bg-white px-5 py-2.5 text-xs font-medium text-[#171717] transition-colors hover:border-[#171717] disabled:opacity-40"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Back</span>
          </button>

          {step < 4 ? (
            <button
              type="button"
              onClick={handleContinue}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#171717] px-6 py-2.5 text-xs font-medium text-[#F8F6F2] transition-colors hover:bg-[#A83D42]"
            >
              <span>Continue</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          ) : (
            <button
              type="submit"
              disabled={pending}
              className="inline-flex items-center gap-2 rounded-full bg-[#A83D42] px-7 py-2.5 text-xs font-medium text-white transition-colors hover:bg-[#8E2F34] disabled:opacity-50"
            >
              {pending ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  <span>Submitting &amp; uploading...</span>
                </>
              ) : (
                <>
                  <span>Submit Buyback Request</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </>
              )}
            </button>
          )}
        </div>
      </form>
    </div>
  );
}

function ReviewRow({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#77736F]">{label}</dt>
      <dd className="mt-0.5 font-medium text-[#171717]">{value}</dd>
    </div>
  );
}
