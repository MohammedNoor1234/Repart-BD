'use client';

import { useActionState, useState, useTransition } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import {
  AlertCircle,
  ArrowRight,
  ArrowUpRight,
  Bell,
  ClipboardList,
  Compass,
  MapPin,
  Menu,
  MessageSquare,
  Package,
  PackageSearch,
  Plus,
  Search,
  Settings,
  ShoppingBag,
  Smartphone,
  Store,
  Trash2,
  User,
  Wrench,
  X,
} from 'lucide-react';
import { CustomerPreferencesPanel } from '@/components/dashboard/CustomerPreferencesPanel';
import { FilterSelect } from '@/components/marketplace/FilterSelect';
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
import { StatusBanner } from '@/components/shared/StatusBanner';
import { EmptyState } from '@/components/shared/EmptyState';
import { NotificationList } from '@/components/notifications/NotificationList';
import { CustomerMessagesPanel } from '@/components/messages/CustomerMessagesPanel';
import type { MessagingLoadResult } from '@/lib/messages/queries';
import {
  createAddressAction,
  deleteAddressAction,
  setDefaultAddressAction,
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
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [chartMode, setChartMode] = useState<'all' | 'open'>('all');
  const [showAddressForm, setShowAddressForm] = useState(false);

  function setActiveTab(tab: TabKey) {
    setActiveTabState(tab);
    setMobileMenuOpen(false);
    if (typeof window !== 'undefined') {
      const nextUrl = tab === 'overview' ? '/dashboard' : `/dashboard?tab=${tab}`;
      window.history.replaceState(null, '', nextUrl);
    }
  }
  const [addressState, addressAction, addressPending] = useActionState(
    createAddressAction,
    INITIAL_STATE
  );
  const [isMutating, startTransition] = useTransition();

  const recentOrders = orders.slice(0, 3);
  const recentBuybacks = buybacks.slice(0, 3);
  const recentAlerts = notifications.slice(0, 3);

  const initials = (profile.fullName || profile.email || 'RP')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('') || 'RP';

  const openOrdersCount = orders.filter(
    (o) => !['delivered', 'cancelled', 'refunded'].includes(o.status)
  ).length;
  const openBuybacksCount = buybacks.filter(
    (b) => !['paid', 'rejected', 'returned', 'cancelled', 'closed'].includes(b.status)
  ).length;
  const openRepairsCount = repairs.filter(
    (r) => !['completed', 'rejected', 'cancelled'].includes(r.status)
  ).length;
  const openPartRequestsCount = partRequests.filter(
    (r) => !['fulfilled', 'closed', 'cancelled', 'rejected'].includes(String(r.status ?? ''))
  ).length;

  const totalTracked = orders.length + buybacks.length + repairs.length;
  const completedTracked =
    orders.filter((o) => o.status === 'delivered').length +
    buybacks.filter((b) => ['paid', 'closed', 'recovered'].includes(b.status)).length +
    repairs.filter((r) => r.status === 'completed').length;
  const completionPct = totalTracked > 0 ? Math.round((completedTracked / totalTracked) * 100) : 0;

  const chartBars =
    chartMode === 'all'
      ? [
          { label: 'Orders', value: counts.orders },
          { label: 'Buybacks', value: counts.buybacks },
          { label: 'Repairs', value: counts.repairs ?? 0 },
          { label: 'Requests', value: counts.partRequests ?? 0 },
          { label: 'Refunds', value: counts.refunds ?? 0 },
          { label: 'Alerts', value: counts.unreadNotifications },
        ]
      : [
          { label: 'Orders', value: openOrdersCount },
          { label: 'Buybacks', value: openBuybacksCount },
          { label: 'Repairs', value: openRepairsCount },
          { label: 'Requests', value: openPartRequestsCount },
          { label: 'Alerts', value: counts.unreadNotifications },
        ];
  const maxBar = Math.max(1, ...chartBars.map((b) => b.value));

  const renderSidebarContent = () => (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between px-4 pb-5 pt-2">
        <div>
          <span className="block text-[16px] font-semibold tracking-[-0.02em] text-[#171717]">
            RePart BD
          </span>
          <span className="font-mono text-[9.5px] uppercase tracking-[0.12em] text-[#77736F]">
            Customer Portal
          </span>
        </div>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          aria-label="Close dashboard menu"
          className="inline-flex h-8 w-8 items-center justify-center rounded-full text-[#77736F] hover:bg-[#F2EFEA] lg:hidden"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <div
        role="tablist"
        aria-label="Dashboard sections"
        className="flex-1 space-y-1 overflow-y-auto px-2"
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
              className={`press-feedback relative flex w-full items-center justify-between gap-2 rounded-full px-3.5 py-2.5 text-left text-[12.5px] font-medium transition-colors ${
                active
                  ? 'text-[#F8F6F2]'
                  : 'text-[#64635E] hover:bg-[#F3F0EA] hover:text-[#171717]'
              }`}
            >
              {active && (
                <motion.span
                  layoutId="dashboard-sidebar-pill"
                  transition={{ type: 'spring', stiffness: 330, damping: 30, mass: 0.8 }}
                  className="absolute inset-0 z-0 rounded-full bg-[#171717] shadow-sm"
                />
              )}
              <span className="relative z-10 flex min-w-0 items-center gap-2.5">
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="truncate">{t.label}</span>
              </span>
              {badge !== null && (
                <span
                  className={`relative z-10 inline-flex h-5 min-w-[20px] shrink-0 items-center justify-center rounded-full px-1.5 font-mono text-[10px] font-semibold ${
                    active
                      ? 'bg-white/20 text-white'
                      : t.key === 'notifications'
                        ? 'bg-[#FDE9EA] text-[#A83D42]'
                        : 'bg-[#F0ECE5] text-[#4A4945]'
                  }`}
                >
                  {badge}
                </span>
              )}
            </button>
          );
        })}

        <div className="my-3 border-t border-[#ECE7DF] pt-3">
          <Link
            href="/cart"
            className="flex items-center gap-2.5 rounded-full px-3.5 py-2 text-[12.5px] font-medium text-[#64635E] transition-colors hover:bg-[#F3F0EA] hover:text-[#171717]"
          >
            <ShoppingBag className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>My Cart</span>
          </Link>
          <Link
            href="/seller"
            className="flex items-center gap-2.5 rounded-full px-3.5 py-2 text-[12.5px] font-medium text-[#64635E] transition-colors hover:bg-[#F3F0EA] hover:text-[#171717]"
          >
            <Store className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Seller Portal</span>
          </Link>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-[82vh] bg-[#F4F1EC] py-5 sm:py-7 lg:py-8">
      <div className="mx-auto max-w-[1384px] px-4 sm:px-7 lg:px-10">
        {/* Airy rounded workspace shell inspired by modern minimal SaaS dashboards */}
        <div className="flex min-h-[720px] overflow-hidden rounded-[26px] border border-[#E5E1D8] bg-[#FAF8F5] shadow-[0_24px_64px_-28px_rgba(23,23,23,0.14)]">
          {/* Desktop persistent left sidebar */}
          <aside className="hidden w-[240px] shrink-0 border-r border-[#ECE7DF] bg-white/85 px-2.5 py-4 lg:block">
            {renderSidebarContent()}
          </aside>

          {/* Mobile slide-over drawer */}
          {mobileMenuOpen && (
            <div className="fixed inset-0 z-50 flex lg:hidden">
              <div
                className="fixed inset-0 bg-black/45 backdrop-blur-xs"
                onClick={() => setMobileMenuOpen(false)}
                aria-hidden="true"
              />
              <aside className="relative z-10 h-full w-[268px] max-w-[85vw] bg-white p-3 shadow-2xl">
                {renderSidebarContent()}
              </aside>
            </div>
          )}

          {/* Main Workspace Area */}
          <div className="flex min-w-0 flex-1 flex-col">
            {/* Compact Workspace Header Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#ECE7DF] bg-white/70 px-4 py-3.5 sm:px-7">
              <div className="flex min-w-0 items-center gap-3">
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(true)}
                  aria-label="Open dashboard menu"
                  className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#E5E1D8] bg-white text-[#171717] lg:hidden"
                >
                  <Menu className="h-4 w-4" aria-hidden="true" />
                </button>

                <form
                  action="/parts"
                  method="GET"
                  role="search"
                  className="flex w-full items-center gap-2 rounded-full border border-[#ECE7DF] bg-[#F8F6F2] px-3.5 py-2 focus-within:border-[#171717]/35 sm:w-[270px] md:w-[320px]"
                >
                  <Search className="h-3.5 w-3.5 shrink-0 text-[#77736F]" aria-hidden="true" />
                  <input
                    type="search"
                    name="q"
                    placeholder="Search spare parts, brands..."
                    aria-label="Search spare parts"
                    className="min-w-0 flex-1 bg-transparent text-[12.5px] text-[#171717] placeholder:text-[#77736F] focus:outline-none focus-visible:outline-none"
                  />
                </form>
              </div>

              <div className="flex items-center gap-2.5 sm:gap-3">
                <button
                  type="button"
                  onClick={() => setActiveTab('notifications')}
                  aria-label={`Open notifications (${counts.unreadNotifications} unread)`}
                  className="relative inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#ECE7DF] bg-white text-[#171717] transition-colors hover:border-[#171717]/40"
                >
                  <Bell className="h-4 w-4" aria-hidden="true" />
                  {counts.unreadNotifications > 0 && (
                    <span className="absolute -top-0.5 -right-0.5 inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-amber-400 px-1 font-mono text-[9.5px] font-bold text-[#171717]">
                      {counts.unreadNotifications}
                    </span>
                  )}
                </button>

                <Link
                  href="/profile"
                  title="Open Profile & Security"
                  className="flex items-center gap-2.5 rounded-full py-1 pr-2 pl-1 text-left transition-colors hover:bg-[#F3F0EA]"
                >
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#171717] font-mono text-[11px] font-semibold text-[#F8F6F2]">
                    {initials}
                  </span>
                  <span className="hidden leading-tight sm:block">
                    <span className="block max-w-[140px] truncate text-[12.5px] font-semibold text-[#171717]">
                      {profile.fullName || 'Customer'}
                    </span>
                    <span className="block font-mono text-[9.5px] uppercase tracking-[0.06em] text-[#77736F]">
                      {roles[0] ?? 'customer'}
                    </span>
                  </span>
                </Link>
              </div>
            </div>

            {/* Inner Padded Canvas */}
            <div className="flex-1 p-4 sm:p-6 lg:p-8">
              {/* Non-fatal section load warning */}
              {loadWarning && (
                <div
                  role="alert"
                  className="mb-5 flex items-start gap-2 rounded-2xl border border-[#A83D42]/35 bg-[#A83D42]/[0.06] p-3.5 text-xs text-[#8E2F34]"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{loadWarning}</span>
                </div>
              )}

              {/* Content Panels */}
              <motion.div
                key={activeTab}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
              >
                {activeTab === 'overview' && (
                  <div className="space-y-6">
                    {/* Overview Title Row */}
                    <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
                      <div>
                        <h1 className="text-[28px] font-semibold tracking-[-0.025em] text-[#171717] sm:text-[32px]">
                          Dashboard
                        </h1>
                        <p className="mt-0.5 text-[13px] text-[#77736F]">
                          Welcome back! Here&apos;s what&apos;s happening with your account today.
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2.5">
                        <Link
                          href="/sell-electronics"
                          className="press-feedback inline-flex w-fit shrink-0 items-center gap-1.5 rounded-full border border-[#E5E1D8] bg-white px-5 py-2.5 text-xs font-medium text-[#171717] transition-colors hover:border-[#A83D42] hover:text-[#A83D42]"
                        >
                          <Smartphone className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Sell Parts</span>
                        </Link>
                        <Link
                          href="/request-part"
                          className="press-feedback inline-flex w-fit shrink-0 items-center gap-1.5 rounded-full bg-[#171717] px-5 py-2.5 text-xs font-medium text-[#F8F6F2] transition-colors hover:bg-[#A83D42]"
                        >
                          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Request Part</span>
                        </Link>
                      </div>
                    </div>

                    {/* 4 Pastel Quick-Action Tiles (inspired by reference) */}
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
                      {[
                        {
                          title: 'Browse Spare Parts',
                          body: 'Explore graded RAM, SSDs & displays',
                          href: '/parts',
                          bg: 'bg-[#EDF3FA] hover:bg-[#E3ECF7]',
                          icon: Package,
                        },
                        {
                          title: 'Track Requests',
                          body: 'Check RPO, RPB & RPR status',
                          href: '/track-request',
                          bg: 'bg-[#FCF5E6] hover:bg-[#F7ECD6]',
                          icon: Compass,
                        },
                        {
                          title: 'Book a Repair',
                          body: 'Track phone, laptop or panel work',
                          href: '/repairs',
                          bg: 'bg-[#ECF6EE] hover:bg-[#E0F0E3]',
                          icon: Wrench,
                        },
                        {
                          title: 'Open My Cart',
                          body: 'Review saved parts & checkout',
                          href: '/cart',
                          bg: 'bg-[#F1EFFA] hover:bg-[#E6E2F6]',
                          icon: ShoppingBag,
                        },
                      ].map((tile) => (
                        <Link
                          key={tile.href}
                          href={tile.href}
                          className={`group flex items-start justify-between gap-2 rounded-2xl p-4 transition-colors ${tile.bg}`}
                        >
                          <div className="min-w-0">
                            <p className="text-[13px] font-semibold tracking-[-0.01em] text-[#171717]">
                              {tile.title}
                            </p>
                            <p className="mt-1 truncate text-[11px] text-[#64635E]">{tile.body}</p>
                          </div>
                          <ArrowUpRight
                            className="h-4 w-4 shrink-0 text-[#4A4945] transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                            aria-hidden="true"
                          />
                        </Link>
                      ))}
                    </div>

                    {/* Asymmetric 8/4 Split Grid */}
                    <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
                      {/* LEFT: 2×3 Crisp Metric Cards + Real Activity Bar Chart */}
                      <div className="space-y-5 xl:col-span-8">
                        <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3">
                          {[
                            {
                              label: 'Orders Placed',
                              value: String(counts.orders),
                              hint: `${openOrdersCount} open`,
                              tab: 'orders' as TabKey,
                              tone: 'text-[#2F4430]',
                            },
                            {
                              label: 'Buybacks',
                              value: String(counts.buybacks),
                              hint: buybacks.some((b) => b.status === 'final_offered')
                                ? 'Offer awaiting decision'
                                : `${openBuybacksCount} active`,
                              tab: 'buybacks' as TabKey,
                              tone: buybacks.some((b) => b.status === 'final_offered')
                                ? 'text-[#A83D42]'
                                : 'text-[#2F4430]',
                            },
                            {
                              label: 'Part Requests',
                              value: counts.partRequests === null ? '—' : String(counts.partRequests),
                              hint: counts.partRequests === null ? 'Unavailable' : `${openPartRequestsCount} open`,
                              tab: 'requests' as TabKey,
                              tone: 'text-[#64635E]',
                            },
                            {
                              label: 'Repairs',
                              value: counts.repairs === null || counts.repairs === undefined ? '—' : String(counts.repairs),
                              hint: counts.repairs === null ? 'Unavailable' : `${openRepairsCount} active`,
                              tab: 'repairs' as TabKey,
                              tone: 'text-[#64635E]',
                            },
                            {
                              label: 'Refund Claims',
                              value: counts.refunds === null ? '—' : String(counts.refunds),
                              hint: counts.refunds === null ? 'Unavailable' : 'Linked to orders',
                              tab: 'orders' as TabKey,
                              tone: 'text-[#64635E]',
                            },
                            {
                              label: 'Unread Alerts',
                              value: String(counts.unreadNotifications),
                              hint: counts.unreadNotifications > 0 ? 'Needs review' : 'All caught up',
                              tab: 'notifications' as TabKey,
                              tone: counts.unreadNotifications > 0 ? 'text-[#A83D42]' : 'text-[#2F4430]',
                            },
                          ].map((m) => (
                            <button
                              key={m.label}
                              type="button"
                              onClick={() => setActiveTab(m.tab)}
                              className="flex flex-col justify-between rounded-2xl border border-[#EFEBE4] bg-white p-5 text-left transition-all duration-150 hover:border-[#D9D2C6] hover:shadow-[0_10px_28px_-14px_rgba(23,23,23,0.12)]"
                            >
                              <span className="text-[12px] font-medium text-[#64635E]">
                                {m.label}
                              </span>
                              <span className="mt-3 font-mono text-[30px] font-semibold leading-none tracking-[-0.03em] text-[#171717] sm:text-[34px]">
                                {m.value}
                              </span>
                              <span className={`mt-3 text-[11px] font-medium ${m.tone}`}>
                                {m.hint}
                              </span>
                            </button>
                          ))}
                        </div>

                        {/* Pure-CSS Real Activity Overview Bar Chart */}
                        <section className="rounded-2xl border border-[#EFEBE4] bg-white p-5 sm:p-6">
                          <div className="flex flex-wrap items-center justify-between gap-3">
                            <div>
                              <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-[#171717]">
                                Activity Summary
                              </h2>
                              <p className="text-[11.5px] text-[#77736F]">
                                Live counts from your RePart BD account records
                              </p>
                            </div>
                            <div className="inline-flex items-center gap-1 rounded-full border border-[#ECE7DF] bg-[#F8F6F2] p-1">
                              {(['all', 'open'] as const).map((mode) => (
                                <button
                                  key={mode}
                                  type="button"
                                  onClick={() => setChartMode(mode)}
                                  className={`relative rounded-full px-3.5 py-1 text-[11.5px] font-medium capitalize transition-colors ${
                                    chartMode === mode
                                      ? 'text-[#F8F6F2]'
                                      : 'text-[#64635E] hover:text-[#171717]'
                                  }`}
                                >
                                  {chartMode === mode && (
                                    <motion.span
                                      layoutId="dashboard-chart-toggle"
                                      transition={{ type: 'spring', stiffness: 330, damping: 28 }}
                                      className="absolute inset-0 z-0 rounded-full bg-[#171717]"
                                    />
                                  )}
                                  <span className="relative z-10">
                                    {mode === 'all' ? 'All Records' : 'Active Only'}
                                  </span>
                                </button>
                              ))}
                            </div>
                          </div>

                          <div className="mt-6 grid h-[190px] grid-cols-6 items-end gap-3 border-b border-[#EFEBE4] pb-3 sm:gap-5">
                            {chartBars.map((bar) => {
                              const heightPct =
                                bar.value > 0 ? Math.max(14, Math.round((bar.value / maxBar) * 100)) : 6;
                              return (
                                <div key={bar.label} className="flex h-full flex-col items-center justify-end gap-1.5">
                                  <span className="font-mono text-[11px] font-semibold text-[#171717]">
                                    {bar.value}
                                  </span>
                                  <div
                                    className="w-full max-w-[48px] rounded-t-xl transition-all duration-300"
                                    style={{
                                      height: `${heightPct}%`,
                                      background:
                                        bar.value > 0
                                          ? 'linear-gradient(180deg, #F5C76A 0%, #FCE9B8 100%)'
                                          : '#F1EDE6',
                                    }}
                                  />
                                </div>
                              );
                            })}
                          </div>
                          <div className="mt-2.5 grid grid-cols-6 gap-3 text-center text-[11px] text-[#77736F] sm:gap-5">
                            {chartBars.map((bar) => (
                              <span key={bar.label} className="truncate">
                                {bar.label}
                              </span>
                            ))}
                          </div>
                        </section>
                      </div>

                      {/* RIGHT: Account Insights + Completion Bar + Recent Alerts */}
                      <div className="space-y-5 xl:col-span-4">
                        <section className="rounded-2xl border border-[#EFEBE4] bg-white p-5">
                          <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-[#171717]">
                            Account Insights
                          </h2>

                          <div className="mt-4 space-y-2.5">
                            {[
                              { label: 'Saved Addresses', sub: 'Delivery profiles', val: addresses.length, icon: MapPin, bg: 'bg-[#EDF3FA] text-[#2F5C8F]' },
                              { label: 'Recent Orders', sub: 'Total placed', val: counts.orders, icon: Package, bg: 'bg-[#FCF5E6] text-[#8F6518]' },
                              { label: 'Buyback Submissions', sub: 'Devices sent', val: counts.buybacks, icon: Smartphone, bg: 'bg-[#ECF6EE] text-[#2F5C38]' },
                            ].map((row) => {
                              const RowIcon = row.icon;
                              return (
                                <div key={row.label} className="flex items-center justify-between gap-3">
                                  <div className="flex items-center gap-2.5">
                                    <span className={`flex h-9 w-9 items-center justify-center rounded-full ${row.bg}`}>
                                      <RowIcon className="h-4 w-4" aria-hidden="true" />
                                    </span>
                                    <div className="leading-tight">
                                      <p className="text-[12.5px] font-medium text-[#171717]">{row.label}</p>
                                      <p className="text-[10.5px] text-[#77736F]">{row.sub}</p>
                                    </div>
                                  </div>
                                  <span className="font-mono text-[14px] font-semibold text-[#171717]">
                                    {row.val}
                                  </span>
                                </div>
                              );
                            })}
                          </div>

                          {/* Recent Orders / Buybacks */}
                          <div className="mt-5 border-t border-[#EFEBE4] pt-4">
                            <div className="flex items-center justify-between">
                              <h3 className="text-[12.5px] font-semibold text-[#171717]">Recent Activity</h3>
                              <button
                                type="button"
                                onClick={() => setActiveTab('orders')}
                                className="text-[11px] font-medium text-[#A83D42] hover:underline"
                              >
                                View all
                              </button>
                            </div>
                            {recentOrders.length === 0 && recentBuybacks.length === 0 ? (
                              <p className="mt-2.5 text-[11.5px] text-[#77736F]">
                                No orders or buyback requests yet.
                              </p>
                            ) : (
                              <div className="mt-2.5 space-y-2.5">
                                {recentOrders.slice(0, 2).map((o) => (
                                  <Link
                                    key={o.id}
                                    href={`/orders/${o.id}`}
                                    className="flex items-center justify-between gap-2 rounded-xl px-2 py-1.5 text-xs hover:bg-[#F8F6F2]"
                                  >
                                    <div className="min-w-0">
                                      <p className="truncate font-medium text-[#171717]">{o.orderNumber}</p>
                                      <p className="text-[10.5px] text-[#77736F]">{formatOrderStatus(o.status)}</p>
                                    </div>
                                    <span className="shrink-0 font-mono font-semibold text-[#2F4430]">
                                      {formatBdt(o.totalBdt)}
                                    </span>
                                  </Link>
                                ))}
                                {recentBuybacks.slice(0, 2).map((b) => (
                                  <Link
                                    key={b.id}
                                    href={`/track-request?ref=${encodeURIComponent(b.referenceCode)}`}
                                    className="flex items-center justify-between gap-2 rounded-xl px-2 py-1.5 text-xs hover:bg-[#F8F6F2]"
                                  >
                                    <div className="min-w-0">
                                      <p className="truncate font-medium text-[#171717]">
                                        {b.brandName} {b.modelName}
                                      </p>
                                      <p className="text-[10.5px] text-[#77736F]">
                                        {BUYBACK_STATUS_LABELS[b.status] ?? b.status}
                                      </p>
                                    </div>
                                    <ArrowRight className="h-3.5 w-3.5 shrink-0 text-[#77736F]" aria-hidden="true" />
                                  </Link>
                                ))}
                              </div>
                            )}
                          </div>

                          {/* Honest Completion Bar */}
                          <div className="mt-5 border-t border-[#EFEBE4] pt-4">
                            <div className="flex items-center justify-between text-[12px]">
                              <span className="font-medium text-[#171717]">Completion Rate</span>
                              <span className="font-mono font-semibold text-[#2F5C38]">
                                {totalTracked > 0 ? `${completionPct}%` : '—'}
                              </span>
                            </div>
                            <div className="mt-2 h-2 overflow-hidden rounded-full bg-[#F1EDE6]">
                              <div
                                className="h-full rounded-full bg-[#5EA876] transition-all duration-300"
                                style={{ width: `${totalTracked > 0 ? completionPct : 0}%` }}
                              />
                            </div>
                            <p className="mt-1.5 text-[10.5px] text-[#77736F]">
                              {totalTracked > 0
                                ? `${completedTracked} of ${totalTracked} tracked orders, buybacks & repairs completed.`
                                : 'Place an order or submit a request to track completion.'}
                            </p>
                          </div>
                        </section>

                        {/* Recent Alerts Card */}
                        <section className="rounded-2xl border border-[#EFEBE4] bg-white p-5">
                          <div className="flex items-center justify-between">
                            <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-[#171717]">
                              Latest Alerts
                            </h2>
                            <button
                              type="button"
                              onClick={() => setActiveTab('notifications')}
                              className="text-[11px] font-medium text-[#A83D42] hover:underline"
                            >
                              Inbox →
                            </button>
                          </div>
                          {recentAlerts.length === 0 ? (
                            <p className="mt-3 text-[12px] text-[#77736F]">
                              You are all caught up — no notifications right now.
                            </p>
                          ) : (
                            <ul className="mt-3 space-y-2.5">
                              {recentAlerts.map((n) => (
                                <li key={n.id} className="flex items-start justify-between gap-2 text-xs">
                                  <div className="min-w-0">
                                    <p className="truncate font-medium text-[#171717]">{n.title}</p>
                                    <p className="line-clamp-1 text-[10.5px] text-[#77736F]">{n.body}</p>
                                  </div>
                                  <span
                                    className={`shrink-0 rounded-full px-2 py-0.5 font-mono text-[9.5px] font-medium ${
                                      n.isRead
                                        ? 'bg-[#F1EDE6] text-[#64635E]'
                                        : 'bg-[#ECF6EE] text-[#2F5C38]'
                                    }`}
                                  >
                                    {n.isRead ? 'Read' : 'New'}
                                  </span>
                                </li>
                              ))}
                            </ul>
                          )}
                        </section>
                      </div>
                    </div>

                    <CustomerPartnerStatusSummary applications={partnerApplications} />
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
                    <Field label="BD Mobile" name="phone" placeholder="01XXXXXXXXX or +8801XXXXXXXXX" required />
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <div>
                      <label htmlFor="addr-division" className="block text-xs font-medium text-[#242323]">
                        Division
                      </label>
                      <div className="mt-1">
                        <FilterSelect
                          id="addr-division"
                          name="division"
                          ariaLabel="Select division"
                          variant="field"
                          defaultValue={BD_DIVISIONS[0]}
                          options={BD_DIVISIONS.map((div) => ({ value: div, label: div }))}
                        />
                      </div>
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
              </motion.div>
            </div>
          </div>
        </div>
      </div>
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
