'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertTriangle, ArrowUpRight, CheckCircle2, ShieldAlert, ShoppingBag, X } from 'lucide-react';
import { ConditionBadge } from '@/components/ui/ConditionBadge';
import { ProductVisual } from './ProductVisual';
import { useCart } from '@/components/cart/CartProvider';
import { getStockAvailability } from '@/lib/catalog/validation';
import { formatBdt } from '@/lib/domain/pricing';
import { CONDITION_GRADES } from '@/lib/domain/grades';
import { EDITORIAL_EASE } from '@/components/motion/MotionPrimitives';
import type { ProductSummary } from '@/types/domain';

interface ProductQuickViewProps {
  product: ProductSummary | null;
  isSampleData?: boolean;
  onClose: () => void;
}

export function ProductQuickView({
  product,
  isSampleData = false,
  onClose,
}: ProductQuickViewProps) {
  const { addItem } = useCart();

  useEffect(() => {
    if (!product) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [product, onClose]);

  return (
    <AnimatePresence>
      {product && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={onClose}
            className="fixed inset-0 z-50 bg-[#171717]/40 backdrop-blur-xs"
            aria-hidden="true"
          />
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 pointer-events-none">
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-label={`Quick view: ${product.name}`}
              initial={{ opacity: 0, scale: 0.96, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 10 }}
              transition={{ duration: 0.24, ease: EDITORIAL_EASE }}
              className="pointer-events-auto relative grid w-full max-w-2xl grid-cols-1 overflow-hidden rounded-3xl border border-[#E8E3DC] bg-white shadow-2xl md:grid-cols-12"
            >
              <button
                type="button"
                onClick={onClose}
                aria-label="Close quick view"
                className="glass-pill absolute top-3.5 right-3.5 z-10 flex h-8 w-8 items-center justify-center rounded-full text-[#171717] transition-colors hover:border-[#A83D42] hover:text-[#A83D42]"
              >
                <X className="h-4 w-4" />
              </button>

              <div className="h-56 md:col-span-5 md:h-auto">
                <ProductVisual
                  imageUrl={product.primaryImageUrl}
                  alt={product.name}
                  categorySlug={product.categorySlug}
                  sku={product.sku}
                />
              </div>

              <div className="flex flex-col justify-between p-6 md:col-span-7">
                <div>
                  <div className="flex flex-wrap items-center gap-2 font-mono text-[10px] uppercase tracking-[0.08em] text-[#77736F]">
                    <span>{product.categoryName}</span>
                    {product.brandName && <span>· {product.brandName}</span>}
                    {isSampleData && (
                      <span className="rounded bg-[#E8E3DC] px-1.5 py-0.5 text-[#242323]">
                        Sample
                      </span>
                    )}
                  </div>

                  <h3 className="mt-2 font-serif text-2xl leading-tight text-[#171717]">
                    {product.name}
                  </h3>

                  <div className="mt-3">
                    <ConditionBadge
                      grade={product.conditionGrade}
                      testStatus={product.testStatus}
                    />
                    <p className="mt-1.5 text-[11px] text-[#77736F]">
                      {CONDITION_GRADES[product.conditionGrade].description}
                    </p>
                  </div>

                  <div className="mt-4 rounded-xl border border-[#E8E3DC] bg-[#F8F6F2] p-3">
                    <span className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#77736F]">
                      Bench Test Notes
                    </span>
                    <p className="mt-1 text-xs leading-relaxed text-[#242323]">
                      {product.testNotes || 'No detailed test notes recorded.'}
                    </p>
                  </div>

                  {product.knownDefects && (
                    <div className="mt-2.5 flex items-start gap-2 rounded-xl border border-[#A83D42]/25 bg-[#A83D42]/[0.05] p-3 text-[11.5px] text-[#8E2F34]">
                      <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>{product.knownDefects}</span>
                    </div>
                  )}

                  {product.compatibilityUncertain && (
                    <div className="mt-2.5 flex items-center gap-1.5 text-[11px] text-[#77736F]">
                      <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-[#C65B60]" aria-hidden="true" />
                      <span>Verify connector pinout / revision before ordering</span>
                    </div>
                  )}
                </div>

                <div className="mt-6 border-t border-[#E8E3DC] pt-4">
                  <div className="flex items-baseline justify-between">
                    <span className="font-mono text-2xl font-semibold text-[#171717]">
                      {formatBdt(product.priceBdt)}
                    </span>
                    {(() => {
                      const avail = getStockAvailability(
                        product.stockQty,
                        product.minStockThreshold
                      );
                      return (
                        <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-[#77736F]">
                          <CheckCircle2
                            className={`h-3.5 w-3.5 ${
                              avail.status === 'in_stock'
                                ? 'text-[#849B83]'
                                : avail.status === 'low_stock'
                                  ? 'text-amber-600'
                                  : 'text-[#A83D42]'
                            }`}
                          />
                          {avail.label}
                        </span>
                      );
                    })()}
                  </div>

                  <div className="mt-4 flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={product.stockQty <= 0}
                      onClick={() => {
                        addItem(product, 1);
                        onClose();
                      }}
                      className="inline-flex flex-1 items-center justify-center gap-2 rounded-full bg-[#A83D42] px-4 py-2.5 text-xs font-medium text-white transition-colors hover:bg-[#8E2F34] disabled:cursor-not-allowed disabled:opacity-45"
                    >
                      <ShoppingBag className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Add to Cart</span>
                    </button>
                    <Link
                      href={`/parts/${product.slug}`}
                      onClick={onClose}
                      className="inline-flex items-center justify-center gap-1.5 rounded-full border border-[#E8E3DC] bg-white px-4 py-2.5 text-xs font-medium text-[#171717] transition-colors hover:border-[#171717]"
                    >
                      <span>Full Details</span>
                      <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                  </div>
                </div>
              </div>
            </motion.div>
          </div>
        </>
      )}
    </AnimatePresence>
  );
}
