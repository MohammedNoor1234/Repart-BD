import type { Metadata } from 'next';
import Link from 'next/link';
import { PackageSearch, ShieldCheck } from 'lucide-react';
import { PartRequestForm } from '@/components/support/PartRequestForm';
import { getServerAuthContext } from '@/lib/auth/session';
import { isSupabaseConfigured } from '@/lib/supabase/config';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Request a Spare Part',
  description:
    'Request an unavailable spare part with model compatibility and BDT budget for RePart BD to source.',
};

export default async function RequestPartPage() {
  const auth = await getServerAuthContext();
  const configured = isSupabaseConfigured();

  return (
    <div className="min-h-[78vh] bg-[#F8F6F2] py-12 sm:py-16">
      <div className="mx-auto max-w-[1384px] px-5 sm:px-7 lg:px-10">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-1.5 font-mono text-[10.5px] uppercase tracking-[0.12em] text-[#A83D42]">
              <PackageSearch className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Part Sourcing</span>
            </span>
            <h1 className="mt-2 font-serif text-4xl tracking-[-0.02em] text-[#171717] sm:text-5xl">
              Request an <span className="italic">unavailable part</span>
            </h1>
            <p className="mt-2.5 text-sm leading-relaxed text-[#77736F]">
              Can&apos;t find the exact display, adapter, memory module, or donor board in our
              catalog? Tell us the device model and budget so our Dhaka bench team can check
              incoming buybacks.
            </p>
          </div>
          <Link
            href="/parts"
            className="shrink-0 rounded-full border border-[#E8E3DC] bg-white px-4 py-2 text-xs font-medium text-[#171717] hover:border-[#A83D42] hover:text-[#A83D42]"
          >
            Browse Live Stock
          </Link>
        </div>

        <div className="mt-8 rounded-3xl border border-[#E8E3DC] bg-white p-6 sm:p-8">
          <PartRequestForm
            defaultName={auth.profile?.fullName ?? ''}
            defaultPhone={auth.profile?.phone ?? ''}
            defaultEmail={auth.profile?.email ?? auth.email ?? ''}
            isAuthenticated={Boolean(auth.userId)}
            configured={configured}
          />
          <p className="mt-6 flex items-center gap-2 border-t border-[#E8E3DC] pt-4 text-[11px] text-[#77736F]">
            <ShieldCheck className="h-4 w-4 shrink-0 text-[#849B83]" aria-hidden="true" />
            <span>
              {auth.userId
                ? 'Signed in — this request will link to your account so you can track updates inside your Customer Dashboard.'
                : 'Submitting as a guest is allowed. Sign in first if you want live status tracking inside your Customer Dashboard.'}
            </span>
          </p>
        </div>
      </div>
    </div>
  );
}
