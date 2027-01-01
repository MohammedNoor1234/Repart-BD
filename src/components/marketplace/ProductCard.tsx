'use client';

import { useState } from 'react';
import Link from 'next/link';
import { AlertTriangle, Eye, ShoppingBag } from 'lucide-react';
import { ConditionBadge } from '@/components/ui/ConditionBadge';
import { WishlistButton } from '@/components/wishlist/WishlistButton';
import { ProductVisual } from './ProductVisual';
import { ProductQuickView } from './ProductQuickView';
import { useCart } from '@/components/cart/CartProvider';
import { getStockAvailability } from '@/lib/catalog/validation';
import { getToneBadgeClasses } from '@/lib/domain/customer-guidance';
import { formatBdt } from '@/lib/domain/pricing';
import type { ProductSummary } from '@/types/domain';

interface ProductCardProps {
  product: ProductSummary;
  isSampleData?: boolean;
  matchReasonLabel?: string;
  theme?: 'light' | 'dark';
}

export function ProductCard({
  product,
  isSampleData = false,
  matchReasonLabel,
  theme = 'light',
}: ProductCardProps) {
  const [quickViewOpen, setQuickViewOpen] = useState(false);
  const { addItem } = useCart();
  const availability = getStockAvailability(product.stockQty, product.minStockThreshold);
  const inStock = availability.status !== 'out_of_stock';
  const isDark = theme === 'dark';

  return (
    <>
      <article
        className={`group flex h-full flex-col justify-between overflow-hidden rounded-2xl border transition-all duration-200 hover:-translate-y-0.5 ${
          isDark
            ? 'border-white/[0.11] bg-[#1E1F1C] shadow-[0_1px_2px_rgba(0,0,0,0.35)] hover:border-[#D0666B]/45 hover:shadow-[0_14px_34px_rgba(0,0,0,0.45)]'
            : 'editorial-card'
        }`}
      >
        <div>
          {/* Visual Header */}
          <div
            className={`relative h-44 overflow-hidden border-b ${
              isDark ? 'border-white/[0.08]' : 'border-[#E8E3DC]'
            }`}
          >
            <Link href={`/parts/${product.slug}`} className="block h-full w-full">
              <ProductVisual
                imageUrl={product.primaryImageUrl}
                alt={product.name}
                categorySlug={product.categorySlug}
                sku={product.sku}
                theme={theme}
              />
            </Link>

            <span
              className={`absolute top-3 right-3 rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-medium backdrop-blur-sm ${
                isDark
                  ? availability.tone === 'positive'
                    ? 'border-[#A5B49D]/45 bg-[#1B2219]/92 text-[#D5E1CE]'
                    : availability.tone === 'pending'
                      ? 'border-amber-400/45 bg-[#2A2212]/92 text-amber-200'
                      : availability.tone === 'danger'
                        ? 'border-[#D0666B]/45 bg-[#2D1819]/92 text-[#F3B2B5]'
                        : 'border-white/20 bg-[#141413]/92 text-[#F6F4EF]'
                  : getToneBadgeClasses(availability.tone)
              }`}
            >
              {availability.label}
            </span>

            {matchReasonLabel ? (
              <span
                className={`absolute top-3 left-3 rounded-full border px-2 py-0.5 font-mono text-[9.5px] uppercase tracking-[0.06em] backdrop-blur-md ${
                  isDark
                    ? 'border-white/[0.14] bg-[#141413]/85 text-[#F6F4EF]'
                    : 'glass-pill text-[#171717]'
                }`}
              >
                {matchReasonLabel}
              </span>
            ) : isSampleData ? (
              <span
                className={`absolute top-3 left-3 rounded-full border px-2 py-0.5 font-mono text-[9.5px] uppercase tracking-[0.06em] backdrop-blur-md ${
                  isDark
                    ? 'border-white/[0.14] bg-[#141413]/85 text-[#F6F4EF]/75'
                    : 'glass-pill text-[#77736F]'
                }`}
              >
                Sample
              </span>
            ) : null}

            <WishlistButton
              slug={product.slug}
              productName={product.name}
              className="absolute bottom-3 left-3 z-10"
            />

            <button
              type="button"
              onClick={() => setQuickViewOpen(true)}
              aria-label={`Quick view ${product.name}`}
              className={`absolute right-3 bottom-3 inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[10.5px] font-medium opacity-100 backdrop-blur-md transition-all duration-200 focus:translate-y-0 focus:opacity-100 sm:translate-y-1 sm:opacity-0 sm:group-hover:translate-y-0 sm:group-hover:opacity-100 ${
                isDark
                  ? 'border-white/[0.16] bg-[#141413]/90 text-[#F6F4EF] hover:border-[#D0666B] hover:text-[#D0666B]'
                  : 'glass-pill text-[#171717] hover:border-[#A83D42] hover:text-[#A83D42]'
              }`}
            >
              <Eye className="h-3 w-3" aria-hidden="true" />
              <span>Quick view</span>
            </button>
          </div>

          {/* Details */}
          <div className="space-y-3 p-5">
            <div
              className={`flex items-center justify-between gap-2 font-mono text-[10px] uppercase tracking-[0.08em] ${
                isDark ? 'text-[#F6F4EF]/56' : 'text-[#77736F]'
              }`}
            >
              <span className="truncate">{product.categoryName}</span>
              {product.brandName && <span className="shrink-0">{product.brandName}</span>}
            </div>

            <h3
              className={`text-[15px] font-semibold leading-snug tracking-[-0.015em] ${
                isDark ? 'text-[#F6F4EF]' : 'text-[#171717]'
              }`}
            >
              <Link
                href={`/parts/${product.slug}`}
                className={`transition-colors ${
                  isDark ? 'hover:text-[#D0666B]' : 'hover:text-[#A83D42]'
                }`}
              >
                {product.name}
              </Link>
            </h3>

            <ConditionBadge
              grade={product.conditionGrade}
              testStatus={product.testStatus}
              theme={theme}
            />

            <p
              className={`line-clamp-2 text-xs leading-relaxed ${
                isDark ? 'text-[#F6F4EF]/65' : 'text-[#77736F]'
              }`}
            >
              {product.shortDescription}
            </p>

            {product.compatibilityUncertain && (
              <div
                className={`flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-[10.5px] ${
                  isDark
                    ? 'border-[#D0666B]/30 bg-white/[0.035] text-[#F6F4EF]/72'
                    : 'border-[#C65B60]/25 bg-[#F8F6F2] text-[#77736F]'
                }`}
              >
                <AlertTriangle className="h-3 w-3 shrink-0 text-[#C65B60]" aria-hidden="true" />
                <span>Verify connector/revision before ordering</span>
              </div>
            )}
          </div>
        </div>

        {/* Footer Price + Action */}
        <div
          className={`flex items-center justify-between border-t px-5 py-3.5 ${
            isDark
              ? 'border-white/[0.08] bg-white/[0.025]'
              : 'border-[#E8E3DC]/80 bg-[#F8F6F2]/55'
          }`}
        >
          <div>
            <span
              className={`block font-mono text-base font-semibold ${
                isDark ? 'text-[#F6F4EF]' : 'text-[#171717]'
              }`}
            >
              {formatBdt(product.priceBdt)}
            </span>
            <span className={`text-[10.5px] ${isDark ? 'text-[#F6F4EF]/56' : 'text-[#77736F]'}`}>
              {product.warrantyDays > 0
                ? `${product.warrantyDays}-day test warranty`
                : 'No warranty (Donor)'}
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={!inStock}
              onClick={() => addItem(product, 1)}
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[11.5px] font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
                isDark
                  ? 'bg-[#F6F4EF] text-[#171717] hover:bg-[#A83D42] hover:text-white'
                  : 'bg-[#171717] text-[#F8F6F2] hover:bg-[#A83D42]'
              }`}
            >
              <ShoppingBag className="h-3 w-3" aria-hidden="true" />
              <span>Add</span>
            </button>
          </div>
        </div>
      </article>

      <ProductQuickView
        product={quickViewOpen ? product : null}
        isSampleData={isSampleData}
        onClose={() => setQuickViewOpen(false)}
      />
    </>
  );
}
