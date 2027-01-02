'use client';

import { useActionState, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  Check,
  CheckCircle2,
  Copy,
  CreditCard,
  Loader2,
  MapPin,
  ShieldCheck,
  Truck,
} from 'lucide-react';
import { useCart } from '@/components/cart/CartProvider';
import { FilterSelect } from '@/components/marketplace/FilterSelect';
import {
  placeOrderAction,
  revalidateCartAction,
  type OrderActionState,
} from '@/lib/orders/actions';
import { previewCouponAction } from '@/lib/coupons/actions';
import {
  calculateMaxRedeemablePoints,
  LOYALTY_MIN_REDEEM_POINTS,
} from '@/lib/loyalty/rules';
import { BD_DIVISIONS } from '@/lib/domain/auth-validation';
import {
  BD_PHONE_ERROR_MESSAGE,
  BD_PHONE_PATTERN,
  BD_PHONE_PLACEHOLDER,
  sanitizeBdPhoneInput,
} from '@/lib/domain/validation';
import { calculateDeliveryFeeBdt, formatBdt } from '@/lib/domain/pricing';
import type { ManualMfsConfig } from '@/lib/payments/manual-mfs';
import type { PaymentMethod, ShippingRules } from '@/types/domain';

interface CheckoutAddressOption {
  id: string;
  label: string;
  recipientName: string;
  phone: string;
  division: string;
  district: string;
  area: string;
  streetAddress: string;
  postalCode: string | null;
}

interface Props {
  profileDefaults: {
    fullName: string;
    phone: string;
    email: string;
    defaultDivision?: string;
    defaultDistrict?: string;
  };
  savedAddresses: CheckoutAddressOption[];
  shippingRules: ShippingRules;
  loyaltyBalance?: number;
  manualMfsConfig?: ManualMfsConfig;
}

const INITIAL_STATE: OrderActionState = { status: 'idle' };

export function CheckoutClient({
  profileDefaults,
  savedAddresses,
  shippingRules,
  loyaltyBalance = 0,
  manualMfsConfig,
}: Props) {
  const router = useRouter();
  const { items, clearCart, syncFromLiveCatalog } = useCart();
  const [state, formAction, pending] = useActionState(placeOrderAction, INITIAL_STATE);
  const [submissionToken] = useState<string>(() =>
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : '00000000-0000-4000-8000-000000000002'
  );

  const defaultAddr = savedAddresses[0];
  const [customerName, setCustomerName] = useState(
    defaultAddr?.recipientName || profileDefaults.fullName
  );
  const [customerPhone, setCustomerPhone] = useState(
    defaultAddr?.phone || profileDefaults.phone
  );
  const [customerEmail, setCustomerEmail] = useState(profileDefaults.email);
  const [division, setDivision] = useState(
    defaultAddr?.division || profileDefaults.defaultDivision || 'Dhaka'
  );
  const [district, setDistrict] = useState(
    defaultAddr?.district || profileDefaults.defaultDistrict || 'Dhaka'
  );
  const [area, setArea] = useState(defaultAddr?.area || '');
  const [streetAddress, setStreetAddress] = useState(defaultAddr?.streetAddress || '');
  const [postalCode, setPostalCode] = useState(defaultAddr?.postalCode || '');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cash_on_delivery');
  const [copiedWallet, setCopiedWallet] = useState(false);
  const [checkingLive, setCheckingLive] = useState(false);
  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<{
    code: string;
    discountBdt: number;
    message: string;
  } | null>(null);
  const [couponError, setCouponError] = useState<string | null>(null);
  const [couponLoading, setCouponLoading] = useState(false);
  const [loyaltyPoints, setLoyaltyPoints] = useState(0);

  const productIdsKey = items.map((i) => i.productId).sort().join(',');

  useEffect(() => {
    if (!productIdsKey) return;
    let cancelled = false;
    setCheckingLive(true);
    revalidateCartAction(productIdsKey.split(','))
      .then((live) => {
        if (!cancelled) syncFromLiveCatalog(live);
      })
      .finally(() => {
        if (!cancelled) setCheckingLive(false);
      });
    return () => {
      cancelled = true;
    };
  }, [productIdsKey, syncFromLiveCatalog]);

  useEffect(() => {
    if (state.status === 'success' && state.orderId) {
      clearCart();
      router.push(`/orders/${state.orderId}?placed=1`);
    }
  }, [clearCart, router, state.orderId, state.status]);

  function applySavedAddress(addr: CheckoutAddressOption) {
    setCustomerName(addr.recipientName);
    setCustomerPhone(addr.phone);
    setDivision(addr.division);
    setDistrict(addr.district);
    setArea(addr.area);
    setStreetAddress(addr.streetAddress);
    setPostalCode(addr.postalCode || '');
  }

  const invalidItems = items.filter(
    (i) => i.available === false || i.stockQty <= 0 || i.quantity > i.stockQty
  );
  const subtotalBdt =
    items.reduce((sum, i) => sum + Math.round(i.priceBdt * 100) * i.quantity, 0) / 100;
  const couponDiscountBdt = appliedCoupon
    ? Math.min(appliedCoupon.discountBdt, subtotalBdt)
    : 0;
  const postCouponSubtotalBdt = Math.max(0, Math.round((subtotalBdt - couponDiscountBdt) * 100) / 100);
  const maxRedeemPoints = calculateMaxRedeemablePoints(loyaltyBalance, postCouponSubtotalBdt);
  const effectiveLoyaltyPoints =
    loyaltyPoints >= LOYALTY_MIN_REDEEM_POINTS
      ? Math.min(loyaltyPoints, maxRedeemPoints)
      : 0;
  const netMerchandiseBdt = Math.max(
    0,
    Math.round((postCouponSubtotalBdt - effectiveLoyaltyPoints) * 100) / 100
  );
  const deliveryFeeBdt = calculateDeliveryFeeBdt(netMerchandiseBdt, district, shippingRules);
  const totalBdt = Math.round((netMerchandiseBdt + deliveryFeeBdt) * 100) / 100;

  async function handleApplyCoupon() {
    const code = couponInput.trim().toUpperCase();
    if (!code) {
      setCouponError('Enter a promo code first.');
      return;
    }
    setCouponLoading(true);
    setCouponError(null);
    try {
      const res = await previewCouponAction(code, subtotalBdt);
      if (res.valid) {
        setAppliedCoupon({ code: res.code, discountBdt: res.discountBdt, message: res.message });
        setLoyaltyPoints(0);
      } else {
        setAppliedCoupon(null);
        setCouponError(res.message);
      }
    } catch {
      setCouponError('Could not validate promo code right now.');
    } finally {
      setCouponLoading(false);
    }
  }
  const fe = state.fieldErrors ?? {};
  const needsManualRef = ['manual_bkash', 'manual_nagad', 'manual_bank_transfer'].includes(
    paymentMethod
  );

  if (items.length === 0 && state.status !== 'success') {
    return (
      <div className="mx-auto max-w-2xl rounded-3xl border border-[#E8E3DC] bg-white p-12 text-center">
        <h1 className="font-serif text-3xl text-[#171717]">Your cart is empty</h1>
        <p className="mt-2 text-sm text-[#77736F]">
          Add verified spare parts before proceeding to checkout.
        </p>
        <Link
          href="/parts"
          className="mt-6 inline-flex rounded-full bg-[#171717] px-6 py-2.5 text-xs font-medium text-[#F8F6F2] hover:bg-[#A83D42]"
        >
          Browse Spare Parts
        </Link>
      </div>
    );
  }

  return (
    <form action={formAction} className="grid grid-cols-1 gap-8 lg:grid-cols-12">
      <input type="hidden" name="submissionToken" value={submissionToken} />
      <input type="hidden" name="couponCode" value={appliedCoupon?.code ?? ''} />
      <input type="hidden" name="loyaltyPointsToRedeem" value={String(effectiveLoyaltyPoints)} />
      <input
        type="hidden"
        name="itemsJson"
        value={JSON.stringify(items.map((i) => ({ productId: i.productId, quantity: i.quantity })))}
      />

      {/* Left: Delivery & Payment Details */}
      <div className="space-y-6 lg:col-span-7">
        <div className="rounded-3xl border border-[#E8E3DC] bg-white p-6 sm:p-7">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E8E3DC] pb-4">
            <h2 className="flex items-center gap-2 font-serif text-2xl text-[#171717]">
              <MapPin className="h-5 w-5 text-[#A83D42]" aria-hidden="true" />
              <span>Delivery Details</span>
            </h2>
            <Link
              href="/cart"
              className="inline-flex items-center gap-1 text-xs text-[#77736F] hover:text-[#171717]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Edit Cart</span>
            </Link>
          </div>

          {state.status === 'error' && state.message && (
            <div className="mt-4 flex items-center gap-2 rounded-xl border border-[#A83D42]/35 bg-[#A83D42]/[0.06] p-3 text-xs text-[#8E2F34]">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{state.message}</span>
            </div>
          )}

          {invalidItems.length > 0 && (
            <div className="mt-4 flex items-start gap-2 rounded-xl border border-[#A83D42]/35 bg-[#A83D42]/[0.06] p-3 text-xs text-[#8E2F34]">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>
                Some cart items are out of stock or exceed live quantity.{' '}
                <Link href="/cart" className="underline">
                  Return to cart
                </Link>{' '}
                to update before ordering.
              </span>
            </div>
          )}

          {savedAddresses.length > 0 && (
            <div className="mt-4">
              <span className="block font-mono text-[10px] uppercase tracking-[0.08em] text-[#77736F]">
                Use a Saved Address
              </span>
              <div className="mt-2 flex flex-wrap gap-2">
                {savedAddresses.map((a) => (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => applySavedAddress(a)}
                    className="rounded-full border border-[#E8E3DC] bg-[#F8F6F2] px-3 py-1.5 text-xs font-medium text-[#171717] hover:border-[#A83D42] hover:text-[#A83D42]"
                  >
                    {a.label} ({a.district})
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="co-name" className="block text-xs font-medium text-[#242323]">
                Full Name *
              </label>
              <input
                id="co-name"
                name="customerName"
                required
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[#E8E3DC] bg-[#F8F6F2]/40 px-3.5 py-2.5 text-xs text-[#171717] focus:border-[#A83D42] focus:bg-white focus:outline-none"
              />
              {fe.customerName && <p className="mt-1 text-[11px] text-[#A83D42]">{fe.customerName}</p>}
            </div>

            <div>
              <label htmlFor="co-phone" className="block text-xs font-medium text-[#242323]">
                BD Mobile Number *
              </label>
              <input
                id="co-phone"
                name="customerPhone"
                type="tel"
                inputMode="tel"
                required
                maxLength={14}
                pattern={BD_PHONE_PATTERN}
                title={BD_PHONE_ERROR_MESSAGE}
                placeholder={BD_PHONE_PLACEHOLDER}
                value={customerPhone}
                onChange={(e) => setCustomerPhone(sanitizeBdPhoneInput(e.target.value))}
                className="mt-1 w-full rounded-xl border border-[#E8E3DC] bg-[#F8F6F2]/40 px-3.5 py-2.5 text-xs text-[#171717] focus:border-[#A83D42] focus:bg-white focus:outline-none"
              />
              {fe.customerPhone && (
                <p className="mt-1 text-[11px] text-[#A83D42]">{fe.customerPhone}</p>
              )}
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="co-email" className="block text-xs font-medium text-[#242323]">
                Email Address *
              </label>
              <input
                id="co-email"
                name="customerEmail"
                type="email"
                required
                autoComplete="email"
                placeholder="you@example.com"
                value={customerEmail}
                onChange={(e) => setCustomerEmail(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[#E8E3DC] bg-[#F8F6F2]/40 px-3.5 py-2.5 text-xs text-[#171717] focus:border-[#A83D42] focus:bg-white focus:outline-none"
              />
              {fe.customerEmail && (
                <p className="mt-1 text-[11px] text-[#A83D42]">{fe.customerEmail}</p>
              )}
            </div>

            <div>
              <label htmlFor="co-div" className="block text-xs font-medium text-[#242323]">
                Division *
              </label>
              <div className="mt-1">
                <FilterSelect
                  id="co-div"
                  name="division"
                  ariaLabel="Select division"
                  variant="field"
                  value={division}
                  onChangeValue={setDivision}
                  options={BD_DIVISIONS.map((div) => ({ value: div, label: div }))}
                />
              </div>
            </div>

            <div>
              <label htmlFor="co-dist" className="block text-xs font-medium text-[#242323]">
                District / City *
              </label>
              <input
                id="co-dist"
                name="district"
                required
                placeholder="Dhaka / Chattogram / Rajshahi..."
                value={district}
                onChange={(e) => setDistrict(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[#E8E3DC] bg-[#F8F6F2]/40 px-3.5 py-2.5 text-xs text-[#171717] focus:border-[#A83D42] focus:bg-white focus:outline-none"
              />
              {fe.district && <p className="mt-1 text-[11px] text-[#A83D42]">{fe.district}</p>}
            </div>

            <div>
              <label htmlFor="co-area" className="block text-xs font-medium text-[#242323]">
                Area / Thana *
              </label>
              <input
                id="co-area"
                name="area"
                required
                placeholder="Mirpur-10 / Dhanmondi"
                value={area}
                onChange={(e) => setArea(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[#E8E3DC] bg-[#F8F6F2]/40 px-3.5 py-2.5 text-xs text-[#171717] focus:border-[#A83D42] focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="co-postal" className="block text-xs font-medium text-[#242323]">
                Postal Code
              </label>
              <input
                id="co-postal"
                name="postalCode"
                placeholder="1216"
                value={postalCode}
                onChange={(e) => setPostalCode(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[#E8E3DC] bg-[#F8F6F2]/40 px-3.5 py-2.5 text-xs text-[#171717]"
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="co-street" className="block text-xs font-medium text-[#242323]">
                Street Address *
              </label>
              <input
                id="co-street"
                name="streetAddress"
                required
                placeholder="House, Road, Flat, Landmark"
                value={streetAddress}
                onChange={(e) => setStreetAddress(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[#E8E3DC] bg-[#F8F6F2]/40 px-3.5 py-2.5 text-xs text-[#171717] focus:border-[#A83D42] focus:bg-white focus:outline-none"
              />
              {fe.streetAddress && (
                <p className="mt-1 text-[11px] text-[#A83D42]">{fe.streetAddress}</p>
              )}
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="co-instr" className="block text-xs font-medium text-[#242323]">
                Delivery Instructions (Optional)
              </label>
              <input
                id="co-instr"
                name="deliveryInstructions"
                placeholder="Preferred delivery window or call instructions..."
                className="mt-1 w-full rounded-xl border border-[#E8E3DC] bg-[#F8F6F2]/40 px-3.5 py-2.5 text-xs text-[#171717]"
              />
            </div>
          </div>
        </div>

        {/* Payment Method Selection */}
        <div className="rounded-3xl border border-[#E8E3DC] bg-white p-6 sm:p-7">
          <h2 className="flex items-center gap-2 font-serif text-2xl text-[#171717]">
            <CreditCard className="h-5 w-5 text-[#A83D42]" aria-hidden="true" />
            <span>Payment Method</span>
          </h2>
          <p className="mt-1 text-xs text-[#77736F]">
            Cash on Delivery is active now. Automated bKash/Nagad gateway integration is planned—orders remain <strong>unpaid</strong> until verified by staff.
          </p>

          <div className="mt-4 space-y-2.5">
            {(
              [
                {
                  key: 'cash_on_delivery',
                  title: 'Cash on Delivery (Recommended)',
                  desc: 'Pay in cash to the courier when your spare part arrives. Order starts as Pending (Unpaid).',
                },
                {
                  key: 'cash_pickup',
                  title: 'Cash at Dhaka Hub Pickup',
                  desc: 'Inspect and pay when collecting from our recovery hub.',
                },
                {
                  key: 'manual_bkash',
                  title: 'bKash (Manual Reference Verification)',
                  desc: 'Future automated gateway planned. Supply an actual TrxID only if you transferred manually; stays Unpaid until staff verifies.',
                },
                {
                  key: 'manual_nagad',
                  title: 'Nagad (Manual Reference Verification)',
                  desc: 'Future automated gateway planned. Supply an actual TrxID only if you transferred manually; stays Unpaid until staff verifies.',
                },
              ] as const
            ).map((opt) => (
              <label
                key={opt.key}
                className={`flex cursor-pointer items-start gap-3 rounded-2xl border p-4 transition-colors ${
                  paymentMethod === opt.key
                    ? 'border-[#A83D42] bg-[#A83D42]/[0.04]'
                    : 'border-[#E8E3DC] bg-white hover:border-[#171717]/30'
                }`}
              >
                <input
                  type="radio"
                  name="paymentMethod"
                  value={opt.key}
                  checked={paymentMethod === opt.key}
                  onChange={() => setPaymentMethod(opt.key)}
                  className="mt-1 accent-[#A83D42]"
                />
                <div>
                  <span className="block text-xs font-semibold text-[#171717]">{opt.title}</span>
                  <span className="mt-0.5 block text-[11px] leading-relaxed text-[#77736F]">
                    {opt.desc}
                  </span>
                </div>
              </label>
            ))}
          </div>

          {needsManualRef && (() => {
            const activeWallet =
              paymentMethod === 'manual_bkash'
                ? manualMfsConfig?.bkash
                : paymentMethod === 'manual_nagad'
                  ? manualMfsConfig?.nagad
                  : undefined;

            return (
              <div className="mt-4 space-y-4 rounded-2xl border border-[#C65B60]/35 bg-[#F8F6F2] p-4">
                {activeWallet && (
                  activeWallet.configured ? (
                    <div className="flex flex-col items-start gap-4 rounded-xl border border-[#E8E3DC] bg-white p-4 sm:flex-row sm:items-center">
                      {activeWallet.qrImageUrl && (
                        <div className="shrink-0 overflow-hidden rounded-xl border border-[#E8E3DC] bg-white p-2">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={activeWallet.qrImageUrl}
                            alt={`${activeWallet.label} QR code for manual payment`}
                            className="h-44 w-44 max-w-full object-contain"
                          />
                        </div>
                      )}
                      <div className="min-w-0 space-y-2 text-xs">
                        <span className="inline-flex rounded-full bg-[#A83D42]/12 px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-[0.06em] text-[#8E2F34]">
                          {activeWallet.label} · {activeWallet.accountType}
                        </span>
                        <p className="text-[#242323]">
                          Scan the QR code in your {activeWallet.label} app or send{' '}
                          <strong className="font-mono text-[#171717]">{formatBdt(totalBdt)}</strong>{' '}
                          to the wallet below, then enter your real <strong>TrxID</strong>.
                        </p>
                        {activeWallet.number && (
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="rounded-lg border border-[#E8E3DC] bg-[#F8F6F2] px-3 py-1.5 font-mono text-sm font-semibold text-[#171717]">
                              {activeWallet.number}
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                if (typeof navigator !== 'undefined' && navigator.clipboard) {
                                  void navigator.clipboard.writeText(activeWallet.number!).then(() => {
                                    setCopiedWallet(true);
                                    setTimeout(() => setCopiedWallet(false), 2000);
                                  });
                                }
                              }}
                              className="inline-flex items-center gap-1 rounded-full border border-[#171717] bg-white px-3 py-1.5 text-[11px] font-medium text-[#171717] transition-colors hover:bg-[#171717] hover:text-white"
                            >
                              {copiedWallet ? <Check className="h-3 w-3" aria-hidden="true" /> : <Copy className="h-3 w-3" aria-hidden="true" />}
                              <span>{copiedWallet ? 'Copied' : 'Copy Number'}</span>
                            </button>
                          </div>
                        )}
                        <p className="text-[10.5px] text-[#77736F]">
                          Your order remains <strong>Pending (Unpaid)</strong> until RePart BD staff
                          verify the incoming transaction manually.
                        </p>
                      </div>
                    </div>
                  ) : (
                    <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-[11px] leading-relaxed text-amber-900">
                      {activeWallet.label} wallet number and QR code are not configured yet. Please
                      select <strong>Cash on Delivery</strong> or <strong>Hub Pickup</strong>, or
                      contact support before making any transfer.
                    </div>
                  )
                )}

                <div>
                  <label htmlFor="co-ref" className="block text-xs font-medium text-[#171717]">
                    Transaction Reference ID (TrxID) *
                  </label>
                  <input
                    id="co-ref"
                    name="manualReference"
                    required
                    minLength={4}
                    placeholder="Enter real MFS transaction ID for manual staff check..."
                    className="mt-1.5 w-full rounded-xl border border-[#E8E3DC] bg-white px-3.5 py-2 font-mono text-xs uppercase text-[#171717]"
                  />
                  {fe.manualReference && (
                    <p className="mt-1 text-[11px] text-[#A83D42]">{fe.manualReference}</p>
                  )}
                </div>
              </div>
            );
          })()}
        </div>
      </div>

      {/* Right: Order Summary */}
      <aside className="lg:col-span-5">
        <div className="glass-panel sticky top-24 rounded-3xl p-6">
          <div className="flex items-center justify-between">
            <h2 className="font-serif text-2xl text-[#171717]">Order Summary</h2>
            {checkingLive && (
              <span className="font-mono text-[10px] text-[#77736F]">Refreshing...</span>
            )}
          </div>

          <ul className="mt-4 divide-y divide-[#E8E3DC] text-xs">
            {items.map((item) => (
              <li key={item.productId} className="flex items-center justify-between gap-3 py-3">
                <div className="min-w-0">
                  <p className="truncate font-medium text-[#171717]">{item.name}</p>
                  <p className="font-mono text-[10px] text-[#77736F]">
                    {item.sku} · Qty {item.quantity} × {formatBdt(item.priceBdt)}
                  </p>
                </div>
                <span className="shrink-0 font-mono font-semibold text-[#171717]">
                  {formatBdt(item.priceBdt * item.quantity)}
                </span>
              </li>
            ))}
          </ul>

          {/* Promo Code & Loyalty Points (server-revalidated atomically on submit) */}
          <div className="mt-4 space-y-3 border-t border-[#E8E3DC] pt-4">
            <div>
              <label htmlFor="co-coupon" className="block font-mono text-[10px] uppercase tracking-[0.08em] text-[#77736F]">
                Promo Code (Optional)
              </label>
              <div className="mt-1.5 flex gap-2">
                <input
                  id="co-coupon"
                  type="text"
                  value={couponInput}
                  onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                  placeholder="Enter code"
                  maxLength={32}
                  className="min-w-0 flex-1 rounded-xl border border-[#E8E3DC] bg-white px-3 py-2 font-mono text-xs uppercase text-[#171717] focus:border-[#A83D42] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleApplyCoupon}
                  disabled={couponLoading}
                  className="shrink-0 rounded-xl border border-[#171717] bg-white px-3.5 py-2 text-xs font-medium text-[#171717] transition-colors hover:bg-[#171717] hover:text-white disabled:opacity-50"
                >
                  {couponLoading ? '...' : 'Apply'}
                </button>
              </div>
              {appliedCoupon && (
                <div className="mt-1.5 flex items-center justify-between gap-2 text-[11px] text-[#2F4430]">
                  <span>{appliedCoupon.message}</span>
                  <button
                    type="button"
                    onClick={() => {
                      setAppliedCoupon(null);
                      setCouponInput('');
                    }}
                    className="shrink-0 font-medium text-[#A83D42] hover:underline"
                  >
                    Remove
                  </button>
                </div>
              )}
              {couponError && <p className="mt-1.5 text-[11px] text-[#A83D42]">{couponError}</p>}
            </div>

            {loyaltyBalance >= LOYALTY_MIN_REDEEM_POINTS && maxRedeemPoints >= LOYALTY_MIN_REDEEM_POINTS && (
              <div className="rounded-xl border border-[#E8E3DC] bg-[#F8F6F2]/70 p-3">
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="font-medium text-[#171717]">
                    Use Loyalty Points ({loyaltyBalance} available)
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setLoyaltyPoints((cur) => (cur > 0 ? 0 : maxRedeemPoints))
                    }
                    className="font-medium text-[#A83D42] hover:underline"
                  >
                    {effectiveLoyaltyPoints > 0 ? 'Clear' : `Apply max (${maxRedeemPoints})`}
                  </button>
                </div>
                <p className="mt-1 text-[10.5px] text-[#77736F]">
                  1 pt = BDT 1, up to 25% of post-coupon subtotal. Revalidated atomically at submit.
                </p>
              </div>
            )}
          </div>

          <dl className="mt-4 space-y-2.5 border-t border-[#E8E3DC] pt-4 text-sm">
            <div className="flex justify-between">
              <dt className="text-[#77736F]">Subtotal</dt>
              <dd className="font-mono font-medium text-[#171717]">{formatBdt(subtotalBdt)}</dd>
            </div>
            {couponDiscountBdt > 0 && (
              <div className="flex justify-between text-[#2F4430]">
                <dt>Promo ({appliedCoupon?.code})</dt>
                <dd className="font-mono font-medium">−{formatBdt(couponDiscountBdt)}</dd>
              </div>
            )}
            {effectiveLoyaltyPoints > 0 && (
              <div className="flex justify-between text-[#2F4430]">
                <dt>Loyalty ({effectiveLoyaltyPoints} pts)</dt>
                <dd className="font-mono font-medium">−{formatBdt(effectiveLoyaltyPoints)}</dd>
              </div>
            )}
            <div className="flex justify-between">
              <dt className="flex items-center gap-1.5 text-[#77736F]">
                <Truck className="h-3.5 w-3.5" />
                <span>Shipping ({district.trim().toLowerCase().startsWith('dhaka') ? 'Dhaka' : 'Outside Dhaka'})</span>
              </dt>
              <dd className="font-mono font-medium text-[#171717]">
                {deliveryFeeBdt === 0 ? 'Free' : formatBdt(deliveryFeeBdt)}
              </dd>
            </div>
            <div className="flex justify-between border-t border-[#E8E3DC] pt-3 text-base font-semibold">
              <dt>Estimated Total</dt>
              <dd className="font-mono text-[#171717]">{formatBdt(totalBdt)}</dd>
            </div>
          </dl>

          <p className="mt-3 text-[10.5px] leading-relaxed text-[#77736F]">
            Shipping rates: Dhaka {formatBdt(shippingRules.dhakaFlatBdt)}, Outside Dhaka{' '}
            {formatBdt(shippingRules.outsideDhakaFlatBdt)}, free on orders{' '}
            {formatBdt(shippingRules.freeShippingThresholdBdt)}+. Exact total is recalculated server-side.
          </p>

          <label className="mt-4 flex items-start gap-2 rounded-2xl border border-[#E8E3DC] bg-white p-3 text-[11px] leading-relaxed text-[#242323]">
            <input
              type="checkbox"
              name="policyAccepted"
              required
              className="mt-0.5 h-4 w-4 accent-[#A83D42]"
            />
            <span>
              I accept the{' '}
              <Link
                href="/return-refund-policy"
                target="_blank"
                rel="noopener noreferrer"
                className="underline"
              >
                Return &amp; Testing Warranty Policy
              </Link>{' '}
              and understand prices/stock are verified atomically on the server.
            </span>
          </label>
          {fe.policyAccepted && (
            <p className="mt-1 text-[11px] text-[#A83D42]">{fe.policyAccepted}</p>
          )}

          <button
            type="submit"
            disabled={pending || invalidItems.length > 0 || items.length === 0}
            className="mt-5 flex w-full items-center justify-center gap-2 rounded-full bg-[#A83D42] py-3 text-xs font-semibold text-white transition-colors hover:bg-[#8E2F34] disabled:cursor-not-allowed disabled:opacity-45"
          >
            {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
            <span>{pending ? 'Placing Order...' : 'Place Order'}</span>
          </button>

          <p className="mt-3 flex items-center justify-center gap-1.5 text-[10.5px] text-[#77736F]">
            <ShieldCheck className="h-3.5 w-3.5 text-[#849B83]" />
            <span>Atomic stock lock prevents overselling</span>
          </p>
        </div>
      </aside>
    </form>
  );
}
