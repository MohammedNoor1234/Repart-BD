'use client';

import { useActionState } from 'react';
import { Award, Plus, Tag } from 'lucide-react';
import {
  adminCreateCouponAction,
  adminToggleCouponAction,
  type CouponActionState,
} from '@/lib/coupons/actions';
import type { AdminCouponRow } from '@/lib/coupons/queries';
import {
  adminAdjustLoyaltyPointsAction,
  type LoyaltyActionState,
} from '@/lib/loyalty/actions';
import type { LoyaltyLedgerRow } from '@/lib/loyalty/queries';
import { formatBdt } from '@/lib/domain/pricing';

const INITIAL_COUPON: CouponActionState = { status: 'idle' };
const INITIAL_LOYALTY: LoyaltyActionState = { status: 'idle' };

function ToggleCouponButton({ id, isActive }: { id: string; isActive: boolean }) {
  const [, formAction, pending] = useActionState(adminToggleCouponAction, INITIAL_COUPON);
  return (
    <form action={formAction}>
      <input type="hidden" name="couponId" value={id} />
      <input type="hidden" name="isActive" value={String(!isActive)} />
      <button
        type="submit"
        disabled={pending}
        className={`rounded-full px-3 py-1 text-[11px] font-medium transition-colors ${
          isActive
            ? 'border border-[#A83D42]/40 text-[#A83D42] hover:bg-[#A83D42] hover:text-white'
            : 'bg-[#2F4430] text-white hover:opacity-90'
        }`}
      >
        {isActive ? 'Deactivate' : 'Activate'}
      </button>
    </form>
  );
}

export function AdminCouponsClient({
  coupons,
  loyaltySummary,
  recentLedger,
}: {
  coupons: AdminCouponRow[];
  loyaltySummary: { accountsCount: number; totalPointsOutstanding: number };
  recentLedger: (LoyaltyLedgerRow & { userId: string })[];
}) {
  const [couponState, createAction, creating] = useActionState(
    adminCreateCouponAction,
    INITIAL_COUPON
  );
  const [loyaltyState, adjustAction, adjusting] = useActionState(
    adminAdjustLoyaltyPointsAction,
    INITIAL_LOYALTY
  );

  return (
    <div className="space-y-8">
      {/* Create Coupon */}
      <section className="rounded-3xl border border-[#E8E3DC] bg-white p-6">
        <h3 className="flex items-center gap-2 font-serif text-2xl text-[#171717]">
          <Plus className="h-4 w-4 text-[#A83D42]" aria-hidden="true" />
          <span>Create Promo Code</span>
        </h3>
        <form action={createAction} className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <label htmlFor="cp-code" className="block text-xs font-medium text-[#242323]">
              Code *
            </label>
            <input
              id="cp-code"
              name="code"
              required
              placeholder="REPART10"
              maxLength={32}
              className="mt-1 w-full rounded-xl border border-[#E8E3DC] bg-[#F8F6F2]/50 px-3 py-2 font-mono text-xs uppercase"
            />
          </div>
          <div>
            <label htmlFor="cp-type" className="block text-xs font-medium text-[#242323]">
              Discount Type
            </label>
            <select
              id="cp-type"
              name="discountType"
              className="mt-1 w-full rounded-xl border border-[#E8E3DC] bg-white px-3 py-2 text-xs"
            >
              <option value="percentage">Percentage (max 50%)</option>
              <option value="fixed_bdt">Fixed BDT amount</option>
            </select>
          </div>
          <div>
            <label htmlFor="cp-val" className="block text-xs font-medium text-[#242323]">
              Value *
            </label>
            <input
              id="cp-val"
              name="discountValue"
              type="number"
              step="0.01"
              min="1"
              required
              placeholder="10"
              className="mt-1 w-full rounded-xl border border-[#E8E3DC] bg-[#F8F6F2]/50 px-3 py-2 font-mono text-xs"
            />
          </div>
          <div>
            <label htmlFor="cp-min" className="block text-xs font-medium text-[#242323]">
              Min Subtotal (BDT)
            </label>
            <input
              id="cp-min"
              name="minOrderBdt"
              type="number"
              min="0"
              defaultValue="0"
              className="mt-1 w-full rounded-xl border border-[#E8E3DC] bg-[#F8F6F2]/50 px-3 py-2 font-mono text-xs"
            />
          </div>
          <div>
            <label htmlFor="cp-max" className="block text-xs font-medium text-[#242323]">
              Max Discount Cap (BDT)
            </label>
            <input
              id="cp-max"
              name="maxDiscountBdt"
              type="number"
              min="1"
              placeholder="Optional"
              className="mt-1 w-full rounded-xl border border-[#E8E3DC] bg-[#F8F6F2]/50 px-3 py-2 font-mono text-xs"
            />
          </div>
          <div>
            <label htmlFor="cp-limit" className="block text-xs font-medium text-[#242323]">
              Total Usage Limit
            </label>
            <input
              id="cp-limit"
              name="usageLimit"
              type="number"
              min="1"
              placeholder="Unlimited"
              className="mt-1 w-full rounded-xl border border-[#E8E3DC] bg-[#F8F6F2]/50 px-3 py-2 font-mono text-xs"
            />
          </div>
          <div>
            <label htmlFor="cp-user-limit" className="block text-xs font-medium text-[#242323]">
              Per-User Limit
            </label>
            <input
              id="cp-user-limit"
              name="perUserLimit"
              type="number"
              min="1"
              max="50"
              defaultValue="1"
              className="mt-1 w-full rounded-xl border border-[#E8E3DC] bg-[#F8F6F2]/50 px-3 py-2 font-mono text-xs"
            />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="cp-desc" className="block text-xs font-medium text-[#242323]">
              Description
            </label>
            <input
              id="cp-desc"
              name="description"
              maxLength={240}
              placeholder="Internal/checkout note..."
              className="mt-1 w-full rounded-xl border border-[#E8E3DC] bg-[#F8F6F2]/50 px-3 py-2 text-xs"
            />
          </div>
          <div className="flex items-center gap-3 sm:col-span-3">
            <button
              type="submit"
              disabled={creating}
              className="rounded-full bg-[#171717] px-5 py-2.5 text-xs font-medium text-[#F8F6F2] hover:bg-[#A83D42] disabled:opacity-50"
            >
              {creating ? 'Creating...' : 'Create Coupon'}
            </button>
            {couponState.status !== 'idle' && couponState.message && (
              <span className={`text-xs ${couponState.status === 'success' ? 'text-[#2F4430]' : 'text-[#A83D42]'}`}>
                {couponState.message}
              </span>
            )}
          </div>
        </form>
      </section>

      {/* Active & Past Coupons */}
      <section className="rounded-3xl border border-[#E8E3DC] bg-white p-6">
        <h3 className="flex items-center gap-2 font-serif text-2xl text-[#171717]">
          <Tag className="h-4 w-4 text-[#A83D42]" aria-hidden="true" />
          <span>Promo Codes ({coupons.length})</span>
        </h3>
        {coupons.length === 0 ? (
          <p className="mt-4 text-xs text-[#77736F]">No promo codes created yet.</p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-xs">
              <thead className="border-b border-[#E8E3DC] font-mono text-[10px] uppercase tracking-[0.06em] text-[#77736F]">
                <tr>
                  <th className="py-2 pr-4">Code</th>
                  <th className="py-2 pr-4">Discount</th>
                  <th className="py-2 pr-4">Min Order</th>
                  <th className="py-2 pr-4">Used</th>
                  <th className="py-2 pr-4">Status</th>
                  <th className="py-2 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E8E3DC]">
                {coupons.map((c) => (
                  <tr key={c.id}>
                    <td className="py-3 pr-4 font-mono font-semibold text-[#171717]">{c.code}</td>
                    <td className="py-3 pr-4">
                      {c.discountType === 'percentage'
                        ? `${c.discountValue}%${c.maxDiscountBdt ? ` (max ${formatBdt(c.maxDiscountBdt)})` : ''}`
                        : formatBdt(c.discountValue)}
                    </td>
                    <td className="py-3 pr-4 font-mono">{formatBdt(c.minOrderBdt)}</td>
                    <td className="py-3 pr-4 font-mono">
                      {c.usedCount} / {c.usageLimit ?? '∞'}
                    </td>
                    <td className="py-3 pr-4">
                      <span
                        className={`rounded-full px-2.5 py-0.5 font-mono text-[10px] ${
                          c.isActive ? 'bg-[#849B83]/20 text-[#2F4430]' : 'bg-[#E8E3DC] text-[#77736F]'
                        }`}
                      >
                        {c.isActive ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td className="py-3 text-right">
                      <ToggleCouponButton id={c.id} isActive={c.isActive} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Loyalty Ledger Management */}
      <section className="rounded-3xl border border-[#E8E3DC] bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="flex items-center gap-2 font-serif text-2xl text-[#171717]">
            <Award className="h-4 w-4 text-[#A83D42]" aria-hidden="true" />
            <span>Loyalty Points &amp; Ledger</span>
          </h3>
          <span className="font-mono text-xs text-[#77736F]">
            {loyaltySummary.accountsCount} accounts · {loyaltySummary.totalPointsOutstanding} pts
            outstanding
          </span>
        </div>

        <form action={adjustAction} className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-4">
          <input
            name="userEmail"
            type="email"
            required
            placeholder="customer@example.com"
            className="rounded-xl border border-[#E8E3DC] bg-[#F8F6F2]/50 px-3 py-2 text-xs"
          />
          <input
            name="pointsDelta"
            type="number"
            required
            placeholder="+100 or -50"
            className="rounded-xl border border-[#E8E3DC] bg-[#F8F6F2]/50 px-3 py-2 font-mono text-xs"
          />
          <input
            name="reason"
            required
            minLength={5}
            placeholder="Audit reason (min 5 chars)"
            className="rounded-xl border border-[#E8E3DC] bg-[#F8F6F2]/50 px-3 py-2 text-xs"
          />
          <button
            type="submit"
            disabled={adjusting}
            className="rounded-full bg-[#A83D42] px-4 py-2 text-xs font-medium text-white hover:bg-[#8E2F34] disabled:opacity-50"
          >
            {adjusting ? 'Saving...' : 'Adjust Points'}
          </button>
        </form>
        {loyaltyState.status !== 'idle' && loyaltyState.message && (
          <p className={`mt-2 text-xs ${loyaltyState.status === 'success' ? 'text-[#2F4430]' : 'text-[#A83D42]'}`}>
            {loyaltyState.message}
          </p>
        )}

        {recentLedger.length > 0 && (
          <div className="mt-5 divide-y divide-[#E8E3DC] text-xs">
            {recentLedger.slice(0, 15).map((entry) => (
              <div key={entry.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                <div>
                  <span className="font-mono text-[10px] uppercase text-[#77736F]">
                    {entry.entryType}
                  </span>
                  <span className="ml-2 text-[#171717]">{entry.reason}</span>
                </div>
                <span
                  className={`font-mono font-semibold ${
                    entry.pointsDelta >= 0 ? 'text-[#2F4430]' : 'text-[#A83D42]'
                  }`}
                >
                  {entry.pointsDelta >= 0 ? `+${entry.pointsDelta}` : entry.pointsDelta} pts
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
