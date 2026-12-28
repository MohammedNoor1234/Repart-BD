'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, Minus, Plus, ShieldCheck, ShoppingBag, Trash2, X } from 'lucide-react';
import { useCart } from './CartProvider';
import { ConditionBadge } from '@/components/ui/ConditionBadge';
import { formatBdt } from '@/lib/domain/pricing';
import { EDITORIAL_EASE } from '@/components/motion/MotionPrimitives';

export function CartDrawer() {
  const { items, totalCount, subtotalBdt, isOpen, closeDrawer, updateQuantity, removeItem } =
    useCart();

  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeDrawer();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen, closeDrawer]);

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22 }}
            onClick={closeDrawer}
            className="fixed inset-0 z-50 bg-[#171717]/35 backdrop-blur-xs"
            aria-hidden="true"
          />
          <motion.aside
            role="dialog"
            aria-modal="true"
            aria-label="Shopping cart"
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ duration: 0.32, ease: EDITORIAL_EASE }}
            className="fixed inset-y-0 right-0 z-50 flex w-full max-w-md flex-col border-l border-[#E8E3DC] bg-[#F8F6F2]/95 shadow-2xl backdrop-blur-xl"
          >
            <div className="flex items-center justify-between border-b border-[#E8E3DC] px-6 py-5">
              <div className="flex items-center gap-2.5">
                <ShoppingBag className="h-4 w-4 text-[#A83D42]" aria-hidden="true" />
                <h2 className="font-serif text-2xl tracking-[-0.02em] text-[#171717]">
                  Your Cart
                </h2>
                <span className="rounded-full bg-[#E8E3DC] px-2 py-0.5 font-mono text-[11px] font-medium text-[#242323]">
                  {totalCount}
                </span>
              </div>
              <button
                type="button"
                onClick={closeDrawer}
                aria-label="Close cart drawer"
                className="flex h-8 w-8 items-center justify-center rounded-full border border-[#E8E3DC] bg-white text-[#171717] transition-colors hover:border-[#A83D42] hover:text-[#A83D42]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-6 py-5">
              {items.length === 0 ? (
                <div className="flex h-full flex-col items-center justify-center text-center">
                  <div className="flex h-12 w-12 items-center justify-center rounded-full border border-[#E8E3DC] bg-white">
                    <ShoppingBag className="h-5 w-5 text-[#77736F]" aria-hidden="true" />
                  </div>
                  <p className="mt-4 font-serif text-xl text-[#171717]">Your cart is empty</p>
                  <p className="mt-1.5 max-w-xs text-xs leading-relaxed text-[#77736F]">
                    Browse graded RAM, SSDs, panels, chargers, and donor boards—no account required to build a cart.
                  </p>
                  <Link
                    href="/parts"
                    onClick={closeDrawer}
                    className="mt-5 inline-flex items-center gap-2 rounded-full bg-[#171717] px-5 py-2.5 text-xs font-medium text-[#F8F6F2] transition-colors hover:bg-[#A83D42]"
                  >
                    <span>Explore Spare Parts</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                </div>
              ) : (
                <ul className="space-y-3">
                  {items.map((item) => (
                    <li
                      key={item.productId}
                      className="rounded-2xl border border-[#E8E3DC] bg-white p-4"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex min-w-0 items-start gap-3">
                          <div className="h-14 w-14 shrink-0 overflow-hidden rounded-xl border border-[#E8E3DC] bg-[#F8F6F2]">
                            {item.primaryImageUrl ? (
                              /* eslint-disable-next-line @next/next/no-img-element */
                              <img
                                src={item.primaryImageUrl}
                                alt={item.name}
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              <div className="flex h-full w-full items-center justify-center font-mono text-[8px] text-[#77736F]">
                                PART
                              </div>
                            )}
                          </div>
                          <div className="min-w-0">
                            <span className="font-mono text-[10px] uppercase tracking-[0.06em] text-[#77736F]">
                              {item.sku}
                            </span>
                            <Link
                              href={`/parts/${item.slug}`}
                              onClick={closeDrawer}
                              className="mt-0.5 block truncate text-sm font-medium text-[#171717] hover:text-[#A83D42]"
                            >
                              {item.name}
                            </Link>
                            <div className="mt-2">
                              <ConditionBadge
                                grade={item.conditionGrade}
                                testStatus={item.testStatus}
                                compact
                              />
                            </div>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => removeItem(item.productId)}
                          aria-label={`Remove ${item.name}`}
                          className="rounded-lg p-1.5 text-[#77736F] transition-colors hover:bg-[#F8F6F2] hover:text-[#A83D42]"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>

                      <div className="mt-4 flex items-center justify-between border-t border-[#E8E3DC]/70 pt-3">
                        <div className="inline-flex items-center rounded-full border border-[#E8E3DC] bg-[#F8F6F2]">
                          <button
                            type="button"
                            onClick={() => updateQuantity(item.productId, item.quantity - 1)}
                            aria-label="Decrease quantity"
                            className="p-1.5 text-[#171717] hover:text-[#A83D42]"
                          >
                            <Minus className="h-3 w-3" />
                          </button>
                          <span className="min-w-[26px] text-center font-mono text-xs font-medium">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() => updateQuantity(item.productId, item.quantity + 1)}
                            disabled={item.quantity >= item.stockQty}
                            aria-label="Increase quantity"
                            className="p-1.5 text-[#171717] hover:text-[#A83D42] disabled:opacity-35"
                          >
                            <Plus className="h-3 w-3" />
                          </button>
                        </div>
                        <span className="font-mono text-sm font-semibold text-[#171717]">
                          {formatBdt(item.priceBdt * item.quantity)}
                        </span>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {items.length > 0 && (
              <div className="border-t border-[#E8E3DC] bg-white px-6 py-5">
                <div className="flex items-baseline justify-between">
                  <span className="text-xs uppercase tracking-[0.08em] text-[#77736F] font-mono">
                    Estimated Subtotal
                  </span>
                  <span className="font-mono text-lg font-semibold text-[#171717]">
                    {formatBdt(subtotalBdt)}
                  </span>
                </div>
                <p className="mt-2 flex items-start gap-1.5 text-[11px] leading-relaxed text-[#77736F]">
                  <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#849B83]" aria-hidden="true" />
                  <span>
                    Temporary guest cart saved locally. Sign-in and server-side stock/price revalidation apply at checkout.
                  </span>
                </p>
                <div className="mt-4 grid grid-cols-1 gap-2">
                  <Link
                    href="/checkout"
                    onClick={closeDrawer}
                    className="flex items-center justify-center gap-2 rounded-full bg-[#A83D42] py-3 text-xs font-medium text-white transition-colors hover:bg-[#8E2F34]"
                  >
                    <span>Proceed to Checkout</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                  <Link
                    href="/cart"
                    onClick={closeDrawer}
                    className="flex items-center justify-center rounded-full border border-[#E8E3DC] bg-[#F8F6F2] py-2 text-xs font-medium text-[#171717] hover:border-[#171717]"
                  >
                    View Full Cart
                  </Link>
                </div>
              </div>
            )}
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}
