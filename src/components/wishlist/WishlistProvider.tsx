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
  clearAccountWishlistAction,
  setAccountWishlistItemAction,
  syncAccountWishlistAction,
} from '@/lib/wishlist/actions';
import {
  parseStoredWishlistSlugs,
  toggleWishlistSlug,
  WISHLIST_STORAGE_KEY,
} from '@/lib/wishlist/storage';

interface WishlistContextValue {
  slugs: string[];
  count: number;
  isOpen: boolean;
  isAccountSynced: boolean;
  openDrawer: () => void;
  closeDrawer: () => void;
  hasItem: (slug: string) => boolean;
  toggleItem: (slug: string) => void;
  removeItem: (slug: string) => void;
  clearWishlist: () => void;
}

const WishlistContext = createContext<WishlistContextValue | null>(null);

export function WishlistProvider({
  children,
  isAuthenticated = false,
}: {
  children: ReactNode;
  isAuthenticated?: boolean;
}) {
  const [slugs, setSlugs] = useState<string[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [hydrated, setHydrated] = useState(false);
  const [isAccountSynced, setIsAccountSynced] = useState(false);

  useEffect(() => {
    let initial: string[] = [];
    try {
      initial = parseStoredWishlistSlugs(window.localStorage.getItem(WISHLIST_STORAGE_KEY));
      setSlugs(initial);
    } catch {
      setSlugs([]);
    } finally {
      setHydrated(true);
    }

    if (!isAuthenticated) {
      setIsAccountSynced(false);
      return;
    }

    let cancelled = false;
    syncAccountWishlistAction(initial)
      .then((res) => {
        if (cancelled) return;
        if (res.synced) {
          setIsAccountSynced(true);
          setSlugs(res.slugs);
        } else {
          setIsAccountSynced(false);
        }
      })
      .catch(() => {
        if (!cancelled) setIsAccountSynced(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isAuthenticated]);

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

  const toggleItem = useCallback(
    (slug: string) => {
      const normalized = slug.trim().toLowerCase();
      const willAdd = !slugs.includes(normalized);
      setSlugs((prev) => toggleWishlistSlug(prev, normalized));
      if (isAuthenticated && isAccountSynced) {
        void setAccountWishlistItemAction(normalized, willAdd).catch(() => {});
      }
    },
    [slugs, isAuthenticated, isAccountSynced]
  );

  const removeItem = useCallback(
    (slug: string) => {
      const normalized = slug.trim().toLowerCase();
      setSlugs((prev) => prev.filter((s) => s !== normalized));
      if (isAuthenticated && isAccountSynced) {
        void setAccountWishlistItemAction(normalized, false).catch(() => {});
      }
    },
    [isAuthenticated, isAccountSynced]
  );

  const clearWishlist = useCallback(() => {
    setSlugs([]);
    if (isAuthenticated && isAccountSynced) {
      void clearAccountWishlistAction().catch(() => {});
    }
  }, [isAuthenticated, isAccountSynced]);

  const value = useMemo<WishlistContextValue>(
    () => ({
      slugs,
      count: slugs.length,
      isOpen,
      isAccountSynced,
      openDrawer: () => setIsOpen(true),
      closeDrawer: () => setIsOpen(false),
      hasItem,
      toggleItem,
      removeItem,
      clearWishlist,
    }),
    [slugs, isOpen, isAccountSynced, hasItem, toggleItem, removeItem, clearWishlist]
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
