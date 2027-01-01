import type { Metadata } from 'next';
import { requireAuthenticatedUser } from '@/lib/auth/session';
import { getCustomerLoyaltyData } from '@/lib/loyalty/queries';
import { getCustomerPreferences } from '@/lib/preferences/queries';
import { getShippingRules } from '@/lib/orders/queries';
import { getManualMfsConfig } from '@/lib/payments/manual-mfs';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { CheckoutClient } from '@/components/orders/CheckoutClient';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Checkout',
  description: 'Confirm delivery address, shipping zone, and Cash on Delivery checkout.',
};

export default async function CheckoutPage() {
  const auth = await requireAuthenticatedUser('/checkout');
  const [shippingRules, loyaltyData, prefsData] = await Promise.all([
    getShippingRules(),
    auth.userId ? getCustomerLoyaltyData(auth.userId) : Promise.resolve(null),
    auth.userId
      ? getCustomerPreferences(auth.userId, auth.profile?.preferredLocale === 'bn' ? 'bn' : 'en')
      : Promise.resolve(null),
  ]);

  let savedAddresses: {
    id: string;
    label: string;
    recipientName: string;
    phone: string;
    division: string;
    district: string;
    area: string;
    streetAddress: string;
    postalCode: string | null;
  }[] = [];

  if (auth.configured && auth.userId) {
    const supabase = await createServerSupabaseClient();
    const { data } = await supabase
      .from('addresses')
      .select(
        'id, label, recipient_name, phone, division, district, area, street_address, postal_code'
      )
      .eq('user_id', auth.userId)
      .order('is_default', { ascending: false })
      .order('created_at', { ascending: false });

    savedAddresses = (data ?? []).map((a) => ({
      id: a.id,
      label: a.label,
      recipientName: a.recipient_name,
      phone: a.phone,
      division: a.division,
      district: a.district,
      area: a.area,
      streetAddress: a.street_address,
      postalCode: a.postal_code,
    }));
  }

  return (
    <div className="min-h-[80vh] bg-[#F8F6F2] py-12">
      <div className="mx-auto max-w-[1384px] px-5 sm:px-7 lg:px-10">
        <div className="mb-8">
          <span className="font-mono text-[10.5px] uppercase tracking-[0.12em] text-[#A83D42]">
            Secure Checkout
          </span>
          <h1 className="mt-1.5 font-serif text-4xl tracking-[-0.02em] text-[#171717] sm:text-5xl">
            Complete your <span className="italic">order</span>
          </h1>
        </div>

        <CheckoutClient
          profileDefaults={{
            fullName: auth.profile?.fullName ?? '',
            phone: auth.profile?.phone ?? '',
            email: auth.email ?? '',
            defaultDivision: prefsData?.preferences.defaultDivision,
            defaultDistrict: prefsData?.preferences.defaultDistrict,
          }}
          savedAddresses={savedAddresses}
          shippingRules={shippingRules}
          loyaltyBalance={loyaltyData?.migrationPending ? 0 : (loyaltyData?.account.pointsBalance ?? 0)}
          manualMfsConfig={getManualMfsConfig()}
        />
      </div>
    </div>
  );
}
