'use client';

import { useActionState } from 'react';
import { Award, Bell, Mail, Settings } from 'lucide-react';
import { FilterSelect } from '@/components/marketplace/FilterSelect';
import { BD_DIVISIONS } from '@/lib/domain/auth-validation';
import {
  updateNotificationPreferencesAction,
  type NotificationPrefActionState,
} from '@/lib/notifications/preferences-server';
import type {
  ExternalChannelStatus,
  NotificationPreferences,
} from '@/lib/notifications/preferences';
import {
  updateCustomerPreferencesAction,
  type PreferencesActionState,
} from '@/lib/preferences/actions';
import type { CustomerPreferences } from '@/lib/preferences/validation';
import type { CustomerLoyaltyData } from '@/lib/loyalty/queries';

const INIT_PREF: PreferencesActionState = { status: 'idle' };
const INIT_NOTIF: NotificationPrefActionState = { status: 'idle' };

export function CustomerPreferencesPanel({
  preferences,
  preferencesMigrationPending,
  notificationPreferences,
  notifMigrationPending,
  externalChannels,
  loyaltyData,
}: {
  preferences: CustomerPreferences;
  preferencesMigrationPending: boolean;
  notificationPreferences: NotificationPreferences;
  notifMigrationPending: boolean;
  externalChannels: ExternalChannelStatus[];
  loyaltyData: CustomerLoyaltyData;
}) {
  const [prefState, prefAction, prefPending] = useActionState(
    updateCustomerPreferencesAction,
    INIT_PREF
  );
  const [notifState, notifAction, notifPending] = useActionState(
    updateNotificationPreferencesAction,
    INIT_NOTIF
  );

  return (
    <div className="space-y-6">
      {/* Loyalty Points Summary */}
      <section className="rounded-3xl border border-[#E8E3DC] bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E8E3DC] pb-4">
          <div className="flex items-center gap-2">
            <Award className="h-5 w-5 text-[#A83D42]" aria-hidden="true" />
            <div>
              <h2 className="font-serif text-2xl text-[#171717]">Loyalty Rewards</h2>
              <p className="text-xs text-[#77736F]">
                Earn 1 pt per BDT 100 on delivered &amp; paid orders. 1 pt = BDT 1 (min 50 pts, max
                25% of subtotal).
              </p>
            </div>
          </div>
          <div className="rounded-2xl border border-[#E8E3DC] bg-[#F8F6F2] px-4 py-2 text-right">
            <span className="block font-mono text-[10px] uppercase tracking-[0.06em] text-[#77736F]">
              Balance
            </span>
            <span className="font-mono text-2xl font-semibold text-[#171717]">
              {loyaltyData.migrationPending ? '—' : `${loyaltyData.account.pointsBalance} pts`}
            </span>
          </div>
        </div>
        {loyaltyData.migrationPending ? (
          <p className="mt-4 text-xs text-[#77736F]">
            Loyalty balance and points history are temporarily unavailable right now.
          </p>
        ) : loyaltyData.ledger.length === 0 ? (
          <p className="mt-4 text-xs text-[#77736F]">
            No points transactions yet. Points are credited automatically after orders are delivered
            and paid.
          </p>
        ) : (
          <ul className="mt-4 divide-y divide-[#E8E3DC] text-xs">
            {loyaltyData.ledger.slice(0, 10).map((row) => (
              <li key={row.id} className="flex items-center justify-between gap-3 py-2.5">
                <div>
                  <span className="font-medium text-[#171717]">{row.reason}</span>
                  <span className="ml-2 font-mono text-[10px] uppercase text-[#77736F]">
                    {row.entryType}
                  </span>
                </div>
                <span
                  className={`shrink-0 font-mono font-semibold ${
                    row.pointsDelta >= 0 ? 'text-[#2F4430]' : 'text-[#A83D42]'
                  }`}
                >
                  {row.pointsDelta >= 0 ? `+${row.pointsDelta}` : row.pointsDelta} pts
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Saved Account Preferences */}
      <section className="rounded-3xl border border-[#E8E3DC] bg-white p-6">
        <h2 className="flex items-center gap-2 font-serif text-2xl text-[#171717]">
          <Settings className="h-5 w-5 text-[#A83D42]" aria-hidden="true" />
          <span>Account &amp; Delivery Preferences</span>
        </h2>
        {preferencesMigrationPending && (
          <p className="mt-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-[11px] text-amber-900">
            Language preference saves immediately to your profile. Extended delivery defaults are
            temporarily unavailable right now.
          </p>
        )}
        <form action={prefAction} className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="pref-locale" className="block text-xs font-medium text-[#242323]">
              Preferred Language
            </label>
            <div className="mt-1">
              <FilterSelect
                id="pref-locale"
                name="preferredLocale"
                ariaLabel="Preferred language"
                variant="field"
                defaultValue={preferences.preferredLocale}
                options={[
                  { value: 'en', label: 'English' },
                  { value: 'bn', label: 'বাংলা (Bangla)' },
                ]}
              />
            </div>
          </div>
          <div>
            <label htmlFor="pref-div" className="block text-xs font-medium text-[#242323]">
              Default Division
            </label>
            <div className="mt-1">
              <FilterSelect
                id="pref-div"
                name="defaultDivision"
                ariaLabel="Default division"
                variant="field"
                defaultValue={preferences.defaultDivision}
                options={BD_DIVISIONS.map((d) => ({ value: d, label: d }))}
              />
            </div>
          </div>
          <div>
            <label htmlFor="pref-dist" className="block text-xs font-medium text-[#242323]">
              Default District / City
            </label>
            <input
              id="pref-dist"
              name="defaultDistrict"
              defaultValue={preferences.defaultDistrict}
              maxLength={60}
              className="mt-1 w-full rounded-xl border border-[#E8E3DC] bg-[#F8F6F2]/50 px-3 py-2 text-xs"
            />
          </div>
          <div>
            <label htmlFor="pref-service" className="block text-xs font-medium text-[#242323]">
              Preferred Repair / Buyback Method
            </label>
            <div className="mt-1">
              <FilterSelect
                id="pref-service"
                name="defaultServiceMethod"
                ariaLabel="Preferred repair or buyback method"
                variant="field"
                defaultValue={preferences.defaultServiceMethod}
                options={[
                  { value: 'dropoff', label: 'Drop-off at Mirpur-10 Hub' },
                  { value: 'pickup', label: 'Pickup Request (Dhaka)' },
                  { value: 'courier', label: 'Nationwide Courier' },
                ]}
              />
            </div>
          </div>
          <label className="flex items-center gap-2 text-xs text-[#242323] sm:col-span-2">
            <input
              type="checkbox"
              name="compactCatalogCards"
              defaultChecked={preferences.compactCatalogCards}
              className="h-4 w-4 accent-[#A83D42]"
            />
            <span>Prefer compact catalog card density when browsing spare parts</span>
          </label>
          <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
            <button
              type="submit"
              disabled={prefPending}
              className="rounded-full bg-[#171717] px-5 py-2.5 text-xs font-medium text-[#F8F6F2] hover:bg-[#A83D42] disabled:opacity-50"
            >
              {prefPending ? 'Saving...' : 'Save Preferences'}
            </button>
            {prefState.status !== 'idle' && prefState.message && (
              <span
                role="status"
                className={`text-xs ${prefState.status === 'success' ? 'text-[#2F4430]' : 'text-[#A83D42]'}`}
              >
                {prefState.message}
              </span>
            )}
          </div>
        </form>
      </section>

      {/* Notification Preferences */}
      <section className="rounded-3xl border border-[#E8E3DC] bg-white p-6">
        <h2 className="flex items-center gap-2 font-serif text-2xl text-[#171717]">
          <Bell className="h-5 w-5 text-[#A83D42]" aria-hidden="true" />
          <span>Notification Preferences</span>
        </h2>
        <p className="mt-1 text-xs text-[#77736F]">
          In-app notifications are live today. External channels below reflect real provider
          readiness—unconfigured channels will never send or simulate messages.
        </p>

        {notifMigrationPending && (
          <p className="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-[11px] text-amber-900">
            Per-category notification toggles are temporarily unavailable right now.
          </p>
        )}

        <form action={notifAction} className="mt-4 space-y-4">
          <fieldset className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <legend className="sr-only">In-app notification categories</legend>
            {[
              { name: 'inAppOrders', label: 'Orders, payments & shipping', val: notificationPreferences.inAppOrders },
              { name: 'inAppRepairs', label: 'Repair bookings & diagnostics', val: notificationPreferences.inAppRepairs },
              { name: 'inAppBuybacks', label: 'Buyback quotes & inspections', val: notificationPreferences.inAppBuybacks },
              { name: 'inAppSellers', label: 'Seller applications & payouts', val: notificationPreferences.inAppSellers },
              { name: 'inAppAccount', label: 'Account & loyalty updates', val: notificationPreferences.inAppAccount },
              { name: 'inAppPromotions', label: 'Promotions & coupon alerts', val: notificationPreferences.inAppPromotions },
            ].map((item) => (
              <label
                key={item.name}
                className="flex items-center gap-2.5 rounded-xl border border-[#E8E3DC] bg-[#F8F6F2]/50 px-3.5 py-2.5 text-xs text-[#242323]"
              >
                <input
                  type="checkbox"
                  name={item.name}
                  defaultChecked={item.val}
                  className="h-4 w-4 accent-[#A83D42]"
                />
                <span>{item.label}</span>
              </label>
            ))}
          </fieldset>

          <div className="rounded-2xl border border-[#E8E3DC] bg-[#F8F6F2]/40 p-4">
            <h3 className="flex items-center gap-1.5 font-mono text-[10.5px] uppercase tracking-[0.08em] text-[#77736F]">
              <Mail className="h-3.5 w-3.5" aria-hidden="true" />
              <span>External Channels (Opt-in preferences)</span>
            </h3>
            <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              {externalChannels.map((ch) => {
                const name =
                  ch.channel === 'email'
                    ? 'emailOptIn'
                    : ch.channel === 'sms'
                      ? 'smsOptIn'
                      : 'whatsappOptIn';
                const checked =
                  ch.channel === 'email'
                    ? notificationPreferences.emailOptIn
                    : ch.channel === 'sms'
                      ? notificationPreferences.smsOptIn
                      : notificationPreferences.whatsappOptIn;
                return (
                  <label
                    key={ch.channel}
                    className="flex items-start gap-2 rounded-xl border border-[#E8E3DC] bg-white p-3 text-xs"
                  >
                    <input
                      type="checkbox"
                      name={name}
                      defaultChecked={checked}
                      className="mt-0.5 h-4 w-4 accent-[#A83D42]"
                    />
                    <span>
                      <strong className="block text-[#171717]">{ch.label}</strong>
                      <span
                        className={`text-[10.5px] ${
                          ch.configured ? 'text-[#2F4430]' : 'text-[#77736F]'
                        }`}
                      >
                        {ch.configured ? 'Configured' : 'Not configured yet'}
                      </span>
                    </span>
                  </label>
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="submit"
              disabled={notifPending}
              className="rounded-full bg-[#A83D42] px-5 py-2.5 text-xs font-medium text-white hover:bg-[#8E2F34] disabled:opacity-50"
            >
              {notifPending ? 'Saving...' : 'Save Notification Settings'}
            </button>
            {notifState.status !== 'idle' && notifState.message && (
              <span
                role="status"
                className={`text-xs ${notifState.status === 'success' ? 'text-[#2F4430]' : 'text-[#A83D42]'}`}
              >
                {notifState.message}
              </span>
            )}
          </div>
        </form>
      </section>
    </div>
  );
}
