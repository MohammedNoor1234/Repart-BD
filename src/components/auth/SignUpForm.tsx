'use client';

import { useActionState, useState } from 'react';
import Link from 'next/link';
import { AlertCircle, ArrowRight, CheckCircle2, Loader2, ShieldCheck } from 'lucide-react';
import { PasswordInput } from '@/components/auth/PasswordInput';
import { signUpAction, type AuthActionState } from '@/lib/auth/actions';
import {
  BD_PHONE_ERROR_MESSAGE,
  BD_PHONE_PATTERN,
  BD_PHONE_PLACEHOLDER,
  sanitizeBdPhoneInput,
} from '@/lib/domain/validation';

interface SignUpFormProps {
  configured: boolean;
}

const INITIAL_STATE: AuthActionState = { status: 'idle' };

export function SignUpForm({ configured }: SignUpFormProps) {
  const [state, formAction, pending] = useActionState(signUpAction, INITIAL_STATE);
  const [phone, setPhone] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [whatsappEdited, setWhatsappEdited] = useState(false);

  const handlePhoneChange = (value: string) => {
    const clean = sanitizeBdPhoneInput(value);
    setPhone(clean);
    if (!whatsappEdited) {
      setWhatsapp(clean);
    }
  };

  const handleWhatsappChange = (value: string) => {
    setWhatsappEdited(true);
    setWhatsapp(sanitizeBdPhoneInput(value));
  };

  return (
    <form action={formAction} className="space-y-4">
      {!configured && (
        <div className="flex items-start gap-2.5 rounded-2xl border border-[#C65B60]/35 bg-[#A83D42]/[0.06] p-3.5 text-xs leading-relaxed text-[#8E2F34]">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>
            <strong>Supabase Not Configured:</strong> Configure <code className="font-mono">.env.local</code> before testing live account creation.
          </span>
        </div>
      )}

      {state.status === 'error' && state.message && (
        <div className="flex items-start gap-2 rounded-2xl border border-[#A83D42]/30 bg-[#A83D42]/[0.06] p-3 text-xs text-[#8E2F34]">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{state.message}</span>
        </div>
      )}

      {state.status === 'success' && state.message && (
        <div className="flex items-start gap-2 rounded-2xl border border-[#849B83]/45 bg-[#849B83]/15 p-3.5 text-xs text-[#2F4430]">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{state.message}</span>
        </div>
      )}

      <div>
        <label htmlFor="signup-name" className="block text-xs font-medium text-[#242323]">
          Full Name
        </label>
        <input
          id="signup-name"
          name="fullName"
          type="text"
          required
          autoComplete="name"
          placeholder="Tariq Hasan"
          className="mt-1.5 w-full rounded-xl border border-[#E8E3DC] bg-white px-4 py-2.5 text-sm text-[#171717] placeholder:text-[#77736F]/65 focus:border-[#A83D42] focus:outline-none"
        />
        {state.fieldErrors?.fullName && (
          <p className="mt-1 text-[11px] text-[#A83D42]">{state.fieldErrors.fullName}</p>
        )}
      </div>

      <div>
        <label htmlFor="signup-email" className="block text-xs font-medium text-[#242323]">
          Email Address
        </label>
        <input
          id="signup-email"
          name="email"
          type="email"
          required
          autoComplete="email"
          placeholder="you@example.com"
          className="mt-1.5 w-full rounded-xl border border-[#E8E3DC] bg-white px-4 py-2.5 text-sm text-[#171717] placeholder:text-[#77736F]/65 focus:border-[#A83D42] focus:outline-none"
        />
        {state.fieldErrors?.email && (
          <p className="mt-1 text-[11px] text-[#A83D42]">{state.fieldErrors.email}</p>
        )}
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor="signup-phone" className="block text-xs font-medium text-[#242323]">
            Mobile Number
          </label>
          <input
            id="signup-phone"
            name="phone"
            type="tel"
            inputMode="tel"
            required
            maxLength={14}
            pattern={BD_PHONE_PATTERN}
            title={BD_PHONE_ERROR_MESSAGE}
            autoComplete="tel"
            value={phone}
            onChange={(e) => handlePhoneChange(e.target.value)}
            placeholder={BD_PHONE_PLACEHOLDER}
            className="mt-1.5 w-full rounded-xl border border-[#E8E3DC] bg-white px-4 py-2.5 text-sm text-[#171717] placeholder:text-[#77736F]/65 focus:border-[#A83D42] focus:outline-none"
          />
          {state.fieldErrors?.phone && (
            <p className="mt-1 text-[11px] text-[#A83D42]">{state.fieldErrors.phone}</p>
          )}
        </div>

        <div>
          <label htmlFor="signup-whatsapp" className="block text-xs font-medium text-[#242323]">
            WhatsApp Number{' '}
            <span className="font-normal text-[#77736F]">(Editable)</span>
          </label>
          <input
            id="signup-whatsapp"
            name="whatsappNumber"
            type="tel"
            inputMode="tel"
            maxLength={14}
            pattern={BD_PHONE_PATTERN}
            title={BD_PHONE_ERROR_MESSAGE}
            value={whatsapp}
            onChange={(e) => handleWhatsappChange(e.target.value)}
            placeholder={BD_PHONE_PLACEHOLDER}
            className="mt-1.5 w-full rounded-xl border border-[#E8E3DC] bg-white px-4 py-2.5 text-sm text-[#171717] placeholder:text-[#77736F]/65 focus:border-[#A83D42] focus:outline-none"
          />
          {!whatsappEdited && phone && (
            <p className="mt-1 text-[10.5px] text-[#77736F]">
              Suggested from mobile — edit freely if different.
            </p>
          )}
          {state.fieldErrors?.whatsappNumber && (
            <p className="mt-1 text-[11px] text-[#A83D42]">{state.fieldErrors.whatsappNumber}</p>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor="signup-password" className="block text-xs font-medium text-[#242323]">
            Password
          </label>
          <div className="mt-1.5">
            <PasswordInput
              id="signup-password"
              name="password"
              required
              minLength={8}
              autoComplete="new-password"
              placeholder="Min. 8 characters"
            />
          </div>
          {state.fieldErrors?.password && (
            <p className="mt-1 text-[11px] text-[#A83D42]">{state.fieldErrors.password}</p>
          )}
        </div>

        <div>
          <label htmlFor="signup-confirm" className="block text-xs font-medium text-[#242323]">
            Confirm Password
          </label>
          <div className="mt-1.5">
            <PasswordInput
              id="signup-confirm"
              name="confirmPassword"
              required
              minLength={8}
              autoComplete="new-password"
              placeholder="Repeat password"
            />
          </div>
          {state.fieldErrors?.confirmPassword && (
            <p className="mt-1 text-[11px] text-[#A83D42]">{state.fieldErrors.confirmPassword}</p>
          )}
        </div>
      </div>

      <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-[#E8E3DC] bg-[#F8F6F2]/75 px-3 py-2.5 text-[11.5px] leading-relaxed text-[#242323]">
        <input
          type="checkbox"
          name="privacyConsent"
          required
          className="mt-0.5 h-4 w-4 shrink-0 rounded border-[#E8E3DC] accent-[#A83D42]"
        />
        <span>
          I confirm I am at least <strong>18 years old</strong> (or have parent/guardian consent)
          and agree to the{' '}
          <Link href="/privacy-policy" className="font-medium text-[#A83D42] underline underline-offset-2">
            Privacy Policy
          </Link>
          ,{' '}
          <Link href="/terms" className="font-medium text-[#A83D42] underline underline-offset-2">
            Terms of Service
          </Link>
          , and{' '}
          <Link href="/cookie-policy" className="font-medium text-[#A83D42] underline underline-offset-2">
            Cookie Policy
          </Link>
          .
        </span>
      </label>

      <button
        type="submit"
        disabled={pending || !configured}
        className="flex w-full items-center justify-center gap-2 rounded-full bg-[#A83D42] py-3 text-sm font-medium text-white transition-colors hover:bg-[#8E2F34] disabled:cursor-not-allowed disabled:opacity-50"
      >
        {pending ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            <span>Creating account...</span>
          </>
        ) : (
          <>
            <span>Create Customer Account</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </>
        )}
      </button>

      <div className="flex items-start gap-2 pt-1 text-[11px] leading-relaxed text-[#77736F]">
        <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#849B83]" aria-hidden="true" />
        <span>
          All public sign-ups receive the <strong className="text-[#242323]">customer</strong> role strictly via database trigger. Admin &amp; technician roles are never publicly assignable.
        </span>
      </div>

      <p className="border-t border-[#E8E3DC] pt-4 text-center text-xs text-[#77736F]">
        Already have an account?{' '}
        <Link href="/auth/login" className="font-medium text-[#171717] hover:text-[#A83D42] hover:underline">
          Sign in
        </Link>
      </p>
    </form>
  );
}
