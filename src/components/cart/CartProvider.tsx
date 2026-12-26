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
import type { ConditionGrade, ProductSummary, TestStatus } from '@/types/domain';

export interface GuestCartItem {
  productId: string;
  sku: string;
  slug: string;
  name: string;
  priceBdt: number;
  stockQty: number;
  conditionGrade: ConditionGrade;
  testStatus: TestStatus;
  primaryImageUrl?: string | null;
  available?: boolean;
  quantity: number;
}

interface CartContextValue {
  items: GuestCartItem[];
  totalCount: number;
  subtotalBdt: number;
  isOpen: boolean;
  openDrawer: () => void;
  closeDrawer: () => void;
  addItem: (product: ProductSummary, quantity?: number) => void;
  updateQuantity: (productId: string, quantity: number) => void;
  removeItem: (productId: string) => void;
  clearCart: () => void;
  syncFromLiveCatalog: (
    liveItems: {
      productId: string;
      name: string;
      priceBdt: number;
      stockQty: number;
      available: boolean;
      primaryImageUrl: string | null;
    }[]
  ) => void;
}

const STORAGE_KEY = 'repart_bd_guest_cart_v1';
const CartContext = createContext<CartContextValue | null>(null);

export function CartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<GuestCartItem[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as GuestCartItem[];
        if (Array.isArray(parsed)) {
          setItems(parsed.filter((item) => item && item.productId && item.quantity > 0));
        }
      }
    } catch {
      // Ignore malformed storage data
    } finally {
      setHydrated(true);
    }
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch {
      // Ignore storage quota errors
    }
  }, [items, hydrated]);

  const addItem = useCallback((product: ProductSummary, quantity = 1) => {
    if (product.stockQty <= 0) return;
    setItems((prev) => {
      const existing = prev.find((i) => i.productId === product.id);
      if (existing) {
        const nextQty = Math.min(product.stockQty, existing.quantity + quantity);
        return prev.map((i) =>
          i.productId === product.id
            ? {
                ...i,
                quantity: nextQty,
                stockQty: product.stockQty,
                priceBdt: product.priceBdt,
                primaryImageUrl: product.primaryImageUrl,
                available: product.stockQty > 0,
              }
            : i
        );
      }
      return [
        ...prev,
        {
          productId: product.id,
          sku: product.sku,
          slug: product.slug,
          name: product.name,
          priceBdt: product.priceBdt,
          stockQty: product.stockQty,
          conditionGrade: product.conditionGrade,
          testStatus: product.testStatus,
          primaryImageUrl: product.primaryImageUrl,
          available: product.stockQty > 0,
          quantity: Math.min(product.stockQty, Math.max(1, quantity)),
        },
      ];
    });
    setIsOpen(true);
  }, []);

  const updateQuantity = useCallback((productId: string, quantity: number) => {
    setItems((prev) => {
      if (quantity <= 0) {
        return prev.filter((i) => i.productId !== productId);
      }
      return prev.map((i) =>
        i.productId === productId
          ? { ...i, quantity: Math.min(i.stockQty, Math.floor(quantity)) }
          : i
      );
    });
  }, []);

  const removeItem = useCallback((productId: string) => {
    setItems((prev) => prev.filter((i) => i.productId !== productId));
  }, []);

  const clearCart = useCallback(() => {
    setItems([]);
  }, []);

  const syncFromLiveCatalog = useCallback(
    (
      liveItems: {
        productId: string;
        name: string;
        priceBdt: number;
        stockQty: number;
        available: boolean;
        primaryImageUrl: string | null;
      }[]
    ) => {
      const map = new Map(liveItems.map((l) => [l.productId, l]));
      setItems((prev) =>
        prev.map((item) => {
          const live = map.get(item.productId);
          if (!live) {
            return { ...item, stockQty: 0, available: false };
          }
          return {
            ...item,
            name: live.name,
            priceBdt: live.priceBdt,
            stockQty: live.stockQty,
            available: live.available,
            primaryImageUrl: live.primaryImageUrl,
          };
        })
      );
    },
    []
  );

  const value = useMemo<CartContextValue>(() => {
    const totalCount = items.reduce((sum, i) => sum + i.quantity, 0);
    const subtotalPaisa = items.reduce((sum, i) => sum + Math.round(i.priceBdt * 100) * i.quantity, 0);
    return {
      items,
      totalCount,
      subtotalBdt: subtotalPaisa / 100,
      isOpen,
      openDrawer: () => setIsOpen(true),
      closeDrawer: () => setIsOpen(false),
      addItem,
      updateQuantity,
      removeItem,
      clearCart,
      syncFromLiveCatalog,
    };
  }, [items, isOpen, addItem, updateQuantity, removeItem, clearCart, syncFromLiveCatalog]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) {
    throw new Error('useCart must be used within CartProvider');
  }
  return ctx;
}
