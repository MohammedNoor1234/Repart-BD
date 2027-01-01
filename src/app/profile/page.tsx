import type { Metadata } from 'next';
import Link from 'next/link';
import { AlertCircle, ArrowRight } from 'lucide-react';
import { ProfilePageClient } from '@/components/profile/ProfilePageClient';
import { requireAuthenticatedUser } from '@/lib/auth/session';
import { getCustomerBuybacks } from '@/lib/buyback/queries';
import { getCustomerOrders } from '@/lib/orders/queries';
import { createServerSupabaseClient } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export const metadata: Metadata = {
  title: 'Account & Security',
  description:
    'Manage your RePart BD profile, contact details, password, and privacy preferences.',
};

export default async function ProfilePage() {
  const auth = await requireAuthenticatedUser('/profile');

  if (!auth.configured) {
    return (
      <div className="min-h-[75vh] bg-[#F8F6F2] py-14">
        <div className="mx-auto max-w-2xl px-4 sm:px-6 lg:px-8">
          <div className="rounded-3xl border border-[#E8E3DC] bg-white p-8 sm:p-10">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#C65B60]/35 bg-[#A83D42]/[0.06] px-3 py-1 font-mono text-[10.5px] uppercase tracking-[0.08em] text-[#A83D42]">
              <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Supabase Env Required</span>
            </div>
            <h1 className="mt-4 font-serif text-4xl text-[#171717]">Account &amp; Security</h1>
            <p className="mt-2.5 text-sm leading-relaxed text-[#77736F]">
              Configure Supabase environment variables to load and edit your account profile.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link
                href="/auth/login"
                className="inline-flex items-center gap-2 rounded-full bg-[#171717] px-5 py-2.5 text-xs font-medium text-[#F8F6F2] hover:bg-[#A83D42]"
              >
                <span>Open Sign-In Page</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
              <Link
                href="/parts"
                className="rounded-full border border-[#E8E3DC] px-5 py-2.5 text-xs font-medium text-[#171717]"
              >
                Browse Marketplace
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const supabase = await createServerSupabaseClient();
  const userId = auth.userId!;

  const [addressesRes, ordersList, buybacksList] = await Promise.all([
    supabase
      .from('addresses')
      .select('id, label, is_default')
      .eq('user_id', userId)
      .order('is_default', { ascending: false }),
    getCustomerOrders(userId),
    getCustomerBuybacks(userId),
  ]);

  const addressRows = addressesRes.data ?? [];
  const defaultAddr = addressRows.find((a) => a.is_default) ?? addressRows[0] ?? null;

  return (
    <ProfilePageClient
      profile={
        auth.profile ?? {
          id: userId,
          fullName: '',
          email: auth.email ?? '',
          phone: '',
          preferredLocale: 'en',
          accountStatus: 'active',
          createdAt: new Date().toISOString(),
        }
      }
      roles={auth.roles}
      addressCount={addressRows.length}
      orderCount={ordersList.length}
      buybackCount={buybacksList.length}
      defaultAddressLabel={defaultAddr?.label ?? null}
    />
  );
}
