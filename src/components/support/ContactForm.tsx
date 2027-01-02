'use client';

import { useActionState } from 'react';
import { CheckCircle2, Loader2, Send } from 'lucide-react';
import { StatusBanner } from '@/components/shared/StatusBanner';
import { submitContactMessageAction, type SupportActionState } from '@/lib/support/actions';
import {
  BD_PHONE_ERROR_MESSAGE,
  BD_PHONE_PATTERN,
  BD_PHONE_PLACEHOLDER,
  sanitizeBdPhoneInput,
} from '@/lib/domain/validation';

const INITIAL_STATE: SupportActionState = { status: 'idle' };

interface ContactFormProps {
  defaultName?: string;
  defaultEmail?: string;
  defaultPhone?: string;
  configured: boolean;
}

export function ContactForm({
  defaultName = '',
  defaultEmail = '',
  defaultPhone = '',
  configured,
}: ContactFormProps) {
  const [state, formAction, pending] = useActionState(submitContactMessageAction, INITIAL_STATE);
  const fe = state.fieldErrors ?? {};

  if (state.status === 'success') {
    return (
      <div className="rounded-2xl border border-[#849B83]/45 bg-[#849B83]/10 p-6 text-center">
        <CheckCircle2 className="mx-auto h-7 w-7 text-[#2F4430]" aria-hidden="true" />
        <h2 className="mt-3 font-serif text-2xl text-[#171717]">Message Sent</h2>
        <p className="mt-1.5 text-xs leading-relaxed text-[#2F4430]">{state.message}</p>
      </div>
    );
  }

  return (
    <form action={formAction} className="space-y-4">
      <StatusBanner state={state} radius="xl" />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="contact-name" className="block text-xs font-medium text-[#242323]">
            Full Name *
          </label>
          <input
            id="contact-name"
            name="name"
            type="text"
            required
            defaultValue={defaultName}
            placeholder="Your full name"
            className="mt-1.5 w-full rounded-xl border border-[#E8E3DC] bg-[#F8F6F2]/40 px-3.5 py-2.5 text-sm text-[#171717] focus:border-[#A83D42] focus:bg-white focus:outline-none"
          />
          {fe.name && <p className="mt-1 text-[11px] text-[#A83D42]">{fe.name}</p>}
        </div>

        <div>
          <label htmlFor="contact-email" className="block text-xs font-medium text-[#242323]">
            Email Address *
          </label>
          <input
            id="contact-email"
            name="email"
            type="email"
            required
            defaultValue={defaultEmail}
            placeholder="you@example.com"
            className="mt-1.5 w-full rounded-xl border border-[#E8E3DC] bg-[#F8F6F2]/40 px-3.5 py-2.5 text-sm text-[#171717] focus:border-[#A83D42] focus:bg-white focus:outline-none"
          />
          {fe.email && <p className="mt-1 text-[11px] text-[#A83D42]">{fe.email}</p>}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="contact-phone" className="block text-xs font-medium text-[#242323]">
            BD Mobile (Optional)
          </label>
          <input
            id="contact-phone"
            name="phone"
            type="tel"
            inputMode="tel"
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
          {fe.phone && <p className="mt-1 text-[11px] text-[#A83D42]">{fe.phone}</p>}
        </div>

        <div>
          <label htmlFor="contact-subject" className="block text-xs font-medium text-[#242323]">
            Subject *
          </label>
          <input
            id="contact-subject"
            name="subject"
            type="text"
            required
            placeholder="Order question, buyback help, pickup info..."
            className="mt-1.5 w-full rounded-xl border border-[#E8E3DC] bg-[#F8F6F2]/40 px-3.5 py-2.5 text-sm text-[#171717] focus:border-[#A83D42] focus:bg-white focus:outline-none"
          />
          {fe.subject && <p className="mt-1 text-[11px] text-[#A83D42]">{fe.subject}</p>}
        </div>
      </div>

      <div>
        <label htmlFor="contact-message" className="block text-xs font-medium text-[#242323]">
          Message *
        </label>
        <textarea
          id="contact-message"
          name="message"
          rows={5}
          required
          placeholder="How can our Dhaka recovery team help you?"
          className="mt-1.5 w-full rounded-xl border border-[#E8E3DC] bg-[#F8F6F2]/40 px-3.5 py-2.5 text-sm text-[#171717] focus:border-[#A83D42] focus:bg-white focus:outline-none"
        />
        {fe.message && <p className="mt-1 text-[11px] text-[#A83D42]">{fe.message}</p>}
      </div>

      <button
        type="submit"
        disabled={pending || !configured}
        className="inline-flex items-center gap-2 rounded-full bg-[#171717] px-6 py-2.5 text-xs font-medium text-[#F8F6F2] transition-colors hover:bg-[#A83D42] disabled:opacity-50"
      >
        {pending ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
        ) : (
          <Send className="h-3.5 w-3.5" aria-hidden="true" />
        )}
        <span>{pending ? 'Sending...' : 'Send Message'}</span>
      </button>
    </form>
  );
}
