import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight, Store } from 'lucide-react';
import { SellerApplicationForm } from '@/components/sellers/SellerApplicationForm';
import { getServerAuthContext } from '@/lib/auth/session';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Become a Seller',
  description: 'Apply to sell verified electronics spare parts through RePart BD.',
};

export default async function SellerApplyPage() {
  const auth = await getServerAuthContext();

  return (
    <div className="min-h-[80vh] bg-[#F8F6F2] py-10 sm:py-14">
      <div className="mx-auto max-w-[1384px] space-y-6 px-5 sm:px-7 lg:px-10">
        <div>
          <span className="inline-flex items-center gap-1.5 font-mono text-[10.5px] uppercase tracking-[0.12em] text-[#A83D42]">
            <Store className="h-3.5 w-3.5" /> Seller Marketplace
          </span>
          <h1 className="mt-1.5 font-serif text-4xl text-[#171717]">Sell spare parts on RePart BD</h1>
          <p className="mt-2 text-sm text-[#77736F]">
            Separate from our repair-shop partnership queue, approved sellers can submit spare parts
            for admin verification and track earnings and payout records.
          </p>
        </div>

        {auth.configured && auth.userId ? (
          <SellerApplicationForm
            defaults={{
              contactPerson: auth.profile?.fullName ?? '',
              phone: auth.profile?.phone ?? '',
            }}
          />
        ) : (
          <div className="rounded-3xl border border-[#E8E3DC] bg-white p-8 text-center">
            <h2 className="font-serif text-2xl text-[#171717]">Sign in to apply as a seller</h2>
            <p className="mx-auto mt-2 max-w-md text-xs text-[#77736F]">
              Seller applications are tied securely to your RePart BD account so your products,
              earnings, and business details remain private.
            </p>
            <Link
              href="/auth/login?next=/seller/apply"
              className="mt-6 inline-flex items-center gap-1.5 rounded-full bg-[#A83D42] px-6 py-2.5 text-xs font-semibold text-white hover:bg-[#8E2F34]"
            >
              <span>Sign In</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
