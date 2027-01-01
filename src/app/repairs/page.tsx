import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight, Lock, ShieldCheck, Wrench } from 'lucide-react';
import { RepairBookingForm } from '@/components/repairs/RepairBookingForm';
import { getServerAuthContext } from '@/lib/auth/session';
import { getCustomerPreferences } from '@/lib/preferences/queries';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Book a Repair',
  description:
    'Submit an electronics repair request at RePart BD Hardware Lab and track progress from your dashboard.',
};

export default async function RepairsPage() {
  const auth = await getServerAuthContext();
  const prefsData = auth.userId
    ? await getCustomerPreferences(auth.userId, auth.profile?.preferredLocale === 'bn' ? 'bn' : 'en')
    : null;

  return (
    <div className="min-h-[80vh] bg-[#F8F6F2] py-10 sm:py-14">
      <div className="mx-auto max-w-[1384px] px-5 sm:px-7 lg:px-10">
        <div className="mb-8 space-y-3">
          <span className="inline-flex items-center gap-1.5 font-mono text-[10.5px] uppercase tracking-[0.12em] text-[#A83D42]">
            <Wrench className="h-3.5 w-3.5" aria-hidden="true" />
            <span>RePart BD Hardware Lab</span>
          </span>
          <h1 className="font-serif text-4xl leading-tight tracking-[-0.02em] text-[#171717] sm:text-5xl">
            Book a <span className="italic">repair</span>
          </h1>
          <p className="max-w-2xl text-sm leading-relaxed text-[#77736F]">
            Log your phone, laptop, desktop, monitor, or home electronics fault to receive a unique{' '}
            <code className="font-mono text-[#171717]">RPR-</code> tracking reference. Repair quotes
            and availability are confirmed manually after review—no upfront online charge is taken.
          </p>
          <div className="flex flex-wrap gap-3 pt-1 text-[11px] text-[#242323]">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E8E3DC] bg-white px-3 py-1">
              <ShieldCheck className="h-3.5 w-3.5 text-[#849B83]" aria-hidden="true" />
              Honest diagnostics before final cost
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E8E3DC] bg-white px-3 py-1">
              <Lock className="h-3.5 w-3.5 text-[#A83D42]" aria-hidden="true" />
              Private account tracking
            </span>
          </div>
        </div>

        {auth.configured && auth.userId ? (
          <RepairBookingForm
            defaults={{
              name: auth.profile?.fullName ?? '',
              phone: auth.profile?.phone ?? '',
              serviceMethod: prefsData?.preferences.defaultServiceMethod,
            }}
          />
        ) : (
          <div className="rounded-3xl border border-[#E8E3DC] bg-white p-8 text-center sm:p-10">
            <h2 className="font-serif text-2xl text-[#171717]">
              Sign in to book and track your repair
            </h2>
            <p className="mx-auto mt-2 max-w-md text-xs leading-relaxed text-[#77736F]">
              Bookings are tied securely to your RePart BD account so only you and assigned
              technicians can view progress updates, estimates, and repair history.
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <Link
                href="/auth/login?next=/repairs"
                className="inline-flex items-center gap-1.5 rounded-full bg-[#A83D42] px-6 py-2.5 text-xs font-semibold text-white hover:bg-[#8E2F34]"
              >
                <span>Sign In to Book Repair</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
              <Link
                href="/auth/signup?next=/repairs"
                className="rounded-full border border-[#E8E3DC] bg-[#F8F6F2] px-5 py-2.5 text-xs font-medium text-[#171717] hover:border-[#171717]"
              >
                Create Account
              </Link>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
