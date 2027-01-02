'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowRight,
  Minus,
  Plus,
  ShieldCheck,
  ShoppingBag,
  Trash2,
} from 'lucide-react';
import { useCart } from '@/components/cart/CartProvider';
import { ConditionBadge } from '@/components/ui/ConditionBadge';
import { revalidateCartAction } from '@/lib/orders/actions';
import {
  calculateDeliveryFeeBdt,
  DEFAULT_SHIPPING_RULES,
  formatBdt,
} from '@/lib/domain/pricing';

export default function CartPage() {
  const { items, updateQuantity, removeItem, clearCart, syncFromLiveCatalog } = useCart();
  const [district, setDistrict] = useState<'Dhaka' | 'Outside Dhaka'>('Dhaka');
  const [checking, setChecking] = useState(false);

  const productIdsKey = items.map((i) => i.productId).sort().join(',');

  useEffect(() => {
    if (!productIdsKey) return;
    let cancelled = false;
    setChecking(true);
    revalidateCartAction(productIdsKey.split(','))
      .then((live) => {
        if (!cancelled && live.length >= 0) {
          syncFromLiveCatalog(live);
        }
      })
      .catch(() => {
        // Keep current cart snapshot if offline
      })
      .finally(() => {
        if (!cancelled) setChecking(false);
      });
    return () => {
      cancelled = true;
    };
  }, [productIdsKey, syncFromLiveCatalog]);

  const invalidItems = items.filter(
    (i) => i.available === false || i.stockQty <= 0 || i.quantity > i.stockQty
  );

  const subtotalBdt =
    items.reduce((sum, i) => sum + Math.round(i.priceBdt * 100) * i.quantity, 0) / 100;
  const deliveryFeeBdt = calculateDeliveryFeeBdt(
    subtotalBdt,
    district,
    DEFAULT_SHIPPING_RULES
  );
  const totalBdt = Math.round((subtotalBdt + deliveryFeeBdt) * 100) / 100;

  return (
    <div className="min-h-[78vh] bg-[#F8F6F2] py-12">
      <div className="mx-auto max-w-[1384px] px-5 sm:px-7 lg:px-10">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <span className="font-mono text-[10.5px] uppercase tracking-[0.12em] text-[#A83D42]">
              Shopping Cart {checking ? '· Checking live stock...' : '· Synced with catalog'}
            </span>
            <h1 className="mt-2 font-serif text-4xl tracking-[-0.02em] text-[#171717] sm:text-5xl">
              Your spare parts <span className="italic">cart</span>
            </h1>
          </div>
          {items.length > 0 && (
            <button
              type="button"
              onClick={clearCart}
              className="rounded-full border border-[#E8E3DC] bg-white px-4 py-1.5 text-xs font-medium text-[#77736F] hover:border-[#A83D42] hover:text-[#A83D42]"
            >
              Clear Cart
            </button>
          )}
        </div>

        {items.length === 0 ? (
          <div className="mt-10 rounded-3xl border border-[#E8E3DC] bg-white p-14 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full border border-[#E8E3DC] bg-[#F8F6F2]">
              <ShoppingBag className="h-6 w-6 text-[#77736F]" aria-hidden="true" />
            </div>
            <h2 className="mt-5 font-serif text-2xl text-[#171717]">No spare parts added yet</h2>
            <p className="mx-auto mt-2 max-w-md text-sm text-[#77736F]">
              Visitors can browse and add items freely without creating an account. Sign-in and server-side verification happen at checkout.
            </p>
            <Link
              href="/parts"
              className="mt-6 inline-flex items-center gap-2 rounded-full bg-[#171717] px-6 py-3 text-xs font-medium text-[#F8F6F2] transition-colors hover:bg-[#A83D42]"
            >
              <span>Explore Spare Parts</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        ) : (
          <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12">
            <div className="space-y-3 lg:col-span-8">
              {invalidItems.length > 0 && (
                <div className="flex items-start gap-2.5 rounded-2xl border border-[#A83D42]/35 bg-[#A83D42]/[0.06] p-4 text-xs text-[#8E2F34]">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>
                    One or more items in your cart are unavailable or exceed live stock. Please adjust quantities or remove them before proceeding to checkout.
                  </span>
                </div>
              )}

              {items.map((item) => {
                const unavailable = item.available === false || item.stockQty <= 0;
                const overStock = !unavailable && item.quantity > item.stockQty;
                return (
                  <div
                    key={item.productId}
                    className={`flex flex-col justify-between gap-4 rounded-2xl border bg-white p-5 sm:flex-row sm:items-center ${
                      unavailable || overStock ? 'border-[#A83D42]/45' : 'border-[#E8E3DC]'
                    }`}
                  >
                    <div className="flex min-w-0 items-start gap-4">
                      <Link
                        href={`/parts/${item.slug}`}
                        className="h-20 w-20 shrink-0 overflow-hidden rounded-xl border border-[#E8E3DC] bg-[#F8F6F2]"
                      >
                        {item.primaryImageUrl ? (
                          /* eslint-disable-next-line @next/next/no-img-element */
                          <img
                            src={item.primaryImageUrl}
                            alt={item.name}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center font-mono text-[9px] text-[#77736F]">
                            {item.sku.slice(0, 7)}
                          </div>
                        )}
                      </Link>
                      <div className="min-w-0 space-y-2">
                        <span className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#77736F]">
                          {item.sku}
                        </span>
                        <Link
                          href={`/parts/${item.slug}`}
                          className="block text-base font-semibold text-[#171717] hover:text-[#A83D42]"
                        >
                          {item.name}
                        </Link>
                        <ConditionBadge grade={item.conditionGrade} testStatus={item.testStatus} />
                        {unavailable && (
                          <p className="text-[11px] font-medium text-[#A83D42]">
                            Currently unavailable / out of stock — remove to continue.
                          </p>
                        )}
                        {overStock && (
                          <p className="text-[11px] font-medium text-[#A83D42]">
                            Only {item.stockQty} unit(s) left in stock. Reduce quantity.
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-5 sm:justify-end">
                      <div className="inline-flex items-center rounded-full border border-[#E8E3DC] bg-[#F8F6F2]">
                        <button
                          type="button"
                          onClick={() => updateQuantity(item.productId, item.quantity - 1)}
                          aria-label="Decrease quantity"
                          className="p-2 text-[#171717] hover:text-[#A83D42]"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <span className="min-w-[30px] text-center font-mono text-xs font-semibold text-[#171717]">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => updateQuantity(item.productId, item.quantity + 1)}
                          disabled={unavailable || item.quantity >= item.stockQty}
                          aria-label="Increase quantity"
                          className="p-2 text-[#171717] hover:text-[#A83D42] disabled:opacity-35"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      <div className="text-right">
                        <span className="block font-mono text-base font-semibold text-[#171717]">
                          {formatBdt(item.priceBdt * item.quantity)}
                        </span>
                        <span className="text-[10.5px] text-[#77736F]">
                          {formatBdt(item.priceBdt)} each
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={() => removeItem(item.productId)}
                        aria-label={`Remove ${item.name}`}
                        className="rounded-lg p-2 text-[#77736F] hover:bg-[#F8F6F2] hover:text-[#A83D42]"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            <aside className="lg:col-span-4">
              <div className="glass-panel rounded-3xl p-6">
                <h2 className="font-serif text-2xl text-[#171717]">Estimated Summary</h2>

                <div className="mt-4">
                  <span className="block font-mono text-[10px] uppercase tracking-[0.08em] text-[#77736F]">
                    Delivery Zone
                  </span>
                  <div className="mt-2 grid grid-cols-2 gap-2">
                    {(['Dhaka', 'Outside Dhaka'] as const).map((zone) => (
                      <button
                        key={zone}
                        type="button"
                        onClick={() => setDistrict(zone)}
                        className={`rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${
                          district === zone
                            ? 'border-[#171717] bg-[#171717] text-[#F8F6F2]'
                            : 'border-[#E8E3DC] bg-white text-[#77736F] hover:text-[#171717]'
                        }`}
                      >
                        {zone}
                      </button>
                    ))}
                  </div>
                </div>

                <dl className="mt-6 space-y-3 border-t border-[#E8E3DC] pt-4 text-sm">
                  <div className="flex justify-between">
                    <dt className="text-[#77736F]">Subtotal</dt>
                    <dd className="font-mono font-medium text-[#171717]">
                      {formatBdt(subtotalBdt)}
                    </dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-[#77736F]">Standard Delivery</dt>
                    <dd className="font-mono font-medium text-[#171717]">
                      {deliveryFeeBdt === 0 ? 'Free' : formatBdt(deliveryFeeBdt)}
                    </dd>
                  </div>
                  <div className="flex justify-between border-t border-[#E8E3DC] pt-3 text-base font-semibold">
                    <dt className="text-[#171717]">Estimated Total</dt>
                    <dd className="font-mono text-[#171717]">{formatBdt(totalBdt)}</dd>
                  </div>
                </dl>

                <p className="mt-4 flex items-start gap-2 rounded-2xl border border-[#E8E3DC] bg-white p-3 text-[11px] leading-relaxed text-[#77736F]">
                  <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#849B83]" aria-hidden="true" />
                  <span>
                    Final prices, shipping fees, and stock are re-verified securely on the server inside <code className="font-mono">create_order_atomic()</code>.
                  </span>
                </p>

                {invalidItems.length > 0 ? (
                  <button
                    type="button"
                    disabled
                    className="mt-4 flex w-full cursor-not-allowed items-center justify-center rounded-full bg-[#E8E3DC] py-3 text-xs font-medium text-[#77736F]"
                  >
                    Fix Unavailable Items First
                  </button>
                ) : (
                  <Link
                    href="/checkout"
                    className="mt-4 flex w-full items-center justify-center gap-2 rounded-full bg-[#A83D42] py-3 text-xs font-medium text-white transition-colors hover:bg-[#8E2F34]"
                  >
                    <span>Proceed to Checkout</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                )}
              </div>
            </aside>
          </div>
        )}
      </div>
    </div>
  );
}
