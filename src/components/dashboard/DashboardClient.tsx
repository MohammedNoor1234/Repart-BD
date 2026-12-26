'use client';

import { useActionState, useState, useTransition } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  Bell,
  CheckCircle2,
  ClipboardList,
  LogOut,
  MapPin,
  Package,
  Plus,
  RotateCcw,
  ShieldCheck,
  Smartphone,
  Trash2,
  User,
} from 'lucide-react';
import {
  createAddressAction,
  deleteAddressAction,
  setDefaultAddressAction,
  signOutAction,
  updateProfileAction,
  type AuthActionState,
} from '@/lib/auth/actions';
import { BD_DIVISIONS } from '@/lib/domain/auth-validation';
import { BUYBACK_STATUS_LABELS } from '@/lib/domain/status';
import { formatBdt } from '@/lib/domain/pricing';
import type { AppRole, BuybackListRow, ProfileSummary } from '@/types/domain';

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
  refunds: number;
  partRequests: number;
  unreadNotifications: number;
}

interface DashboardNotification {
  id: string;
  title: string;
  body: string;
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
  isStaff: boolean;
  addresses: SavedAddress[];
  counts: DashboardCounts;
  buybacks?: BuybackListRow[];
  orders?: DashboardOrderSummary[];
  notifications?: DashboardNotification[];
}

type TabKey = 'overview' | 'profile' | 'addresses' | 'buybacks' | 'orders' | 'notifications';

const INITIAL_STATE: AuthActionState = { status: 'idle' };

const TABS: { key: TabKey; label: string; icon: typeof User }[] = [
  { key: 'overview', label: 'Overview', icon: ClipboardList },
  { key: 'profile', label: 'Profile', icon: User },
  { key: 'addresses', label: 'Addresses', icon: MapPin },
  { key: 'buybacks', label: 'Buybacks', icon: Smartphone },
  { key: 'orders', label: 'Orders & Refunds', icon: Package },
  { key: 'notifications', label: 'Notifications', icon: Bell },
];

export function DashboardClient({
  profile,
  roles,
  isStaff,
  addresses,
  counts,
  buybacks = [],
  orders = [],
  notifications = [],
}: DashboardClientProps) {
  const [activeTab, setActiveTab] = useState<TabKey>('overview');
  const [showAddressForm, setShowAddressForm] = useState(false);
  const [profileState, profileAction, profilePending] = useActionState(
    updateProfileAction,
    INITIAL_STATE
  );
  const [addressState, addressAction, addressPending] = useActionState(
    createAddressAction,
    INITIAL_STATE
  );
  const [isMutating, startTransition] = useTransition();

  return (
    <div className="min-h-[78vh] bg-[#F8F6F2] py-10">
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
            <h1 className="mt-1.5 font-serif text-4xl tracking-[-0.02em] text-[#171717]">
              {profile.fullName || 'Welcome'}
            </h1>
            <p className="text-xs text-[#77736F]">{profile.email}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {isStaff && (
              <Link
                href="/admin"
                className="inline-flex items-center gap-1.5 rounded-full bg-[#171717] px-4 py-2 text-xs font-medium text-[#F8F6F2] hover:bg-[#A83D42]"
              >
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Admin Console</span>
              </Link>
            )}
            <form action={signOutAction}>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-full border border-[#E8E3DC] bg-white px-4 py-2 text-xs font-medium text-[#242323] transition-colors hover:border-[#A83D42] hover:text-[#A83D42]"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Sign Out</span>
              </button>
            </form>
          </div>
        </div>

        {/* Simple functional tab bar (no heavy decorative motion) */}
        <div className="mt-6 flex gap-1 overflow-x-auto border-b border-[#E8E3DC] pb-2">
          {TABS.map((t) => {
            const Icon = t.icon;
            const active = activeTab === t.key;
            return (
              <button
                key={t.key}
                type="button"
                onClick={() => setActiveTab(t.key)}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-medium transition-colors ${
                  active
                    ? 'bg-[#171717] text-[#F8F6F2]'
                    : 'text-[#77736F] hover:bg-white hover:text-[#171717]'
                }`}
              >
                <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>

        {/* Content Panels */}
        <div className="mt-6">
          {activeTab === 'overview' && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                <StatCard label="Buyback Requests" value={counts.buybacks} />
                <StatCard label="Orders Placed" value={counts.orders} />
                <StatCard label="Saved Addresses" value={addresses.length} />
                <StatCard label="Unread Alerts" value={counts.unreadNotifications} />
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                <QuickActionCard
                  title="Sell a Damaged Device"
                  body="Submit hardware faults, photos, and ownership confirmation for a preliminary estimate."
                  href="/sell-electronics"
                  cta="Start Buyback (Milestone 3)"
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
                  cta="Request Part (Milestone 6)"
                  icon={RotateCcw}
                />
              </div>
            </div>
          )}

          {activeTab === 'profile' && (
            <div className="max-w-xl rounded-2xl border border-[#E8E3DC] bg-white p-6">
              <h2 className="font-serif text-2xl text-[#171717]">Profile Details</h2>
              <p className="mt-1 text-xs text-[#77736F]">
                Updates save directly to your RLS-scoped <code className="font-mono">profiles</code> record.
              </p>

              <form action={profileAction} className="mt-5 space-y-4">
                {profileState.status === 'success' && profileState.message && (
                  <div className="flex items-center gap-2 rounded-xl border border-[#849B83]/45 bg-[#849B83]/15 p-3 text-xs text-[#2F4430]">
                    <CheckCircle2 className="h-4 w-4 shrink-0" />
                    <span>{profileState.message}</span>
                  </div>
                )}
                {profileState.status === 'error' && profileState.message && (
                  <div className="flex items-center gap-2 rounded-xl border border-[#A83D42]/30 bg-[#A83D42]/[0.06] p-3 text-xs text-[#8E2F34]">
                    <AlertCircle className="h-4 w-4 shrink-0" />
                    <span>{profileState.message}</span>
                  </div>
                )}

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
                    placeholder="017XXXXXXXX"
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
                  className="rounded-full bg-[#171717] px-5 py-2.5 text-xs font-medium text-[#F8F6F2] hover:bg-[#A83D42] disabled:opacity-50"
                >
                  {profilePending ? 'Saving...' : 'Save Profile'}
                </button>
              </form>
            </div>
          )}

          {activeTab === 'addresses' && (
            <div className="space-y-5">
              <div className="flex items-center justify-between">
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
                  className="rounded-2xl border border-[#E8E3DC] bg-white p-6 space-y-4"
                >
                  {addressState.status === 'error' && addressState.message && (
                    <div className="rounded-xl border border-[#A83D42]/30 bg-[#A83D42]/[0.06] p-3 text-xs text-[#8E2F34]">
                      {addressState.message}
                    </div>
                  )}
                  {addressState.status === 'success' && addressState.message && (
                    <div className="rounded-xl border border-[#849B83]/45 bg-[#849B83]/15 p-3 text-xs text-[#2F4430]">
                      {addressState.message}
                    </div>
                  )}

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <Field label="Label" name="label" placeholder="Home / Repair Shop" required />
                    <Field label="Recipient Name" name="recipientName" required />
                    <Field label="BD Mobile" name="phone" placeholder="017XXXXXXXX" required />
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
                <div className="rounded-2xl border border-[#E8E3DC] bg-white p-10 text-center text-xs text-[#77736F]">
                  No saved addresses yet. Add a delivery or collection address above.
                </div>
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
                <h2 className="font-serif text-2xl text-[#171717]">Your Buyback Submissions</h2>
                <Link
                  href="/sell-electronics"
                  className="rounded-full bg-[#A83D42] px-4 py-2 text-xs font-medium text-white hover:bg-[#8E2F34]"
                >
                  + New Submission
                </Link>
              </div>
              {buybacks.length === 0 ? (
                <div className="rounded-2xl border border-[#E8E3DC] bg-white p-8 text-xs text-[#77736F]">
                  You have not submitted any devices yet.
                </div>
              ) : (
                <div className="divide-y divide-[#E8E3DC] rounded-2xl border border-[#E8E3DC] bg-white">
                  {buybacks.map((b) => (
                    <div
                      key={b.id}
                      className="flex flex-wrap items-center justify-between gap-3 p-4 text-xs"
                    >
                      <div>
                        <span className="font-mono text-[10.5px] font-semibold text-[#A83D42]">
                          {b.referenceCode}
                        </span>
                        <p className="mt-0.5 font-medium text-[#171717]">
                          {b.brandName} {b.modelName}
                        </p>
                        <p className="text-[11px] text-[#77736F]">
                          {BUYBACK_STATUS_LABELS[b.status] ?? b.status}
                          {b.latestOfferBdt !== null &&
                            ` · Latest ${b.latestOfferStage} offer: ${formatBdt(b.latestOfferBdt)}`}
                        </p>
                      </div>
                      <Link
                        href={`/track-request?ref=${encodeURIComponent(b.referenceCode)}`}
                        className="rounded-full border border-[#E8E3DC] bg-[#F8F6F2] px-3.5 py-1.5 font-medium text-[#171717] hover:border-[#A83D42] hover:text-[#A83D42]"
                      >
                        Track / Decide
                      </Link>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {activeTab === 'orders' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-serif text-2xl text-[#171717]">Your Orders &amp; Refunds</h2>
                <Link
                  href="/parts"
                  className="rounded-full bg-[#A83D42] px-4 py-2 text-xs font-medium text-white hover:bg-[#8E2F34]"
                >
                  Browse Spare Parts
                </Link>
              </div>
              {orders.length === 0 ? (
                <div className="rounded-2xl border border-[#E8E3DC] bg-white p-8 text-xs text-[#77736F]">
                  You have not placed any orders yet. Add parts from the marketplace and proceed to checkout.
                </div>
              ) : (
                <div className="divide-y divide-[#E8E3DC] rounded-2xl border border-[#E8E3DC] bg-white">
                  {orders.map((o) => (
                    <div
                      key={o.id}
                      className="flex flex-wrap items-center justify-between gap-3 p-4 text-xs"
                    >
                      <div>
                        <span className="font-mono text-[10.5px] font-semibold text-[#A83D42]">
                          {o.orderNumber}
                        </span>
                        <p className="mt-0.5 font-medium text-[#171717]">
                          {o.itemCount} unit(s) · {formatBdt(o.totalBdt)}
                        </p>
                        <p className="text-[11px] text-[#77736F]">
                          Status: {o.status.replace(/_/g, ' ')} · Payment:{' '}
                          {o.paymentStatus ?? 'pending'} ·{' '}
                          {new Date(o.createdAt).toLocaleDateString('en-BD')}
                        </p>
                      </div>
                      <Link
                        href={`/orders/${o.id}`}
                        className="rounded-full border border-[#E8E3DC] bg-[#F8F6F2] px-3.5 py-1.5 font-medium text-[#171717] hover:border-[#A83D42] hover:text-[#A83D42]"
                      >
                        View Details
                      </Link>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {activeTab === 'notifications' && (
            <div className="space-y-4">
              <h2 className="font-serif text-2xl text-[#171717]">Account Notifications</h2>
              {notifications.length === 0 ? (
                <div className="rounded-2xl border border-[#E8E3DC] bg-white p-8 text-xs text-[#77736F]">
                  No notifications yet. Quotation and status updates will appear here automatically.
                </div>
              ) : (
                <div className="divide-y divide-[#E8E3DC] rounded-2xl border border-[#E8E3DC] bg-white">
                  {notifications.map((n) => (
                    <div key={n.id} className="p-4 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <strong className="text-[#171717]">{n.title}</strong>
                        <span className="font-mono text-[10px] text-[#77736F]">
                          {new Date(n.createdAt).toLocaleDateString('en-BD')}
                        </span>
                      </div>
                      <p className="mt-1 text-[#77736F]">{n.body}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function StatCard({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-2xl border border-[#E8E3DC] bg-white p-5">
      <span className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#77736F]">
        {label}
      </span>
      <span className="mt-2 block font-mono text-3xl font-semibold text-[#171717]">{value}</span>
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
    <div className="flex flex-col justify-between rounded-2xl border border-[#E8E3DC] bg-white p-5">
      <div>
        <Icon className="h-5 w-5 text-[#A83D42]" aria-hidden="true" />
        <h3 className="mt-3 text-sm font-semibold text-[#171717]">{title}</h3>
        <p className="mt-1 text-xs leading-relaxed text-[#77736F]">{body}</p>
      </div>
      <Link
        href={href}
        className="mt-4 inline-flex text-xs font-medium text-[#A83D42] hover:underline"
      >
        {cta} &rarr;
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
