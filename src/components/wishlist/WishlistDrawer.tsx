'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, Heart, Info, ShoppingBag, Trash2, X } from 'lucide-react';
import { useCart } from '@/components/cart/CartProvider';
import { EDITORIAL_EASE } from '@/components/motion/MotionPrimitives';
import { ConditionBadge } from '@/components/ui/ConditionBadge';
import { formatBdt } from '@/lib/domain/pricing';
import type { ProductSummary } from '@/types/domain';
import { useWishlist } from './WishlistProvider';

export function WishlistDrawer() {
  const { slugs, count, isOpen, isAccountSynced, closeDrawer, removeItem, clearWishlist } =
    useWishlist();
  const { addItem } = useCart();
  const [products, setProducts] = useState<ProductSummary[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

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

  useEffect(() => {
    if (!isOpen) return;
    if (slugs.length === 0) {
      setProducts([]);
      setError(null);
      return;
    }

    const controller = new AbortController();
    setLoading(true);
    setError(null);

    fetch(`/api/catalog/wishlist-items?slugs=${encodeURIComponent(slugs.join(','))}`, {
      signal: controller.signal,
    })
      .then(async (res) => {
        if (!res.ok) throw new Error('Unable to refresh saved items right now.');
        return (await res.json()) as { products: ProductSummary[] };
      })
      .then((data) => {
        setProducts(Array.isArray(data.products) ? data.products : []);
      })
      .catch((err) => {
        if (err?.name !== 'AbortError') {
          setError('Unable to refresh live catalog details for saved items.');
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [isOpen, slugs]);

  const foundSlugs = new Set(products.map((p) => p.slug.toLowerCase()));
  const unavailableSlugs = slugs.filter((s) => !foundSlugs.has(s));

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
            aria-label="Saved wishlist"
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ duration: 0.32, ease: EDITORIAL_EASE }}
            className="fixed inset-y-0 right-0 z-50 flex w-full max-w-md flex-col border-l border-[#E8E3DC] bg-[#F8F6F2]/95 shadow-2xl backdrop-blur-xl"
          >
            <div className="flex items-center justify-between border-b border-[#E8E3DC] px-6 py-5">
              <div className="flex items-center gap-2.5">
                <Heart className="h-4 w-4 text-[#A83D42]" aria-hidden="true" />
                <h2 className="font-serif text-2xl tracking-[-0.02em] text-[#171717]">
                  Saved Wishlist
                </h2>
                <span className="rounded-full bg-[#E8E3DC] px-2 py-0.5 font-mono text-[11px] font-medium text-[#242323]">
                  {count}
                </span>
              </div>
              <button
                type="button"
                onClick={closeDrawer}
                aria-label="Close wishlist drawer"
                className="flex h-8 w-8 items-center justify-center rounded-full border border-[#E8E3DC] bg-white text-[#171717] transition-colors hover:border-[#A83D42] hover:text-[#A83D42]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Honest sync status indicator */}
            <div className="border-b border-[#E8E3DC] bg-white/80 px-6 py-3">
              <p className="flex items-start gap-2 text-[11px] leading-relaxed text-[#77736F]">
                <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#A83D42]" aria-hidden="true" />
                <span>
                  {isAccountSynced
                    ? 'Synced to your RePart BD account across your signed-in devices.'
                    : 'Your wishlist is saved on this browser only. Sign in after account sync is enabled to access items across devices.'}
                </span>
              </p>
            </div>

            <div className="flex-1 overflow-y-auto px-6 py-5">
              {slugs.length === 0 ? (
                <div className="flex h-full flex-col items-center justify-center text-center">
                  <div className="flex h-12 w-12 items-center justify-center rounded-full border border-[#E8E3DC] bg-white">
                    <Heart className="h-5 w-5 text-[#77736F]" aria-hidden="true" />
                  </div>
                  <p className="mt-4 font-serif text-xl text-[#171717]">No saved parts yet</p>
                  <p className="mt-1.5 max-w-xs text-xs leading-relaxed text-[#77736F]">
                    Tap the heart icon on any spare part to bookmark it here while browsing.
                  </p>
                  <Link
                    href="/parts"
                    onClick={closeDrawer}
                    className="mt-5 inline-flex items-center gap-2 rounded-full bg-[#171717] px-5 py-2.5 text-xs font-medium text-[#F8F6F2] transition-colors hover:bg-[#A83D42]"
                  >
                    <span>Browse Spare Parts</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                </div>
              ) : (
                <div className="space-y-3">
                  {loading && (
                    <p className="py-2 text-center font-mono text-[11px] text-[#77736F]">
                      Refreshing live catalog availability...
                    </p>
                  )}
                  {error && (
                    <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                      {error}
                    </p>
                  )}
                  <ul className="space-y-3">
                    {products.map((item) => {
                      const inStock = item.stockQty > 0;
                      return (
                        <li
                          key={item.id}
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
                                <div className="mt-1.5">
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
                              onClick={() => removeItem(item.slug)}
                              aria-label={`Remove ${item.name} from wishlist`}
                              className="rounded-lg p-1.5 text-[#77736F] transition-colors hover:bg-[#F8F6F2] hover:text-[#A83D42]"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>

                          <div className="mt-3 flex items-center justify-between border-t border-[#E8E3DC]/70 pt-3">
                            <span className="font-mono text-sm font-semibold text-[#171717]">
                              {formatBdt(item.priceBdt)}
                            </span>
                            <button
                              type="button"
                              disabled={!inStock}
                              onClick={() => {
                                addItem(item, 1);
                                closeDrawer();
                              }}
                              className="inline-flex items-center gap-1.5 rounded-full bg-[#171717] px-3 py-1.5 text-[11px] font-medium text-[#F8F6F2] transition-colors hover:bg-[#A83D42] disabled:cursor-not-allowed disabled:opacity-40"
                            >
                              <ShoppingBag className="h-3 w-3" aria-hidden="true" />
                              <span>{inStock ? 'Add to Cart' : 'Out of Stock'}</span>
                            </button>
                          </div>
                        </li>
                      );
                    })}

                    {!loading &&
                      unavailableSlugs.map((slug) => (
                        <li
                          key={slug}
                          className="flex items-center justify-between gap-3 rounded-2xl border border-dashed border-[#E8E3DC] bg-white/60 p-3.5 text-xs text-[#77736F]"
                        >
                          <div className="min-w-0">
                            <p className="truncate font-mono text-[11px] text-[#242323]">{slug}</p>
                            <p className="text-[10.5px]">No longer published in the catalog.</p>
                          </div>
                          <button
                            type="button"
                            onClick={() => removeItem(slug)}
                            aria-label={`Remove unavailable item ${slug}`}
                            className="rounded-lg p-1.5 text-[#77736F] hover:text-[#A83D42]"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </li>
                      ))}
                  </ul>
                </div>
              )}
            </div>

            {slugs.length > 0 && (
              <div className="flex items-center justify-between border-t border-[#E8E3DC] bg-white px-6 py-4">
                <span className="font-mono text-[11px] text-[#77736F]">
                  {count} saved item{count === 1 ? '' : 's'}
                </span>
                <button
                  type="button"
                  onClick={clearWishlist}
                  className="text-xs font-medium text-[#A83D42] hover:text-[#8E2F34]"
                >
                  Clear wishlist
                </button>
              </div>
            )}
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}
