'use client';

import dynamic from 'next/dynamic';
import type { AiSupportMode } from '@/lib/ai-support/provider';

const CartDrawer = dynamic(
  () => import('@/components/cart/CartDrawer').then((m) => m.CartDrawer),
  { ssr: false }
);

const WishlistDrawer = dynamic(
  () => import('@/components/wishlist/WishlistDrawer').then((m) => m.WishlistDrawer),
  { ssr: false }
);

const FloatingSupportWidget = dynamic(
  () =>
    import('@/components/support/FloatingSupportWidget').then((m) => m.FloatingSupportWidget),
  { ssr: false }
);

const CookieConsentBanner = dynamic(
  () => import('@/components/shared/CookieConsentBanner').then((m) => m.CookieConsentBanner),
  { ssr: false }
);

interface LazyGlobalOverlaysProps {
  configuredProvider: AiSupportMode;
  userEmail?: string;
  userName?: string;
}

/**
 * Defers off-screen drawers and the floating support assistant bundle until after hydration
 * so every route loads leaner initial JavaScript without changing UX.
 */
export function LazyGlobalOverlays({
  configuredProvider,
  userEmail,
  userName,
}: LazyGlobalOverlaysProps) {
  return (
    <>
      <CartDrawer />
      <WishlistDrawer />
      <FloatingSupportWidget
        configuredProvider={configuredProvider}
        userEmail={userEmail}
        userName={userName}
      />
      <CookieConsentBanner />
    </>
  );
}
