'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Minus, Plus, ShoppingBag } from 'lucide-react';
import { ProductVisual } from './ProductVisual';
import { useCart } from '@/components/cart/CartProvider';
import { WishlistButton } from '@/components/wishlist/WishlistButton';
import type { ProductDetail } from '@/types/domain';

export function ProductGallery({ product }: { product: ProductDetail }) {
  const [selectedIdx, setSelectedIdx] = useState(0);
  const images = product.images;
  const activeUrl = images[selectedIdx]?.url ?? product.primaryImageUrl;

  return (
    <div className="space-y-3">
      <div className="group h-80 overflow-hidden rounded-3xl border border-[#E8E3DC] bg-white sm:h-[380px]">
        <ProductVisual
          imageUrl={activeUrl}
          alt={images[selectedIdx]?.altText ?? product.name}
          categorySlug={product.categorySlug}
          sku={product.sku}
        />
      </div>

      {images.length > 1 && (
        <div className="flex gap-2 overflow-x-auto pb-1">
          {images.map((img, idx) => (
            <button
              key={img.id}
              type="button"
              onClick={() => setSelectedIdx(idx)}
              className={`h-16 w-16 shrink-0 overflow-hidden rounded-xl border transition-all ${
                idx === selectedIdx
                  ? 'border-[#A83D42] ring-2 ring-[#A83D42]/20'
                  : 'border-[#E8E3DC] opacity-70 hover:opacity-100'
              }`}
              aria-label={`View image ${idx + 1}`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={img.url} alt={img.altText} className="h-full w-full object-cover" />
            </button>
          ))}
        </div>
      )}

      {images.length === 0 && (
        <p className="text-center font-mono text-[10px] uppercase tracking-[0.08em] text-[#77736F]">
          Real bench photos attach from Supabase Storage (product-images)
        </p>
      )}
    </div>
  );
}

export function ProductPurchaseControls({ product }: { product: ProductDetail }) {
  const [qty, setQty] = useState(1);
  const { addItem } = useCart();
  const inStock = product.stockQty > 0;

  return (
    <div className="flex flex-wrap items-center gap-3">
      <div className="inline-flex items-center rounded-full border border-[#E8E3DC] bg-[#F8F6F2] p-1">
        <button
          type="button"
          onClick={() => setQty((q) => Math.max(1, q - 1))}
          disabled={!inStock || qty <= 1}
          aria-label="Decrease quantity"
          className="flex h-8 w-8 items-center justify-center rounded-full bg-white text-[#171717] transition-colors hover:text-[#A83D42] disabled:opacity-40"
        >
          <Minus className="h-3.5 w-3.5" />
        </button>
        <span className="min-w-[36px] text-center font-mono text-sm font-semibold">{qty}</span>
        <button
          type="button"
          onClick={() => setQty((q) => Math.min(product.stockQty, q + 1))}
          disabled={!inStock || qty >= product.stockQty}
          aria-label="Increase quantity"
          className="flex h-8 w-8 items-center justify-center rounded-full bg-white text-[#171717] transition-colors hover:text-[#A83D42] disabled:opacity-40"
        >
          <Plus className="h-3.5 w-3.5" />
        </button>
      </div>

      <button
        type="button"
        disabled={!inStock}
        onClick={() => addItem(product, qty)}
        className="inline-flex flex-1 items-center justify-center gap-2 rounded-full bg-[#A83D42] px-6 py-3 text-sm font-medium text-white shadow-xs transition-colors hover:bg-[#8E2F34] disabled:cursor-not-allowed disabled:opacity-45"
      >
        <ShoppingBag className="h-4 w-4" aria-hidden="true" />
        <span>{inStock ? 'Add to Cart' : 'Out of Stock'}</span>
      </button>

      <WishlistButton slug={product.slug} productName={product.name} variant="pill" />

      <Link
        href="/request-part"
        className="inline-flex items-center justify-center rounded-full border border-[#E8E3DC] bg-white px-5 py-3 text-sm font-medium text-[#171717] transition-colors hover:border-[#171717]"
      >
        Ask Compatibility
      </Link>
    </div>
  );
}
