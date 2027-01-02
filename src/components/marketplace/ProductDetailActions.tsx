'use client';

import { useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Minus, Plus, ShoppingBag, Zap } from 'lucide-react';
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
              className={`relative h-16 w-16 shrink-0 overflow-hidden rounded-xl border transition-all ${
                idx === selectedIdx
                  ? 'border-[#A83D42] ring-2 ring-[#A83D42]/20'
                  : 'border-[#E8E3DC] opacity-70 hover:opacity-100'
              }`}
              aria-label={`View image ${idx + 1}`}
            >
              <Image
                src={img.url}
                alt={img.altText}
                fill
                sizes="64px"
                className="object-cover"
              />
            </button>
          ))}
        </div>
      )}

      {images.length === 0 && (
        <p className="text-center font-mono text-[10px] uppercase tracking-[0.08em] text-[#77736F]">
          Bench photos are attached after technician inspection
        </p>
      )}
    </div>
  );
}

export function ProductPurchaseControls({ product }: { product: ProductDetail }) {
  const [qty, setQty] = useState(1);
  const router = useRouter();
  const { addItem, closeDrawer } = useCart();
  const inStock = product.stockQty > 0;

  const handleBuyNow = () => {
    if (!inStock) return;
    addItem(product, qty);
    closeDrawer?.();
    router.push('/checkout');
  };

  return (
    <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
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
        <span className="min-w-[36px] text-center font-mono text-sm font-semibold text-[#171717]">
          {qty}
        </span>
        <button
          type="button"
          onClick={() => setQty((q) => Math.min(product.stockQty, q + 1))}
          disabled={!inStock || qty >= product.stockQty}
          aria-label="Increase quantity"
          className="flex h-8 w-8 items-center justify-center rounded-full bg-white text-[#171717] transition-colors hover:text-[#A83D42] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A83D42] disabled:opacity-40"
        >
          <Plus className="h-3.5 w-3.5" />
        </button>
      </div>

      <button
        type="button"
        disabled={!inStock}
        onClick={() => addItem(product, qty)}
        className="inline-flex flex-1 min-w-[140px] items-center justify-center gap-2 rounded-full bg-[#A83D42] px-5 py-3 text-sm font-medium text-white shadow-xs transition-colors hover:bg-[#8E2F34] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C65B60] focus-visible:ring-offset-2 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-45"
      >
        <ShoppingBag className="h-4 w-4" aria-hidden="true" />
        <span>{inStock ? 'Add to Cart' : 'Out of Stock'}</span>
      </button>

      <button
        type="button"
        disabled={!inStock}
        onClick={handleBuyNow}
        className="inline-flex min-w-[125px] items-center justify-center gap-1.5 rounded-full bg-[#171717] px-5 py-3 text-sm font-medium text-[#F8F6F2] transition-colors hover:bg-[#A83D42] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A83D42] focus-visible:ring-offset-2 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-45"
      >
        <Zap className="h-4 w-4" aria-hidden="true" />
        <span>Buy Now</span>
      </button>

      <WishlistButton slug={product.slug} productName={product.name} variant="pill" />

      <Link
        href="/request-part"
        className="inline-flex items-center justify-center rounded-full border border-[#E8E3DC] bg-white px-4 py-3 text-sm font-medium text-[#171717] transition-colors hover:border-[#171717]"
      >
        Ask Compatibility
      </Link>
    </div>
  );
}
