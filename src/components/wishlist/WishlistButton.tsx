'use client';

import { Heart } from 'lucide-react';
import { useWishlist } from './WishlistProvider';

interface WishlistButtonProps {
  slug: string;
  productName: string;
  variant?: 'icon' | 'pill';
  className?: string;
}

export function WishlistButton({
  slug,
  productName,
  variant = 'icon',
  className = '',
}: WishlistButtonProps) {
  const { hasItem, toggleItem } = useWishlist();
  const saved = hasItem(slug);

  if (variant === 'pill') {
    return (
      <button
        type="button"
        onClick={() => toggleItem(slug)}
        aria-pressed={saved}
        aria-label={saved ? `Remove ${productName} from wishlist` : `Save ${productName} to wishlist`}
        className={`inline-flex items-center justify-center gap-1.5 rounded-full border px-4 py-3 text-sm font-medium transition-colors ${
          saved
            ? 'border-[#A83D42] bg-[#A83D42]/[0.08] text-[#A83D42]'
            : 'border-[#E8E3DC] bg-white text-[#171717] hover:border-[#A83D42] hover:text-[#A83D42]'
        } ${className}`}
      >
        <Heart className={`h-4 w-4 ${saved ? 'fill-current' : ''}`} aria-hidden="true" />
        <span>{saved ? 'Saved' : 'Wishlist'}</span>
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        toggleItem(slug);
      }}
      aria-pressed={saved}
      aria-label={saved ? `Remove ${productName} from wishlist` : `Save ${productName} to wishlist`}
      className={`inline-flex h-8 w-8 items-center justify-center rounded-full border backdrop-blur-sm transition-colors ${
        saved
          ? 'border-[#A83D42] bg-[#A83D42] text-white'
          : 'border-[#E8E3DC] bg-white/90 text-[#171717] hover:border-[#A83D42] hover:text-[#A83D42]'
      } ${className}`}
    >
      <Heart className={`h-3.5 w-3.5 ${saved ? 'fill-current' : ''}`} aria-hidden="true" />
    </button>
  );
}
