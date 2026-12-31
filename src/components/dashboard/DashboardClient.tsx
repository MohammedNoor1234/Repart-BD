'use client';

import { useActionState, useState, useTransition } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  ArrowRight,
  Bell,
  ClipboardList,
  LogOut,
  MapPin,
  MessageSquare,
  Package,
  PackageSearch,
  Plus,
  RotateCcw,
  Settings,
  Smartphone,
  Store,
  Trash2,
  User,
  Wrench,
} from 'lucide-react';
import { ChangePasswordForm } from '@/components/auth/ChangePasswordForm';
import { CustomerPreferencesPanel } from '@/components/dashboard/CustomerPreferencesPanel';
import {
  CustomerPartnerStatusSummary,
  CustomerPartRequestsPanel,
} from '@/components/dashboard/DashboardExtraPanels';
import type { CustomerDisputeRow } from '@/lib/disputes/queries';
import { DISPUTE_CATEGORY_LABELS, DISPUTE_STATUS_LABELS } from '@/lib/disputes/validation';
import type { CustomerLoyaltyData } from '@/lib/loyalty/queries';
import type {
  ExternalChannelStatus,
  NotificationPreferences,
} from '@/lib/notifications/preferences';
import type { CustomerPreferencesLoadResult } from '@/lib/preferences/queries';
import { CustomerRepairsPanel } from '@/components/repairs/CustomerRepairsPanel';
import { MetricCard } from '@/components/shared/MetricCard';
import { StatusBanner } from '@/components/shared/StatusBanner';
import { EmptyState } from '@/components/shared/EmptyState';
import { NotificationList } from '@/components/notifications/NotificationList';
import { CustomerMessagesPanel } from '@/components/messages/CustomerMessagesPanel';
import type { MessagingLoadResult } from '@/lib/messages/queries';
import {
  createAddressAction,
  deleteAddressAction,
  setDefaultAddressAction,
  signOutAction,
  updateProfileAction,
  type AuthActionState,
} from '@/lib/auth/actions';
import { BD_DIVISIONS } from '@/lib/domain/auth-validation';
import {
  getBuybackBadgeTone,
  getBuybackNextStep,
  getOrderBadgeTone,
  getToneBadgeClasses,
} from '@/lib/domain/customer-guidance';
import { CUSTOMER_CANCELLABLE_BUYBACK_STATUSES, CUSTOMER_EDITABLE_BUYBACK_STATUSES } from '@/lib/buyback/validation';
import { BUYBACK_STATUS_LABELS } from '@/lib/domain/status';
import { isBuybackInvoiceEligible, isOrderInvoiceEligible } from '@/lib/domain/invoices';
import { ORDER_STATUS_LABELS, PAYMENT_STATUS_LABELS } from '@/lib/orders/validation';
import { formatBdt } from '@/lib/domain/pricing';
import type { CustomerPartnerApplicationSummary } from '@/lib/partners/queries';
import type { CustomerRepairBooking } from '@/lib/repairs/queries';
import type { CustomerPartRequestRow } from '@/lib/support/queries';
import type { AppRole, BuybackListRow, OrderStatus, ProfileSummary } from '@/types/domain';

export interface SavedAddress {
  id: string;
  label: string;
  recipientName: string;
  phone: string;
  division: string;
  district: string;
  area: string;
  streetAddress: string;
  postalCode: string | null;
  isDefault: boolean;
}

export interface DashboardCounts {
  buybacks: number;
  orders: number;
  refunds: number | null;
  partRequests: number | null;
  repairs?: number | null;
  unreadNotifications: number;
}

interface DashboardNotification {
  id: string;
  title: string;
  body: string;
  eventType?: string | null;
  entityType?: string | null;
  entityId?: string | null;
  isRead: boolean;
  createdAt: string;
}

interface DashboardOrderSummary {
  id: string;
  orderNumber: string;
  status: string;
  totalBdt: number;
  itemCount: number;
  paymentStatus: string | null;
  createdAt: string;
}

interface DashboardClientProps {
  profile: ProfileSummary;
  roles: AppRole[];
  isStaff?: boolean;
  addresses: SavedAddress[];
  counts: DashboardCounts;
  loadWarning?: string | null;
  initialTab?: string;
  buybacks?: BuybackListRow[];
  partRequests?: CustomerPartRequestRow[];
  partRequestsError?: string | null;
  repairs?: CustomerRepairBooking[];
  repairsError?: string | null;
  partnerApplications?: CustomerPartnerApplicationSummary[];
  orders?: DashboardOrderSummary[];
  notifications?: DashboardNotification[];
  messagingResult?: MessagingLoadResult;
  preferencesData?: CustomerPreferencesLoadResult;
  notificationPrefsData?: { preferences: NotificationPreferences; migrationPending: boolean };
  externalChannels?: ExternalChannelStatus[];
  loyaltyData?: CustomerLoyaltyData;
  disputes?: CustomerDisputeRow[];
}

type TabKey =
  | 'overview'
  | 'profile'
  | 'preferences'
  | 'addresses'
  | 'buybacks'
  | 'orders'
  | 'repairs'
  | 'requests'
  | 'messages'
  | 'notifications';

const VALID_TABS: ReadonlySet<TabKey> = new Set([
  'overview',
  'orders',
  'buybacks',
  'repairs',
  'requests',
  'messages',
  'addresses',
  'notifications',
  'preferences',
  'profile',
]);

function normalizeDashboardTab(raw?: string): TabKey {
  const candidate = (raw ?? '').trim().toLowerCase() as TabKey;
  return VALID_TABS.has(candidate) ? candidate : 'overview';
}

const INITIAL_STATE: AuthActionState = { status: 'idle' };

const TABS: { key: TabKey; label: string; icon: typeof User }[] = [
  { key: 'overview', label: 'Overview', icon: ClipboardList },
  { key: 'orders', label: 'Orders & Refunds', icon: Package },
  { key: 'buybacks', label: 'Buybacks', icon: Smartphone },
  { key: 'repairs', label: 'Repairs', icon: Wrench },
  { key: 'requests', label: 'Part Requests', icon: PackageSearch },
  { key: 'messages', label: 'Messages', icon: MessageSquare },
  { key: 'addresses', label: 'Addresses', icon: MapPin },
  { key: 'notifications', label: 'Notifications', icon: Bell },
  { key: 'preferences', label: 'Preferences', icon: Settings },
  { key: 'profile', label: 'Profile', icon: User },
];

function formatOrderStatus(status: string): string {
  return ORDER_STATUS_LABELS[status as OrderStatus] ?? status.replace(/_/g, ' ');
}

function formatPaymentStatus(status: string | null): string {
  if (!status) return 'Pending';
  return PAYMENT_STATUS_LABELS[status as keyof typeof PAYMENT_STATUS_LABELS] ?? status;
}

export function DashboardClient({
  profile,
  roles,
  addresses,
  counts,
  loadWarning = null,
  initialTab,
  buybacks = [],
  partRequests = [],
  partRequestsError = null,
  repairs = [],
  repairsError = null,
  partnerApplications = [],
  orders = [],
  notifications = [],
  messagingResult = { configured: false, migrationPending: false, error: null, threads: [] },
  preferencesData,
  notificationPrefsData,
  externalChannels = [],
  loyaltyData,
  disputes = [],
}: DashboardClientProps) {
  const [activeTab, setActiveTabState] = useState<TabKey>(() =>
    normalizeDashboardTab(initialTab)
  );
  const [showAddressForm, setShowAddressForm] = useState(false);

  function setActiveTab(tab: TabKey) {
    setActiveTabState(tab);
    if (typeof window !== 'undefined') {
      const nextUrl = tab === 'overview' ? '/dashboard' : `/dashboard?tab=${tab}`;
      window.history.replaceState(null, '', nextUrl);
    }
  }
  const [profileState, profileAction, profilePending] = useActionState(
    updateProfileAction,
    INITIAL_STATE
  );
  const [addressState, addressAction, addressPending] = useActionState(
    createAddressAction,
    INITIAL_STATE
  );
  const [isMutating, startTransition] = useTransition();

  const recentOrders = orders.slice(0, 3);
  const recentBuybacks = buybacks.slice(0, 3);

  return (
    <div className="min-h-[78vh] bg-[#F8F6F2] py-8 sm:py-10">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        {/* Compact functional header */}
        <div className="flex flex-col justify-between gap-4 border-b border-[#E8E3DC] pb-6 sm:flex-row sm:items-end">
          <div>
            <div className="flex flex-wrap items-center gap-2 font-mono text-[10.5px] uppercase tracking-[0.1em] text-[#77736F]">
              <span>Customer Portal</span>
              {roles.map((role) => (
                <span
                  key={role}
                  className={`rounded-full px-2 py-0.5 text-[10px] ${
                    role === 'admin' || role === 'technician'
                      ? 'bg-[#A83D42]/12 text-[#A83D42]'
                      : 'bg-[#E8E3DC] text-[#242323]'
                  }`}
                >
                  {role}
                </span>
              ))}
            </div>
            <h1 className="mt-1.5 font-serif text-3xl tracking-[-0.02em] text-[#171717] sm:text-4xl">
              {profile.fullName || 'Welcome'}
            </h1>
            <p className="text-xs text-[#77736F]">{profile.email}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/seller"
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-[#E8E3DC] bg-white px-4 py-2 text-xs font-medium text-[#171717] transition-colors hover:border-[#A83D42] hover:text-[#A83D42]"
            >
              <Store className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Seller Portal</span>
            </Link>
            <Link
              href="/sell-electronics"
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full bg-[#A83D42] px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-[#8E2F34]"
            >
              <Smartphone className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Sell Device</span>
            </Link>
            <form action={signOutAction}>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-[#E8E3DC] bg-white px-4 py-2 text-xs font-medium text-[#242323] transition-colors hover:border-[#A83D42] hover:text-[#A83D42]"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Sign Out</span>
              </button>
            </form>
          </div>
        </div>

        {/* Non-fatal section load warning */}
        {loadWarning && (
          <div
            role="alert"
            className="mt-5 flex items-start gap-2 rounded-2xl border border-[#A83D42]/35 bg-[#A83D42]/[0.06] p-3.5 text-xs text-[#8E2F34]"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{loadWarning}</span>
          </div>
        )}

        {/* Clean wrapping pill bar on tablet/desktop; swipeable single row on small phones */}
        <div
          role="tablist"
          aria-label="Dashboard sections"
          className="mt-6 flex flex-nowrap gap-1.5 overflow-x-auto border-b border-[#E8E3DC] pb-3 sm:flex-wrap sm:overflow-visible"
        >
          {TABS.map((t) => {
            const Icon = t.icon;
            const active = activeTab === t.key;
            const badge =
              t.key === 'notifications' && counts.unreadNotifications > 0
                ? counts.unreadNotifications
                : t.key === 'buybacks' && counts.buybacks > 0
                  ? counts.buybacks
                  : t.key === 'orders' && counts.orders > 0
                    ? counts.orders
                    : t.key === 'repairs' && (counts.repairs ?? 0) > 0
                      ? (counts.repairs ?? null)
                    : t.key === 'requests' && (counts.partRequests ?? 0) > 0
                      ? counts.partRequests
                      : null;

            return (
              <button
                key={t.key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveTab(t.key)}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-medium transition-colors ${
                  active
                    ? 'bg-[#171717] text-[#F8F6F2]'
                    : 'text-[#77736F] hover:bg-white hover:text-[#171717]'
                }`}
              >
                <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{t.label}</span>
                {badge !== null && (
                  <span
                    className={`ml-0.5 inline-flex h-4 min-w-[16px] items-center justify-center rounded-full px-1 font-mono text-[9.5px] font-semibold ${
                      active
                        ? 'bg-[#F8F6F2]/20 text-[#F8F6F2]'
                        : t.key === 'notifications'
                          ? 'bg-[#A83D42] text-white'
                          : 'bg-[#E8E3DC] text-[#242323]'
                    }`}
                  >
                    {badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Content Panels */}
        <div className="mt-6">
          {activeTab === 'overview' && (
            <div className="space-y-6">
              {/* Interactive Summary Cards (shared MetricCard matching /admin) */}
              <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-5">
                <MetricCard
                  label="Orders Placed"
                  value={counts.orders}
                  hint={
                    counts.refunds === null
                      ? 'Refund count unavailable'
                      : counts.refunds > 0
                        ? `${counts.refunds} refund claim(s)`
                        : 'View history'
                  }
                  onClick={() => setActiveTab('orders')}
                />
                <MetricCard
                  label="Buyback Requests"
                  value={counts.buybacks}
                  hint={
                    buybacks.some((b) => b.status === 'final_offered')
                      ? 'Offer needs action'
                      : 'Track quotes'
                  }
                  highlight={buybacks.some((b) => b.status === 'final_offered')}
                  onClick={() => setActiveTab('buybacks')}
                />
                <MetricCard
                  label="Part Requests"
                  value={counts.partRequests}
                  hint={counts.partRequests === null ? 'Unavailable' : 'Sourcing tracker'}
                  hasError={counts.partRequests === null}
                  onClick={() => setActiveTab('requests')}
                />
                <MetricCard
                  label="Refund Claims"
                  value={counts.refunds}
                  hint={counts.refunds === null ? 'Unavailable' : 'Linked to orders'}
                  hasError={counts.refunds === null}
                  onClick={() => setActiveTab('orders')}
                />
                <MetricCard
                  label="Unread Alerts"
                  value={counts.unreadNotifications}
                  hint="Status updates"
                  highlight={counts.unreadNotifications > 0}
                  onClick={() => setActiveTab('notifications')}
                />
              </div>

              {/* Recent Activity Split */}
              <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                {/* Recent Orders */}
                <section className="rounded-2xl border border-[#E8E3DC] bg-white p-5 sm:p-6">
                  <div className="flex items-center justify-between border-b border-[#E8E3DC] pb-3.5">
                    <div>
                      <h2 className="font-serif text-2xl text-[#171717]">Recent Orders</h2>
                      <p className="text-[11px] text-[#77736F]">Latest spare-part purchases</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveTab('orders')}
                      className="inline-flex items-center gap-1 text-xs font-medium text-[#A83D42] hover:underline"
                    >
                      <span>View all</span>
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>

                  {recentOrders.length === 0 ? (
                    <div className="py-8 text-center">
                      <p className="text-xs text-[#77736F]">No orders placed yet.</p>
                      <Link
                        href="/parts"
                        className="mt-3 inline-flex items-center gap-1 rounded-full border border-[#E8E3DC] bg-[#F8F6F2] px-4 py-1.5 text-xs font-medium text-[#171717] hover:border-[#A83D42] hover:text-[#A83D42]"
                      >
                        Browse Spare Parts
                      </Link>
                    </div>
                  ) : (
                    <div className="mt-3 divide-y divide-[#E8E3DC]/80">
                      {recentOrders.map((o) => (
                        <div
                          key={o.id}
                          className="flex flex-wrap items-center justify-between gap-2 py-3 text-xs"
                        >
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-mono text-[10.5px] font-semibold text-[#A83D42]">
                                {o.orderNumber}
                              </span>
                              <span
                                className={`rounded-full border px-2 py-0.5 font-mono text-[10px] ${getToneBadgeClasses(
                                  getOrderBadgeTone(o.status)
                                )}`}
                              >
                                {formatOrderStatus(o.status)}
                              </span>
                            </div>
                            <p className="mt-1 text-[11px] text-[#77736F]">
                              {o.itemCount} unit(s) · {formatBdt(o.totalBdt)} · Payment:{' '}
                              {formatPaymentStatus(o.paymentStatus)}
                            </p>
                          </div>
                          <Link
                            href={`/orders/${o.id}`}
                            className="shrink-0 rounded-full border border-[#E8E3DC] bg-[#F8F6F2] px-3 py-1 font-medium text-[#171717] hover:border-[#A83D42] hover:text-[#A83D42]"
                          >
                            Details
                          </Link>
                        </div>
                      ))}
                    </div>
                  )}
                </section>

                {/* Recent Buybacks */}
                <section className="rounded-2xl border border-[#E8E3DC] bg-white p-5 sm:p-6">
                  <div className="flex items-center justify-between border-b border-[#E8E3DC] pb-3.5">
                    <div>
                      <h2 className="font-serif text-2xl text-[#171717]">Recent Buybacks</h2>
                      <p className="text-[11px] text-[#77736F]">Device submissions &amp; quotes</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveTab('buybacks')}
                      className="inline-flex items-center gap-1 text-xs font-medium text-[#A83D42] hover:underline"
                    >
                      <span>View all</span>
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>

                  {recentBuybacks.length === 0 ? (
                    <div className="py-8 text-center">
                      <p className="text-xs text-[#77736F]">No buyback submissions yet.</p>
                      <Link
                        href="/sell-electronics"
                        className="mt-3 inline-flex items-center gap-1 rounded-full bg-[#A83D42] px-4 py-1.5 text-xs font-medium text-white hover:bg-[#8E2F34]"
                      >
                        Start Buyback
                      </Link>
                    </div>
                  ) : (
                    <div className="mt-3 divide-y divide-[#E8E3DC]/80">
                      {recentBuybacks.map((b) => (
                        <div
                          key={b.id}
                          className="flex flex-wrap items-center justify-between gap-2 py-3 text-xs"
                        >
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-mono text-[10.5px] font-semibold text-[#A83D42]">
                                {b.referenceCode}
                              </span>
                              <span
                                className={`rounded-full border px-2 py-0.5 font-mono text-[10px] ${getToneBadgeClasses(
                                  getBuybackBadgeTone(b.status)
                                )}`}
                              >
                                {BUYBACK_STATUS_LABELS[b.status] ?? b.status}
                              </span>
                            </div>
                            <p className="mt-1 truncate font-medium text-[#171717]">
                              {b.brandName} {b.modelName}
                              {b.latestOfferBdt !== null && (
                                <span className="ml-1.5 font-mono text-[11px] font-normal text-[#77736F]">
                                  · {formatBdt(b.latestOfferBdt)}
                                </span>
                              )}
                            </p>
                          </div>
                          <Link
                            href={`/track-request?ref=${encodeURIComponent(b.referenceCode)}`}
                            className="shrink-0 rounded-full border border-[#E8E3DC] bg-[#F8F6F2] px-3 py-1 font-medium text-[#171717] hover:border-[#A83D42] hover:text-[#A83D42]"
                          >
                            {b.status === 'final_offered' ? 'Decide' : 'Track'}
                          </Link>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              </div>

              {/* Account Quick Actions */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <QuickActionCard
                  title="Sell a Damaged Device"
                  body="Submit hardware faults, photos, and ownership confirmation for a preliminary estimate."
                  href="/sell-electronics"
                  cta="Start Buyback"
                  icon={Smartphone}
                />
                <QuickActionCard
                  title="Browse Spare Parts"
                  body="Filter graded RAM, SSDs, panels, and donor boards with transparent test notes."
                  href="/parts"
                  cta="Explore Marketplace"
                  icon={Package}
                />
                <QuickActionCard
                  title="Request Unavailable Part"
                  body="Share specifications and BDT budget for our Dhaka recovery lab to source."
                  href="/request-part"
                  cta="Request a Part"
                  icon={RotateCcw}
                />
                <QuickActionCard
                  title="Become a Seller"
                  body="Any customer can apply to list spare parts for verification and track payouts."
                  href="/seller/apply"
                  cta="Apply as Seller"
                  icon={Store}
                />
              </div>

              <CustomerPartnerStatusSummary applications={partnerApplications} />
            </div>
          )}

          {activeTab === 'profile' && (
            <div className="max-w-xl space-y-6">
              <div className="rounded-2xl border border-[#E8E3DC] bg-white p-6">
                <h2 className="font-serif text-2xl text-[#171717]">Profile Details</h2>
                <p className="mt-1 text-xs text-[#77736F]">
                  Changes save directly to your account profile.
                </p>

                <form action={profileAction} className="mt-5 space-y-4">
                  <StatusBanner state={profileState} radius="xl" />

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
                      className="mt-1.5 w-full rounded-xl border border-[#E8E3DC] bg-[#F8F6F2]/40 px-3.5 py-2 text-sm text-[#171717] focus:border-[#A83D42] focus:bg-white focus:outline-none"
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
                      placeholder="013–019XXXXXXXX"
                      className="mt-1.5 w-full rounded-xl border border-[#E8E3DC] bg-[#F8F6F2]/40 px-3.5 py-2 text-sm text-[#171717] focus:border-[#A83D42] focus:bg-white focus:outline-none"
                    />
                  </div>

                  <div>
                    <label htmlFor="prof-locale" className="block text-xs font-medium text-[#242323]">
                      Preferred Language
                    </label>
                    <select
                      id="prof-locale"
                      name="preferredLocale"
                      defaultValue={profile.preferredLocale}
                      className="mt-1.5 w-full rounded-xl border border-[#E8E3DC] bg-white px-3.5 py-2 text-sm text-[#171717] focus:border-[#A83D42] focus:outline-none"
                    >
                      <option value="en">English (Primary)</option>
                      <option value="bn">বাংলা (Scaffold)</option>
                    </select>
                  </div>

                  <button
                    type="submit"
                    disabled={profilePending}
                    className="rounded-full bg-[#171717] px-5 py-2.5 text-xs font-medium text-[#F8F6F2] transition-colors hover:bg-[#A83D42] disabled:opacity-50"
                  >
                    {profilePending ? 'Saving...' : 'Save Profile'}
                  </button>
                </form>
              </div>

              <ChangePasswordForm />
            </div>
          )}

          {activeTab === 'addresses' && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-serif text-2xl text-[#171717]">Saved Addresses</h2>
                  <p className="text-xs text-[#77736F]">
                    Used for spare-part deliveries and buyback device collection across Bangladesh.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowAddressForm((v) => !v)}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#A83D42] px-4 py-2 text-xs font-medium text-white hover:bg-[#8E2F34]"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{showAddressForm ? 'Cancel' : 'Add Address'}</span>
                </button>
              </div>

              {showAddressForm && (
                <form
                  action={addressAction}
                  className="space-y-4 rounded-2xl border border-[#E8E3DC] bg-white p-6"
                >
                  <StatusBanner state={addressState} radius="xl" />

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <Field label="Label" name="label" placeholder="Home / Repair Shop" required />
                    <Field label="Recipient Name" name="recipientName" required />
                    <Field label="BD Mobile" name="phone" placeholder="013–019XXXXXXXX" required />
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <div>
                      <label htmlFor="addr-division" className="block text-xs font-medium text-[#242323]">
                        Division
                      </label>
                      <select
                        id="addr-division"
                        name="division"
                        required
                        className="mt-1 w-full rounded-xl border border-[#E8E3DC] bg-white px-3 py-2 text-xs text-[#171717]"
                      >
                        {BD_DIVISIONS.map((div) => (
                          <option key={div} value={div}>
                            {div}
                          </option>
                        ))}
                      </select>
                    </div>
                    <Field label="District" name="district" placeholder="Dhaka" required />
                    <Field label="Area / Thana" name="area" placeholder="Mirpur-10" required />
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
                    <div className="sm:col-span-3">
                      <Field label="Street Address" name="streetAddress" placeholder="House, Road, Flat" required />
                    </div>
                    <Field label="Postal Code" name="postalCode" placeholder="1216" />
                  </div>

                  <label className="inline-flex items-center gap-2 text-xs text-[#242323]">
                    <input type="checkbox" name="isDefault" className="h-4 w-4 accent-[#A83D42]" />
                    <span>Set as default address</span>
                  </label>

                  <div>
                    <button
                      type="submit"
                      disabled={addressPending}
                      className="rounded-full bg-[#171717] px-5 py-2 text-xs font-medium text-[#F8F6F2] hover:bg-[#A83D42] disabled:opacity-50"
                    >
                      {addressPending ? 'Saving...' : 'Save Address'}
                    </button>
                  </div>
                </form>
              )}

              {addresses.length === 0 ? (
                <EmptyState
                  icon={MapPin}
                  title="No saved addresses yet"
                  description="Add a Bangladeshi delivery or buyback collection address to speed up checkout and submissions."
                />
              ) : (
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  {addresses.map((addr) => (
                    <div
                      key={addr.id}
                      className="flex flex-col justify-between rounded-2xl border border-[#E8E3DC] bg-white p-5"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.06em] text-[#171717]">
                            {addr.label}
                          </span>
                          {addr.isDefault && (
                            <span className="rounded-full bg-[#849B83]/18 px-2 py-0.5 font-mono text-[10px] text-[#2F4430]">
                              Default
                            </span>
                          )}
                        </div>
                        <p className="mt-2 text-sm font-medium text-[#171717]">
                          {addr.recipientName} · {addr.phone}
                        </p>
                        <p className="mt-1 text-xs leading-relaxed text-[#77736F]">
                          {addr.streetAddress}, {addr.area}, {addr.district}, {addr.division}
                          {addr.postalCode ? ` – ${addr.postalCode}` : ''}
                        </p>
                      </div>

                      <div className="mt-4 flex items-center justify-between border-t border-[#E8E3DC] pt-3">
                        {!addr.isDefault ? (
                          <button
                            type="button"
                            disabled={isMutating}
                            onClick={() =>
                              startTransition(() => {
                                void setDefaultAddressAction(addr.id);
                              })
                            }
                            className="text-[11px] font-medium text-[#A83D42] hover:underline"
                          >
                            Set as default
                          </button>
                        ) : (
                          <span className="text-[11px] text-[#77736F]">Primary address</span>
                        )}
                        <button
                          type="button"
                          disabled={isMutating}
                          onClick={() =>
                            startTransition(() => {
                              void deleteAddressAction(addr.id);
                            })
                          }
                          aria-label={`Delete ${addr.label}`}
                          className="rounded-lg p-1.5 text-[#77736F] hover:bg-[#F8F6F2] hover:text-[#A83D42]"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {activeTab === 'buybacks' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-serif text-2xl text-[#171717]">Your Buyback Submissions</h2>
                  <p className="text-xs text-[#77736F]">
                    Track inspection progress and accept or decline post-inspection offers.
                  </p>
                </div>
                <Link
                  href="/sell-electronics"
                  className="rounded-full bg-[#A83D42] px-4 py-2 text-xs font-medium text-white hover:bg-[#8E2F34]"
                >
                  + New Submission
                </Link>
              </div>
              {buybacks.length === 0 ? (
                <EmptyState
                  icon={Smartphone}
                  title="No buyback submissions yet"
                  description="Submit a damaged or unused phone, laptop, or component to receive a preliminary BDT estimate."
                  actionLabel="Sell Your Electronics"
                  actionHref="/sell-electronics"
                />
              ) : (
                <div className="divide-y divide-[#E8E3DC] rounded-2xl border border-[#E8E3DC] bg-white">
                  {buybacks.map((b) => {
                    const guidance = getBuybackNextStep(b.status);
                    return (
                      <div
                        key={b.id}
                        className="flex flex-col justify-between gap-3 p-4 text-xs sm:flex-row sm:items-center sm:p-5"
                      >
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-[10.5px] font-semibold text-[#A83D42]">
                              {b.referenceCode}
                            </span>
                            <span
                              className={`rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-medium ${getToneBadgeClasses(
                                getBuybackBadgeTone(b.status)
                              )}`}
                            >
                              {BUYBACK_STATUS_LABELS[b.status] ?? b.status}
                            </span>
                          </div>
                          <p className="text-sm font-medium text-[#171717]">
                            {b.brandName} {b.modelName}
                          </p>
                          <p className="text-[11px] text-[#77736F]">
                            {guidance.headline}
                            {b.latestOfferBdt !== null &&
                              ` · Latest ${b.latestOfferStage} offer: ${formatBdt(b.latestOfferBdt)}`}
                          </p>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          {isBuybackInvoiceEligible(
                            b.status,
                            b.latestOfferStatus === 'accepted'
                          ) && (
                            <Link
                              href={`/track-request/${b.id}/invoice`}
                              className="inline-flex shrink-0 items-center justify-center rounded-full border border-[#849B83]/45 bg-[#849B83]/15 px-3.5 py-2 font-medium text-[#2F4430] hover:bg-[#849B83]/25"
                            >
                              Receipt
                            </Link>
                          )}
                          {(CUSTOMER_EDITABLE_BUYBACK_STATUSES.has(b.status) ||
                            CUSTOMER_CANCELLABLE_BUYBACK_STATUSES.has(b.status)) && (
                            <Link
                              href={`/track-request?ref=${encodeURIComponent(b.referenceCode)}`}
                              className="inline-flex shrink-0 items-center justify-center rounded-full border border-amber-300 bg-amber-50 px-3.5 py-2 font-medium text-amber-900 hover:bg-amber-100"
                            >
                              {CUSTOMER_EDITABLE_BUYBACK_STATUSES.has(b.status)
                                ? 'Edit / Withdraw'
                                : 'Withdraw'}
                            </Link>
                          )}
                          <Link
                            href={`/track-request?ref=${encodeURIComponent(b.referenceCode)}`}
                            className={`inline-flex shrink-0 items-center justify-center rounded-full px-4 py-2 font-medium transition-colors ${
                              b.status === 'final_offered'
                                ? 'bg-[#A83D42] text-white hover:bg-[#8E2F34]'
                                : 'border border-[#E8E3DC] bg-[#F8F6F2] text-[#171717] hover:border-[#A83D42] hover:text-[#A83D42]'
                            }`}
                          >
                            {b.status === 'final_offered' ? 'Review Final Offer' : 'Track / Details'}
                          </Link>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {activeTab === 'orders' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-serif text-2xl text-[#171717]">Your Orders &amp; Refunds</h2>
                  <p className="text-xs text-[#77736F]">
                    View real order timelines, payment verification, delivery tracking, and refund claims.
                  </p>
                </div>
                <Link
                  href="/parts"
                  className="rounded-full bg-[#A83D42] px-4 py-2 text-xs font-medium text-white hover:bg-[#8E2F34]"
                >
                  Browse Spare Parts
                </Link>
              </div>
              {orders.length === 0 ? (
                <EmptyState
                  icon={Package}
                  title="No orders placed yet"
                  description="Explore graded spare parts with transparent test notes and place your first Cash on Delivery order."
                  actionLabel="Explore Marketplace"
                  actionHref="/parts"
                />
              ) : (
                <div className="divide-y divide-[#E8E3DC] rounded-2xl border border-[#E8E3DC] bg-white">
                  {orders.map((o) => (
                    <div
                      key={o.id}
                      className="flex flex-col justify-between gap-3 p-4 text-xs sm:flex-row sm:items-center sm:p-5"
                    >
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-[10.5px] font-semibold text-[#A83D42]">
                            {o.orderNumber}
                          </span>
                          <span
                            className={`rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-medium ${getToneBadgeClasses(
                              getOrderBadgeTone(o.status)
                            )}`}
                          >
                            {formatOrderStatus(o.status)}
                          </span>
                        </div>
                        <p className="text-sm font-medium text-[#171717]">
                          {o.itemCount} unit(s) ·{' '}
                          <span className="font-mono">{formatBdt(o.totalBdt)}</span>
                        </p>
                        <p className="text-[11px] text-[#77736F]">
                          Payment:{' '}
                          <strong className="font-medium text-[#242323]">
                            {formatPaymentStatus(o.paymentStatus)}
                          </strong>{' '}
                          · {new Date(o.createdAt).toLocaleDateString('en-BD', { dateStyle: 'medium' })}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        {isOrderInvoiceEligible(o.status) && (
                          <Link
                            href={`/orders/${o.id}/invoice`}
                            className="inline-flex shrink-0 items-center justify-center rounded-full border border-[#849B83]/45 bg-[#849B83]/15 px-3.5 py-2 font-medium text-[#2F4430] hover:bg-[#849B83]/25"
                          >
                            Invoice
                          </Link>
                        )}
                        <Link
                          href={`/orders/${o.id}`}
                          className="inline-flex shrink-0 items-center justify-center rounded-full border border-[#E8E3DC] bg-[#F8F6F2] px-4 py-2 font-medium text-[#171717] transition-colors hover:border-[#A83D42] hover:text-[#A83D42]"
                        >
                          View Details
                        </Link>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {activeTab === 'repairs' && (
            <CustomerRepairsPanel items={repairs} error={repairsError} />
          )}

          {activeTab === 'requests' && (
            <CustomerPartRequestsPanel items={partRequests} error={partRequestsError} />
          )}

          {activeTab === 'messages' && (
            <div className="space-y-6">
              <CustomerMessagesPanel
                result={messagingResult}
                orderOptions={orders.map((o) => ({
                  type: 'order',
                  id: o.id,
                  label: o.orderNumber,
                }))}
                buybackOptions={buybacks.map((b) => ({
                  type: 'buyback',
                  id: b.id,
                  label: `${b.referenceCode} (${b.brandName} ${b.modelName})`,
                }))}
              />
              {disputes.length > 0 && (
                <section className="rounded-3xl border border-[#E8E3DC] bg-white p-6">
                  <h3 className="font-serif text-2xl text-[#171717]">Escalated Issues &amp; Disputes</h3>
                  <ul className="mt-4 divide-y divide-[#E8E3DC] text-xs">
                    {disputes.map((d) => (
                      <li key={d.id} className="space-y-1 py-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-mono font-semibold text-[#171717]">
                            {d.referenceCode || d.entityType} ·{' '}
                            {DISPUTE_CATEGORY_LABELS[d.category as keyof typeof DISPUTE_CATEGORY_LABELS] ?? d.category}
                          </span>
                          <span className="rounded-full bg-[#F8F6F2] px-2.5 py-0.5 font-mono text-[10px] uppercase text-[#242323]">
                            {DISPUTE_STATUS_LABELS[d.status]}
                          </span>
                        </div>
                        <p className="text-[#242323]">{d.summary}</p>
                        {d.resolutionNote && (
                          <p className="rounded-xl bg-[#849B83]/12 p-2.5 text-[#2F4430]">
                            <strong>Resolution:</strong> {d.resolutionNote}
                          </p>
                        )}
                      </li>
                    ))}
                  </ul>
                </section>
              )}
            </div>
          )}

          {activeTab === 'notifications' && (
            <NotificationList items={notifications} />
          )}

          {activeTab === 'preferences' && preferencesData && notificationPrefsData && loyaltyData && (
            <CustomerPreferencesPanel
              preferences={preferencesData.preferences}
              preferencesMigrationPending={preferencesData.migrationPending}
              notificationPreferences={notificationPrefsData.preferences}
              notifMigrationPending={notificationPrefsData.migrationPending}
              externalChannels={externalChannels}
              loyaltyData={loyaltyData}
            />
          )}
        </div>
      </div>
    </div>
  );
}

function QuickActionCard({
  title,
  body,
  href,
  cta,
  icon: Icon,
}: {
  title: string;
  body: string;
  href: string;
  cta: string;
  icon: typeof User;
}) {
  return (
    <div className="flex flex-col justify-between rounded-2xl border border-[#E8E3DC] bg-white p-5 transition-colors hover:border-[#A83D42]/35">
      <div>
        <Icon className="h-5 w-5 text-[#A83D42]" aria-hidden="true" />
        <h3 className="mt-3 text-sm font-semibold text-[#171717]">{title}</h3>
        <p className="mt-1 text-xs leading-relaxed text-[#77736F]">{body}</p>
      </div>
      <Link
        href={href}
        className="mt-4 inline-flex items-center gap-1 text-xs font-medium text-[#A83D42] hover:underline"
      >
        <span>{cta}</span>
        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
      </Link>
    </div>
  );
}

function Field({
  label,
  name,
  placeholder,
  required,
}: {
  label: string;
  name: string;
  placeholder?: string;
  required?: boolean;
}) {
  return (
    <div>
      <label htmlFor={`addr-${name}`} className="block text-xs font-medium text-[#242323]">
        {label}
      </label>
      <input
        id={`addr-${name}`}
        name={name}
        type="text"
        required={required}
        placeholder={placeholder}
        className="mt-1 w-full rounded-xl border border-[#E8E3DC] bg-[#F8F6F2]/40 px-3 py-2 text-xs text-[#171717] focus:border-[#A83D42] focus:bg-white focus:outline-none"
      />
    </div>
  );
}
