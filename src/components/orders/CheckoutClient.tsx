'use client';

import { useActionState, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  CreditCard,
  Loader2,
  MapPin,
  ShieldCheck,
  Truck,
} from 'lucide-react';
import { useCart } from '@/components/cart/CartProvider';
import {
  placeOrderAction,
  revalidateCartAction,
  type OrderActionState,
} from '@/lib/orders/actions';
import { BD_DIVISIONS } from '@/lib/domain/auth-validation';
import { calculateDeliveryFeeBdt, formatBdt } from '@/lib/domain/pricing';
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
  profileDefaults: { fullName: string; phone: string; email: string };
  savedAddresses: CheckoutAddressOption[];
  shippingRules: ShippingRules;
}

const INITIAL_STATE: OrderActionState = { status: 'idle' };

export function CheckoutClient({
  profileDefaults,
  savedAddresses,
  shippingRules,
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
  const [division, setDivision] = useState(defaultAddr?.division || 'Dhaka');
  const [district, setDistrict] = useState(defaultAddr?.district || 'Dhaka');
  const [area, setArea] = useState(defaultAddr?.area || '');
  const [streetAddress, setStreetAddress] = useState(defaultAddr?.streetAddress || '');
  const [postalCode, setPostalCode] = useState(defaultAddr?.postalCode || '');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cash_on_delivery');
  const [checkingLive, setCheckingLive] = useState(false);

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
  const deliveryFeeBdt = calculateDeliveryFeeBdt(subtotalBdt, district, shippingRules);
  const totalBdt = Math.round((subtotalBdt + deliveryFeeBdt) * 100) / 100;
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
                required
                placeholder="013–019XXXXXXXX"
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[#E8E3DC] bg-[#F8F6F2]/40 px-3.5 py-2.5 text-xs text-[#171717] focus:border-[#A83D42] focus:bg-white focus:outline-none"
              />
              {fe.customerPhone && (
                <p className="mt-1 text-[11px] text-[#A83D42]">{fe.customerPhone}</p>
              )}
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="co-email" className="block text-xs font-medium text-[#242323]">
                Email (Optional)
              </label>
              <input
                id="co-email"
                name="customerEmail"
                type="email"
                value={customerEmail}
                onChange={(e) => setCustomerEmail(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[#E8E3DC] bg-[#F8F6F2]/40 px-3.5 py-2.5 text-xs text-[#171717] focus:border-[#A83D42] focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="co-div" className="block text-xs font-medium text-[#242323]">
                Division *
              </label>
              <select
                id="co-div"
                name="division"
                required
                value={division}
                onChange={(e) => setDivision(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[#E8E3DC] bg-white px-3 py-2.5 text-xs text-[#171717]"
              >
                {BD_DIVISIONS.map((div) => (
                  <option key={div} value={div}>
                    {div}
                  </option>
                ))}
              </select>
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

          {needsManualRef && (
            <div className="mt-4 rounded-2xl border border-[#C65B60]/35 bg-[#F8F6F2] p-4">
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
          )}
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

          <dl className="mt-4 space-y-2.5 border-t border-[#E8E3DC] pt-4 text-sm">
            <div className="flex justify-between">
              <dt className="text-[#77736F]">Subtotal</dt>
              <dd className="font-mono font-medium text-[#171717]">{formatBdt(subtotalBdt)}</dd>
            </div>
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
