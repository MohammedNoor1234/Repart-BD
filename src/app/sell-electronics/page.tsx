import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight, Lock, ShieldCheck } from 'lucide-react';
import { SellElectronicsForm } from '@/components/buyback/SellElectronicsForm';
import { getServerAuthContext } from '@/lib/auth/session';
import { getBuybackFormOptions } from '@/lib/buyback/queries';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Sell Your Electronics',
  description:
    'Submit damaged or unused phones, laptops, monitors, and hardware for a transparent buyback estimate and physical hub inspection.',
};

export default async function SellElectronicsPage() {
  const auth = await getServerAuthContext();
  const options = await getBuybackFormOptions(auth.userId);

  return (
    <div className="min-h-[80vh] bg-[#F8F6F2] py-12">
      <div className="mx-auto max-w-[1384px] px-5 sm:px-7 lg:px-10">
        <div className="mb-8">
          <span className="font-mono text-[10.5px] uppercase tracking-[0.12em] text-[#A83D42]">
            Buyback Submission
          </span>
          <h1 className="mt-2 font-serif text-4xl tracking-[-0.02em] text-[#171717] sm:text-5xl">
            Sell your <span className="italic text-[#A83D42]">electronics</span>
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#77736F]">
            Tell us about your damaged or unused device. Our Dhaka lab reviews submissions manually, logs physical inspection honestly, and never harvests rejected devices.
          </p>
        </div>

        {!auth.configured ? (
          <div className="rounded-3xl border border-[#C65B60]/35 bg-white p-8 text-sm text-[#77736F]">
            Supabase environment variables are not configured yet. Connect <code className="font-mono text-[#171717]">.env.local</code> to submit live buyback requests.
          </div>
        ) : !auth.userId ? (
          <div className="glass-panel rounded-3xl p-8 sm:p-10">
            <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[#A83D42]/10 text-[#A83D42]">
              <Lock className="h-5 w-5" aria-hidden="true" />
            </div>
            <h2 className="mt-4 font-serif text-3xl text-[#171717]">
              Sign in to submit a device
            </h2>
            <p className="mt-2 max-w-xl text-sm leading-relaxed text-[#77736F]">
              Anyone can explore our marketplace and buyback rules without an account. Signing in keeps your uploaded device photos private, links your <code className="font-mono text-[#171717]">RPB-</code> tracking code strictly to you, and lets you accept or reject final offers securely.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link
                href="/auth/login?next=/sell-electronics"
                className="inline-flex items-center gap-2 rounded-full bg-[#171717] px-6 py-3 text-xs font-medium text-[#F8F6F2] hover:bg-[#A83D42]"
              >
                <span>Sign In to Continue</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
              <Link
                href="/auth/signup"
                className="inline-flex items-center rounded-full border border-[#E8E3DC] bg-white px-5 py-3 text-xs font-medium text-[#171717] hover:border-[#171717]"
              >
                Create Customer Account
              </Link>
            </div>
            <p className="mt-5 flex items-center gap-2 text-xs text-[#77736F]">
              <ShieldCheck className="h-4 w-4 shrink-0 text-[#849B83]" aria-hidden="true" />
              <span>Private photo storage + Row Level Security protect every submission.</span>
            </p>
          </div>
        ) : (
          <SellElectronicsForm options={options} />
        )}
      </div>
    </div>
  );
}
