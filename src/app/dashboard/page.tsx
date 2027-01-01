import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { AlertCircle, ArrowRight, ShieldCheck } from 'lucide-react';
import {
  DashboardClient,
  type DashboardCounts,
  type SavedAddress,
} from '@/components/dashboard/DashboardClient';
import { requireAuthenticatedUser } from '@/lib/auth/session';
import { getCustomerBuybacks, getCustomerNotifications } from '@/lib/buyback/queries';
import { getCustomerDisputesList } from '@/lib/disputes/queries';
import { getCustomerLoyaltyData } from '@/lib/loyalty/queries';
import { getCustomerConversationThreads } from '@/lib/messages/queries';
import { getExternalMessagingChannelStatuses } from '@/lib/notifications/preferences';
import { getCustomerNotificationPreferences } from '@/lib/notifications/preferences-server';
import { getCustomerOrders } from '@/lib/orders/queries';
import { getCustomerPartnerApplications } from '@/lib/partners/queries';
import { getCustomerPreferences } from '@/lib/preferences/queries';
import { getCustomerRepairBookings } from '@/lib/repairs/queries';
import { getCustomerPartRequests } from '@/lib/support/queries';
import { createServerSupabaseClient } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export const metadata: Metadata = {
  title: 'Customer Dashboard',
  description:
    'Manage your profile, Bangladeshi addresses, buybacks, orders, part requests, and notifications.',
};

interface DashboardPageProps {
  searchParams: Promise<{ tab?: string }>;
}

export default async function DashboardPage({ searchParams }: DashboardPageProps) {
  const auth = await requireAuthenticatedUser('/dashboard');
  // For administrators only, the Admin Console is the home dashboard.
  // Customers and technicians retain access to the personal Customer Portal.
  if (auth.configured && auth.isAdmin) {
    redirect('/admin/dashboard');
  }
  const params = await searchParams;
  if (params.tab === 'profile') {
    redirect('/profile');
  }

  if (!auth.configured) {
    return (
      <div className="min-h-[75vh] bg-[#F8F6F2] py-14">
        <div className="mx-auto max-w-2xl px-4 sm:px-6 lg:px-8">
          <div className="rounded-3xl border border-[#E8E3DC] bg-white p-8 sm:p-10">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#C65B60]/35 bg-[#A83D42]/[0.06] px-3 py-1 font-mono text-[10.5px] uppercase tracking-[0.08em] text-[#A83D42]">
              <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Supabase Env Required</span>
            </div>
            <h1 className="mt-4 font-serif text-4xl text-[#171717]">Customer Dashboard</h1>
            <p className="mt-2.5 text-sm leading-relaxed text-[#77736F]">
              The authentication middleware, server session guard, profile editor, and Bangladeshi
              address CRUD are implemented, but{' '}
              <code className="font-mono text-[#171717]">.env.local</code> is not configured
              yet—so no user session is simulated.
            </p>
            <div className="mt-6 flex items-start gap-2 rounded-2xl border border-[#E8E3DC] bg-[#F8F6F2] p-4 text-xs text-[#242323]">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#849B83]" aria-hidden="true" />
              <span>
                Add your Supabase project URL and anon key to{' '}
                <code className="font-mono">.env.local</code> and apply migrations{' '}
                <code className="font-mono">0001–0007</code> to activate live sign-in.
              </span>
            </div>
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
                className="rounded-full border border-[#E8E3DC] px-5 py-2.5 text-xs font-medium text-[#171717] hover:bg-[#F8F6F2]"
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

  // Use standard GET queries (never `head: true`) so missing Content-Range headers or
  // failures can never be silently converted into false zeros.
  const [
    addressesRes,
    buybacksList,
    ordersList,
    refundsRes,
    partRequestsRes,
    repairsRes,
    partnerApps,
    notificationsList,
    messagingResult,
    preferencesResult,
    notifPrefsResult,
    loyaltyResult,
    disputesResult,
  ] = await Promise.all([
    supabase
      .from('addresses')
      .select(
        'id, label, recipient_name, phone, division, district, area, street_address, postal_code, is_default'
      )
      .eq('user_id', userId)
      .order('is_default', { ascending: false })
      .order('created_at', { ascending: false }),
    getCustomerBuybacks(userId),
    getCustomerOrders(userId),
    supabase.from('refunds').select('id', { count: 'exact' }).eq('requested_by', userId),
    getCustomerPartRequests(userId),
    getCustomerRepairBookings(userId),
    getCustomerPartnerApplications(userId),
    getCustomerNotifications(userId),
    getCustomerConversationThreads(userId),
    getCustomerPreferences(userId, auth.profile?.preferredLocale === 'bn' ? 'bn' : 'en'),
    getCustomerNotificationPreferences(userId),
    getCustomerLoyaltyData(userId),
    getCustomerDisputesList(userId),
  ]);

  const addresses: SavedAddress[] = (addressesRes.data ?? []).map((a) => ({
    id: a.id,
    label: a.label,
    recipientName: a.recipient_name,
    phone: a.phone,
    division: a.division,
    district: a.district,
    area: a.area,
    streetAddress: a.street_address,
    postalCode: a.postal_code,
    isDefault: Boolean(a.is_default),
  }));

  const refundsCount =
    refundsRes.error || !Array.isArray(refundsRes.data)
      ? null
      : typeof refundsRes.count === 'number'
        ? refundsRes.count
        : refundsRes.data.length;

  const counts: DashboardCounts = {
    buybacks: buybacksList.length,
    orders: ordersList.length,
    refunds: refundsCount,
    partRequests: partRequestsRes.error ? null : partRequestsRes.rows.length,
    repairs: repairsRes.error ? null : repairsRes.rows.length,
    unreadNotifications: notificationsList.filter((n) => !n.is_read).length,
  };

  const loadErrors: string[] = [];
  if (addressesRes.error) loadErrors.push('addresses');
  if (refundsRes.error || refundsCount === null) loadErrors.push('refunds');
  if (partRequestsRes.error) loadErrors.push('part requests');
  if (repairsRes.error) loadErrors.push('repairs');
  const loadWarning =
    loadErrors.length > 0
      ? `Some account sections could not be loaded right now (${loadErrors.join(', ')}). Affected counts show — instead of zero.`
      : null;

  return (
    <DashboardClient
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
      isStaff={auth.isStaff}
      addresses={addresses}
      counts={counts}
      loadWarning={loadWarning}
      initialTab={params.tab}
      buybacks={buybacksList}
      partRequests={partRequestsRes.rows}
      partRequestsError={partRequestsRes.error}
      repairs={repairsRes.rows}
      repairsError={repairsRes.error}
      partnerApplications={partnerApps}
      orders={ordersList.map((o) => ({
        id: o.id,
        orderNumber: o.orderNumber,
        status: o.status,
        totalBdt: o.totalBdt,
        itemCount: o.itemCount,
        paymentStatus: o.paymentStatus,
        createdAt: o.createdAt,
      }))}
      notifications={notificationsList.map((n) => ({
        id: n.id,
        title: n.title,
        body: n.body,
        eventType: n.event_type,
        entityType: n.entity_type,
        entityId: n.entity_id,
        isRead: Boolean(n.is_read),
        createdAt: n.created_at,
      }))}
      messagingResult={messagingResult}
      preferencesData={preferencesResult}
      notificationPrefsData={notifPrefsResult}
      externalChannels={getExternalMessagingChannelStatuses()}
      loyaltyData={loyaltyResult}
      disputes={disputesResult.rows}
    />
  );
}
