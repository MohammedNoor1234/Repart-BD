'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import {
  parseStoredWishlistSlugs,
  toggleWishlistSlug,
  WISHLIST_STORAGE_KEY,
} from '@/lib/wishlist/storage';

interface WishlistContextValue {
  slugs: string[];
  count: number;
  isOpen: boolean;
  openDrawer: () => void;
  closeDrawer: () => void;
  hasItem: (slug: string) => boolean;
  toggleItem: (slug: string) => void;
  removeItem: (slug: string) => void;
  clearWishlist: () => void;
}

const WishlistContext = createContext<WishlistContextValue | null>(null);

export function WishlistProvider({ children }: { children: ReactNode }) {
  const [slugs, setSlugs] = useState<string[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    try {
      setSlugs(parseStoredWishlistSlugs(window.localStorage.getItem(WISHLIST_STORAGE_KEY)));
    } catch {
      setSlugs([]);
    } finally {
      setHydrated(true);
    }
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(WISHLIST_STORAGE_KEY, JSON.stringify(slugs));
    } catch {
      // Ignore storage quota errors
    }
  }, [slugs, hydrated]);

  const hasItem = useCallback(
    (slug: string) => slugs.includes(slug.trim().toLowerCase()),
    [slugs]
  );

  const toggleItem = useCallback((slug: string) => {
    setSlugs((prev) => toggleWishlistSlug(prev, slug));
  }, []);

  const removeItem = useCallback((slug: string) => {
    const normalized = slug.trim().toLowerCase();
    setSlugs((prev) => prev.filter((s) => s !== normalized));
  }, []);

  const clearWishlist = useCallback(() => {
    setSlugs([]);
  }, []);

  const value = useMemo<WishlistContextValue>(
    () => ({
      slugs,
      count: slugs.length,
      isOpen,
      openDrawer: () => setIsOpen(true),
      closeDrawer: () => setIsOpen(false),
      hasItem,
      toggleItem,
      removeItem,
      clearWishlist,
    }),
    [slugs, isOpen, hasItem, toggleItem, removeItem, clearWishlist]
  );

  return <WishlistContext.Provider value={value}>{children}</WishlistContext.Provider>;
}

export function useWishlist() {
  const ctx = useContext(WishlistContext);
  if (!ctx) {
    throw new Error('useWishlist must be used within WishlistProvider');
  }
  return ctx;
}
