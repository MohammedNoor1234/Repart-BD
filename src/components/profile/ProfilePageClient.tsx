'use client';

import { useActionState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  ArrowUpRight,
  Bell,
  Calendar,
  LogOut,
  Mail,
  MapPin,
  Package,
  ShieldCheck,
  Smartphone,
  User as UserIcon,
} from 'lucide-react';
import { ChangePasswordForm } from '@/components/auth/ChangePasswordForm';
import { FilterSelect } from '@/components/marketplace/FilterSelect';
import { StatusBanner } from '@/components/shared/StatusBanner';
import {
  signOutAction,
  updateProfileAction,
  type AuthActionState,
} from '@/lib/auth/actions';
import type { AppRole, ProfileSummary } from '@/types/domain';

interface ProfilePageClientProps {
  profile: ProfileSummary;
  roles: AppRole[];
  addressCount: number;
  orderCount: number;
  buybackCount: number;
  defaultAddressLabel?: string | null;
}

const INITIAL_STATE: AuthActionState = { status: 'idle' };

/**
 * Dedicated standalone Account & Security page inspired by Apple Account, Linear & Vercel:
 * calm asymmetric identity rail on desktop + stacked editorial setting cards, sharing
 * RePart BD's warm ivory / charcoal tokens without cloning the Dashboard workspace grid.
 */
export function ProfilePageClient({
  profile,
  roles,
  addressCount,
  orderCount,
  buybackCount,
  defaultAddressLabel = null,
}: ProfilePageClientProps) {
  const [profileState, profileAction, profilePending] = useActionState(
    updateProfileAction,
    INITIAL_STATE
  );

  const initials =
    (profile.fullName || profile.email || 'RP')
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? '')
      .join('') || 'RP';

  const joinedLabel = (() => {
    const ms = Date.parse(profile.createdAt);
    if (!Number.isFinite(ms)) return 'Member';
    try {
      return new Intl.DateTimeFormat('en-BD', {
        month: 'long',
        year: 'numeric',
      }).format(new Date(ms));
    } catch {
      return 'Member';
    }
  })();

  const primaryRole = (roles[0] ?? 'customer').replace(/_/g, ' ');

  return (
    <div className="min-h-[84vh] bg-[#F8F6F2] py-8 sm:py-12">
      <div className="mx-auto max-w-[1160px] px-5 sm:px-7 lg:px-10">
        {/* Minimal editorial top navigation */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E8E3DC] pb-6">
          <div>
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-1.5 font-mono text-[10.5px] uppercase tracking-[0.12em] text-[#77736F] transition-colors hover:text-[#A83D42]"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Back to Dashboard</span>
            </Link>
            <h1 className="mt-2 font-serif text-4xl tracking-[-0.025em] text-[#171717] sm:text-[44px]">
              Account &amp; <span className="italic">Security</span>
            </h1>
            <p className="mt-1 text-sm text-[#77736F]">
              Manage your personal identity, sign-in credentials, and privacy settings.
            </p>
          </div>

          <form action={signOutAction}>
            <button
              type="submit"
              className="press-feedback inline-flex items-center gap-2 rounded-full border border-[#E8E3DC] bg-white px-5 py-2.5 text-xs font-medium text-[#171717] transition-colors hover:border-[#A83D42] hover:text-[#A83D42]"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Sign Out</span>
            </button>
          </form>
        </div>

        {/* Asymmetric Apple / Linear Settings Layout */}
        <div className="mt-9 grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start">
          {/* Left sticky identity rail */}
          <aside className="space-y-5 lg:sticky lg:top-24 lg:col-span-4">
            <section className="rounded-[24px] border border-[#E8E3DC] bg-white p-6 sm:p-7">
              <div className="flex items-center gap-4">
                <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-[#171717] font-mono text-lg font-semibold text-[#F8F6F2] ring-4 ring-[#F3F0EA]">
                  {initials}
                </span>
                <div className="min-w-0">
                  <h2 className="truncate text-[18px] font-semibold tracking-[-0.015em] text-[#171717]">
                    {profile.fullName || 'RePart Member'}
                  </h2>
                  <p className="mt-0.5 truncate text-xs text-[#77736F]">{profile.email}</p>
                </div>
              </div>

              <div className="mt-5 flex flex-wrap items-center gap-2">
                <span className="rounded-full border border-[#E8E3DC] bg-[#F8F6F2] px-3 py-1 font-mono text-[10px] font-medium uppercase tracking-[0.08em] text-[#242323]">
                  {primaryRole}
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-[#ECF6EE] px-3 py-1 font-mono text-[10px] font-medium uppercase tracking-[0.08em] text-[#2F5C38]">
                  <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                  <span>{profile.accountStatus || 'active'}</span>
                </span>
              </div>

              <div className="mt-6 space-y-2.5 border-t border-[#E8E3DC] pt-5 text-xs text-[#64635E]">
                <div className="flex items-center gap-2.5">
                  <Mail className="h-3.5 w-3.5 shrink-0 text-[#77736F]" aria-hidden="true" />
                  <span className="truncate">{profile.email || 'No email on file'}</span>
                </div>
                <div className="flex items-center gap-2.5">
                  <Calendar className="h-3.5 w-3.5 shrink-0 text-[#77736F]" aria-hidden="true" />
                  <span>Member since {joinedLabel}</span>
                </div>
              </div>

              <div className="mt-6 grid grid-cols-3 gap-2 border-t border-[#E8E3DC] pt-5 text-center">
                <Link
                  href="/dashboard?tab=orders"
                  className="rounded-xl bg-[#F8F6F2] px-2 py-2.5 transition-colors hover:bg-[#F3F0EA]"
                >
                  <span className="block font-mono text-base font-semibold text-[#171717]">
                    {orderCount}
                  </span>
                  <span className="mt-0.5 block text-[10.5px] text-[#77736F]">Orders</span>
                </Link>
                <Link
                  href="/dashboard?tab=buybacks"
                  className="rounded-xl bg-[#F8F6F2] px-2 py-2.5 transition-colors hover:bg-[#F3F0EA]"
                >
                  <span className="block font-mono text-base font-semibold text-[#171717]">
                    {buybackCount}
                  </span>
                  <span className="mt-0.5 block text-[10.5px] text-[#77736F]">Buybacks</span>
                </Link>
                <Link
                  href="/dashboard?tab=addresses"
                  className="rounded-xl bg-[#F8F6F2] px-2 py-2.5 transition-colors hover:bg-[#F3F0EA]"
                >
                  <span className="block font-mono text-base font-semibold text-[#171717]">
                    {addressCount}
                  </span>
                  <span className="mt-0.5 block text-[10.5px] text-[#77736F]">Addresses</span>
                </Link>
              </div>
            </section>

            {/* Quick Section Anchors */}
            <nav
              aria-label="Profile sections"
              className="rounded-[24px] border border-[#E8E3DC] bg-white p-3"
            >
              <ul className="space-y-1 text-xs font-medium">
                <li>
                  <a
                    href="#personal-info"
                    className="flex items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-[#242323] transition-colors hover:bg-[#F3F0EA]"
                  >
                    <UserIcon className="h-4 w-4 text-[#77736F]" aria-hidden="true" />
                    <span>Personal Information</span>
                  </a>
                </li>
                <li>
                  <a
                    href="#security"
                    className="flex items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-[#242323] transition-colors hover:bg-[#F3F0EA]"
                  >
                    <ShieldCheck className="h-4 w-4 text-[#77736F]" aria-hidden="true" />
                    <span>Password &amp; Security</span>
                  </a>
                </li>
                <li>
                  <a
                    href="#addresses-summary"
                    className="flex items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-[#242323] transition-colors hover:bg-[#F3F0EA]"
                  >
                    <MapPin className="h-4 w-4 text-[#77736F]" aria-hidden="true" />
                    <span>Saved Addresses</span>
                  </a>
                </li>
                <li>
                  <a
                    href="#privacy-preferences"
                    className="flex items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-[#242323] transition-colors hover:bg-[#F3F0EA]"
                  >
                    <Bell className="h-4 w-4 text-[#77736F]" aria-hidden="true" />
                    <span>Preferences &amp; Privacy</span>
                  </a>
                </li>
              </ul>
            </nav>
          </aside>

          {/* Right calm editorial settings stack */}
          <div className="space-y-6 lg:col-span-8">
            {/* Personal Information */}
            <section
              id="personal-info"
              className="scroll-mt-24 overflow-hidden rounded-[24px] border border-[#E8E3DC] bg-white"
            >
              <div className="p-6 sm:p-8">
                <div className="flex items-center gap-2.5">
                  <UserIcon className="h-4 w-4 text-[#A83D42]" aria-hidden="true" />
                  <h2 className="font-serif text-2xl text-[#171717]">Personal Information</h2>
                </div>
                <p className="mt-1 text-xs text-[#77736F]">
                  Keep your contact name, Bangladeshi mobile number, and language preference up to date.
                </p>

                <form id="profile-details-form" action={profileAction} className="mt-6 space-y-4">
                  <StatusBanner state={profileState} radius="xl" />

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label htmlFor="prof-name" className="block text-xs font-medium text-[#242323]">
                        Full Name
                      </label>
                      <input
                        id="prof-name"
                        name="fullName"
                        type="text"
                        required
                        defaultValue={profile.fullName}
                        className="mt-1.5 w-full rounded-xl border border-[#E8E3DC] bg-[#F8F6F2]/40 px-3.5 py-2.5 text-sm text-[#171717] focus:border-[#A83D42] focus:bg-white focus:outline-none"
                      />
                    </div>

                    <div>
                      <label htmlFor="prof-phone" className="block text-xs font-medium text-[#242323]">
                        Mobile Number (BD)
                      </label>
                      <input
                        id="prof-phone"
                        name="phone"
                        type="tel"
                        defaultValue={profile.phone}
                        placeholder="01XXXXXXXXX or +8801XXXXXXXXX"
                        inputMode="tel"
                        maxLength={14}
                        pattern="(?:\+88)?01[3-9][0-9]{8}"
                        title="Enter a valid Bangladesh mobile number: 01XXXXXXXXX (11 digits) or +8801XXXXXXXXX (14 characters)."
                        onInput={(e) => {
                          const raw = e.currentTarget.value.trimStart();
                          const hasPlus = raw.startsWith('+');
                          const digits = raw.replace(/\D/g, '').slice(0, hasPlus ? 13 : 11);
                          e.currentTarget.value = `${hasPlus ? '+' : ''}${digits}`;
                        }}
                        className="mt-1.5 w-full rounded-xl border border-[#E8E3DC] bg-[#F8F6F2]/40 px-3.5 py-2.5 text-sm text-[#171717] focus:border-[#A83D42] focus:bg-white focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <label htmlFor="prof-email-readonly" className="block text-xs font-medium text-[#242323]">
                          Email Address
                        </label>
                        <span className="rounded-full bg-[#ECF6EE] px-2 py-0.5 font-mono text-[9.5px] font-medium uppercase tracking-[0.06em] text-[#2F5C38]">
                          Primary
                        </span>
                      </div>
                      <input
                        id="prof-email-readonly"
                        type="email"
                        value={profile.email}
                        disabled
                        className="mt-1.5 w-full cursor-not-allowed rounded-xl border border-[#E8E3DC] bg-[#F8F6F2] px-3.5 py-2.5 text-sm text-[#77736F]"
                      />
                    </div>

                    <div>
                      <label htmlFor="prof-locale" className="block text-xs font-medium text-[#242323]">
                        Preferred Language
                      </label>
                      <div className="mt-1.5">
                        <FilterSelect
                          id="prof-locale"
                          name="preferredLocale"
                          ariaLabel="Preferred language"
                          variant="field"
                          defaultValue={profile.preferredLocale}
                          options={[
                            { value: 'en', label: 'English (Primary)' },
                            { value: 'bn', label: 'বাংলা (Scaffold)' },
                          ]}
                        />
                      </div>
                    </div>
                  </div>
                </form>
              </div>

              {/* Vercel/Linear-style hairline-divided footer strip */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E8E3DC] bg-[#FAF8F5] px-6 py-4 sm:px-8">
                <p className="text-[11.5px] text-[#77736F]">
                  Contact updates apply to future orders, repairs, and buyback quotes.
                </p>
                <button
                  type="submit"
                  form="profile-details-form"
                  disabled={profilePending}
                  className="press-feedback rounded-full bg-[#171717] px-5 py-2 text-xs font-medium text-[#F8F6F2] transition-colors hover:bg-[#A83D42] disabled:opacity-50"
                >
                  {profilePending ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </section>

            {/* Password & Security */}
            <div id="security" className="scroll-mt-24">
              <ChangePasswordForm />
            </div>

            {/* Saved Addresses Summary */}
            <section
              id="addresses-summary"
              className="scroll-mt-24 flex flex-col justify-between gap-4 rounded-[24px] border border-[#E8E3DC] bg-white p-6 sm:flex-row sm:items-center sm:p-7"
            >
              <div className="flex items-start gap-3.5">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#EDF3FA] text-[#2F5C8F]">
                  <MapPin className="h-4 w-4" aria-hidden="true" />
                </span>
                <div>
                  <h2 className="text-[16px] font-semibold tracking-[-0.01em] text-[#171717]">
                    Saved Delivery &amp; Pickup Addresses
                  </h2>
                  <p className="mt-1 text-xs leading-relaxed text-[#77736F]">
                    {addressCount > 0
                      ? `${addressCount} address${addressCount === 1 ? '' : 'es'} saved${defaultAddressLabel ? ` · Default: ${defaultAddressLabel}` : ''}.`
                      : 'No delivery or collection address saved yet.'}
                  </p>
                </div>
              </div>
              <Link
                href="/dashboard?tab=addresses"
                className="inline-flex w-fit shrink-0 items-center gap-1.5 rounded-full border border-[#E8E3DC] bg-[#F8F6F2] px-4 py-2 text-xs font-medium text-[#171717] transition-colors hover:border-[#A83D42] hover:text-[#A83D42]"
              >
                <span>Manage Addresses</span>
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </section>

            {/* Preferences, Privacy & Data Deletion */}
            <section
              id="privacy-preferences"
              className="scroll-mt-24 rounded-[24px] border border-[#E8E3DC] bg-white p-6 sm:p-7"
            >
              <h2 className="font-serif text-2xl text-[#171717]">Preferences &amp; Privacy</h2>
              <p className="mt-1 text-xs text-[#77736F]">
                Control notifications, review our policies, or contact our team for data access or account deletion requests.
              </p>

              <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Link
                  href="/dashboard?tab=preferences"
                  className="group flex items-center justify-between gap-2 rounded-2xl border border-[#E8E3DC] bg-[#F8F6F2]/60 p-4 text-xs transition-colors hover:border-[#A83D42]"
                >
                  <span className="flex items-center gap-2.5 font-medium text-[#171717]">
                    <Bell className="h-4 w-4 text-[#77736F]" aria-hidden="true" />
                    <span>Notification &amp; Delivery Defaults</span>
                  </span>
                  <ArrowUpRight className="h-3.5 w-3.5 text-[#77736F] group-hover:text-[#A83D42]" aria-hidden="true" />
                </Link>
                <Link
                  href="/track-request"
                  className="group flex items-center justify-between gap-2 rounded-2xl border border-[#E8E3DC] bg-[#F8F6F2]/60 p-4 text-xs transition-colors hover:border-[#A83D42]"
                >
                  <span className="flex items-center gap-2.5 font-medium text-[#171717]">
                    <Package className="h-4 w-4 text-[#77736F]" aria-hidden="true" />
                    <span>Track Active Requests</span>
                  </span>
                  <ArrowUpRight className="h-3.5 w-3.5 text-[#77736F] group-hover:text-[#A83D42]" aria-hidden="true" />
                </Link>
                <Link
                  href="/privacy-policy"
                  className="group flex items-center justify-between gap-2 rounded-2xl border border-[#E8E3DC] bg-[#F8F6F2]/60 p-4 text-xs transition-colors hover:border-[#A83D42]"
                >
                  <span className="flex items-center gap-2.5 font-medium text-[#171717]">
                    <ShieldCheck className="h-4 w-4 text-[#77736F]" aria-hidden="true" />
                    <span>Privacy &amp; Data Protection</span>
                  </span>
                  <ArrowUpRight className="h-3.5 w-3.5 text-[#77736F] group-hover:text-[#A83D42]" aria-hidden="true" />
                </Link>
                <Link
                  href="/contact"
                  className="group flex items-center justify-between gap-2 rounded-2xl border border-[#E8E3DC] bg-[#F8F6F2]/60 p-4 text-xs transition-colors hover:border-[#A83D42]"
                >
                  <span className="flex items-center gap-2.5 font-medium text-[#171717]">
                    <Smartphone className="h-4 w-4 text-[#77736F]" aria-hidden="true" />
                    <span>Request Account / Data Deletion</span>
                  </span>
                  <ArrowUpRight className="h-3.5 w-3.5 text-[#77736F] group-hover:text-[#A83D42]" aria-hidden="true" />
                </Link>
              </div>
            </section>
          </div>
        </div>
      </div>
    </div>
  );
}
