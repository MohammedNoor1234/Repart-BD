'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Minus, Plus, ShieldCheck, ShoppingBag, Trash2 } from 'lucide-react';
import { useCart } from '@/components/cart/CartProvider';
import { ConditionBadge } from '@/components/ui/ConditionBadge';
import { calculateOrderTotals, formatBdt } from '@/lib/domain/pricing';

export default function CartPage() {
  const { items, updateQuantity, removeItem, clearCart } = useCart();
  const [district, setDistrict] = useState<'Dhaka' | 'Outside Dhaka'>('Dhaka');

  const totals =
    items.length > 0
      ? calculateOrderTotals(
          items.map((i) => ({
            unitPriceBdt: i.priceBdt,
            quantity: i.quantity,
            availableStock: i.stockQty,
          })),
          district
        )
      : { subtotalBdt: 0, deliveryFeeBdt: 0, totalBdt: 0 };

  return (
    <div className="min-h-[78vh] bg-[#F8F6F2] py-12">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <span className="font-mono text-[10.5px] uppercase tracking-[0.12em] text-[#A83D42]">
              Temporary Guest Cart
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
              Visitors can browse and add items freely without creating an account. Login and server-side verification are only required when placing an order.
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
            {/* Cart Lines */}
            <div className="space-y-3 lg:col-span-8">
              {items.map((item) => (
                <div
                  key={item.productId}
                  className="flex flex-col justify-between gap-4 rounded-2xl border border-[#E8E3DC] bg-white p-5 sm:flex-row sm:items-center"
                >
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
                      <span className="min-w-[30px] text-center font-mono text-xs font-semibold">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => updateQuantity(item.productId, item.quantity + 1)}
                        disabled={item.quantity >= item.stockQty}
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
              ))}
            </div>

            {/* Order Summary */}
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
                      {formatBdt(totals.subtotalBdt)}
                    </dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-[#77736F]">Standard Delivery</dt>
                    <dd className="font-mono font-medium text-[#171717]">
                      {totals.deliveryFeeBdt === 0 ? 'Free' : formatBdt(totals.deliveryFeeBdt)}
                    </dd>
                  </div>
                  <div className="flex justify-between border-t border-[#E8E3DC] pt-3 text-base font-semibold">
                    <dt>Estimated Total</dt>
                    <dd className="font-mono text-[#171717]">{formatBdt(totals.totalBdt)}</dd>
                  </div>
                </dl>

                <p className="mt-4 flex items-start gap-2 rounded-2xl border border-[#E8E3DC] bg-white p-3 text-[11px] leading-relaxed text-[#77736F]">
                  <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#849B83]" aria-hidden="true" />
                  <span>
                    Authenticated checkout with atomic stock deduction and manual bKash/Nagad/COD verification activates once Supabase Auth is wired.
                  </span>
                </p>

                <Link
                  href="/auth/login?next=/cart"
                  className="mt-4 flex w-full items-center justify-center gap-2 rounded-full bg-[#A83D42] py-3 text-xs font-medium text-white transition-colors hover:bg-[#8E2F34]"
                >
                  <span>Sign In to Checkout</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>
            </aside>
          </div>
        )}
      </div>
    </div>
  );
}
