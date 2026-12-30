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
}

export function ProductCard({
  product,
  isSampleData = false,
  matchReasonLabel,
}: ProductCardProps) {
  const [quickViewOpen, setQuickViewOpen] = useState(false);
  const { addItem } = useCart();
  const availability = getStockAvailability(product.stockQty, product.minStockThreshold);
  const inStock = availability.status !== 'out_of_stock';

  return (
    <>
      <article className="editorial-card group flex h-full flex-col justify-between overflow-hidden hover:-translate-y-0.5">
        <div>
          {/* Visual Header */}
          <div className="relative h-44 overflow-hidden border-b border-[#E8E3DC]">
            <Link href={`/parts/${product.slug}`} className="block h-full w-full">
              <ProductVisual
                imageUrl={product.primaryImageUrl}
                alt={product.name}
                categorySlug={product.categorySlug}
                sku={product.sku}
              />
            </Link>

            <span
              className={`absolute top-3 right-3 rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-medium backdrop-blur-sm ${getToneBadgeClasses(
                availability.tone
              )}`}
            >
              {availability.label}
            </span>

            {matchReasonLabel ? (
              <span className="glass-pill absolute top-3 left-3 rounded-full px-2 py-0.5 font-mono text-[9.5px] uppercase tracking-[0.06em] text-[#171717]">
                {matchReasonLabel}
              </span>
            ) : isSampleData ? (
              <span className="glass-pill absolute top-3 left-3 rounded-full px-2 py-0.5 font-mono text-[9.5px] uppercase tracking-[0.06em] text-[#77736F]">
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
              className="glass-pill absolute right-3 bottom-3 inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10.5px] font-medium text-[#171717] opacity-100 transition-all duration-200 hover:border-[#A83D42] hover:text-[#A83D42] focus:translate-y-0 focus:opacity-100 sm:translate-y-1 sm:opacity-0 sm:group-hover:translate-y-0 sm:group-hover:opacity-100"
            >
              <Eye className="h-3 w-3" aria-hidden="true" />
              <span>Quick view</span>
            </button>
          </div>

          {/* Details */}
          <div className="space-y-3 p-5">
            <div className="flex items-center justify-between gap-2 font-mono text-[10px] uppercase tracking-[0.08em] text-[#77736F]">
              <span className="truncate">{product.categoryName}</span>
              {product.brandName && <span className="shrink-0">{product.brandName}</span>}
            </div>

            <h3 className="text-[15px] font-semibold leading-snug tracking-[-0.015em] text-[#171717]">
              <Link
                href={`/parts/${product.slug}`}
                className="transition-colors hover:text-[#A83D42]"
              >
                {product.name}
              </Link>
            </h3>

            <ConditionBadge grade={product.conditionGrade} testStatus={product.testStatus} />

            <p className="line-clamp-2 text-xs leading-relaxed text-[#77736F]">
              {product.shortDescription}
            </p>

            {product.compatibilityUncertain && (
              <div className="flex items-center gap-1.5 rounded-xl border border-[#C65B60]/25 bg-[#F8F6F2] px-2.5 py-1.5 text-[10.5px] text-[#77736F]">
                <AlertTriangle className="h-3 w-3 shrink-0 text-[#C65B60]" aria-hidden="true" />
                <span>Verify connector/revision before ordering</span>
              </div>
            )}
          </div>
        </div>

        {/* Footer Price + Action */}
        <div className="flex items-center justify-between border-t border-[#E8E3DC]/80 bg-[#F8F6F2]/55 px-5 py-3.5">
          <div>
            <span className="block font-mono text-base font-semibold text-[#171717]">
              {formatBdt(product.priceBdt)}
            </span>
            <span className="text-[10.5px] text-[#77736F]">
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
              className="inline-flex items-center gap-1.5 rounded-full bg-[#171717] px-3.5 py-1.5 text-[11.5px] font-medium text-[#F8F6F2] transition-colors hover:bg-[#A83D42] disabled:cursor-not-allowed disabled:opacity-40"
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
