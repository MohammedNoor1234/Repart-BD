'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { AnimatePresence, motion } from 'framer-motion';
import { Heart, Menu, ShoppingBag, User, X } from 'lucide-react';
import { BrandLogo } from '@/components/ui/BrandLogo';
import { useCart } from '@/components/cart/CartProvider';
import { useWishlist } from '@/components/wishlist/WishlistProvider';
import { EDITORIAL_EASE } from '@/components/motion/MotionPrimitives';
import type { BrandSettings } from '@/types/domain';

interface SiteHeaderProps {
  brand: BrandSettings;
  dataSource: 'supabase' | 'development_seed';
  isAuthenticated?: boolean;
  isStaff?: boolean;
  isAdmin?: boolean;
}

const NAV_LINKS = [
  { href: '/', label: 'Home' },
  { href: '/parts', label: 'Spare Parts' },
  { href: '/categories', label: 'Categories' },
  { href: '/sell-electronics', label: 'Sell Electronics' },
  { href: '/how-it-works', label: 'How It Works' },
  { href: '/partners', label: 'Partners' },
  { href: '/track-request', label: 'Track' },
];

export function SiteHeader({
  brand,
  dataSource,
  isAuthenticated = false,
  isAdmin = false,
}: SiteHeaderProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const pathname = usePathname();
  const { totalCount, openDrawer } = useCart();
  const { count: wishlistCount, openDrawer: openWishlist } = useWishlist();
  const dashboardHref = isAuthenticated ? (isAdmin ? '/admin' : '/dashboard') : '/auth/login';

  useEffect(() => {
    if (!mobileOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileOpen]);

  return (
    <header className="sticky top-0 z-40 w-full">
      {/* Public hub info strip (zero database/infrastructure status exposed) */}
      <div className="border-b border-[#E8E3DC]/90 bg-[#171717] text-[#F8F6F2]">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-3 py-1.5 font-mono text-[10.5px] sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-2">
            <span className="truncate">
              {dataSource === 'development_seed'
                ? `Sample preview inventory · ${brand.hubAddress}`
                : brand.hubAddress}
            </span>
          </div>
          <div className="hidden shrink-0 items-center gap-4 text-[#F8F6F2]/70 md:flex">
            <span>BDT (৳)</span>
            <span>{brand.operatingHours}</span>
          </div>
        </div>
      </div>

      {/* Opaque sticky navigation bar */}
      <div className="glass-nav">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-2 px-3 sm:px-5 lg:px-6">
          <div className="flex min-w-0 items-center gap-3 xl:gap-6">
            <BrandLogo />
            <nav aria-label="Main navigation" className="hidden items-center gap-0.5 xl:gap-1 lg:flex">
              {NAV_LINKS.map((item) => {
                const isActive =
                  item.href === '/'
                    ? pathname === '/'
                    : !item.href.includes('#') &&
                      (pathname === item.href || pathname.startsWith(`${item.href}/`));
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`relative shrink-0 whitespace-nowrap rounded-full px-2 py-1.5 text-[12px] font-medium transition-colors xl:px-3 xl:text-[13px] ${
                      isActive ? 'text-[#171717]' : 'text-[#77736F] hover:text-[#171717]'
                    }`}
                  >
                    {isActive && (
                      <motion.span
                        layoutId="header-active-pill"
                        transition={{ duration: 0.28, ease: EDITORIAL_EASE }}
                        className="absolute inset-0 -z-10 rounded-full border border-[#E8E3DC] bg-white/90 shadow-2xs"
                      />
                    )}
                    {item.label}
                  </Link>
                );
              })}
            </nav>
          </div>

          <div className="hidden shrink-0 items-center gap-1.5 xl:gap-2 lg:flex">
            <button
              type="button"
              onClick={openWishlist}
              className="glass-pill inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1.5 text-[12.5px] font-medium text-[#171717] transition-colors hover:border-[#A83D42]/45 hover:text-[#A83D42] xl:px-3 xl:text-[13px]"
              aria-label={`Open wishlist (${wishlistCount} saved items)`}
              title="Saved Wishlist"
            >
              <Heart className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="sr-only 2xl:not-sr-only">Saved</span>
              {wishlistCount > 0 && (
                <span className="inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#171717] px-1 font-mono text-[10px] font-semibold text-[#F8F6F2]">
                  {wishlistCount}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={openDrawer}
              className="glass-pill inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1.5 text-[12.5px] font-medium text-[#171717] transition-colors hover:border-[#A83D42]/45 hover:text-[#A83D42] xl:px-3 xl:text-[13px]"
              aria-label={`Open cart (${totalCount} items)`}
              title="Shopping Cart"
            >
              <ShoppingBag className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="sr-only xl:not-sr-only">Cart</span>
              {totalCount > 0 && (
                <span className="ml-0.5 inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#A83D42] px-1 font-mono text-[10px] font-semibold text-white">
                  {totalCount}
                </span>
              )}
            </button>
            <Link
              href={dashboardHref}
              className="glass-pill inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1.5 text-[12.5px] font-medium text-[#171717] transition-colors hover:border-[#171717]/30 xl:px-3.5 xl:text-[13px]"
            >
              <User className="h-3.5 w-3.5 shrink-0 text-[#77736F]" aria-hidden="true" />
              <span>{isAuthenticated ? 'Dashboard' : 'Sign In'}</span>
            </Link>
            <Link
              href="/sell-electronics"
              className="inline-flex shrink-0 items-center whitespace-nowrap rounded-full bg-[#A83D42] px-3.5 py-1.5 text-[12.5px] font-medium text-white shadow-xs transition-all duration-200 hover:bg-[#8E2F34] hover:shadow-sm xl:px-4 xl:text-[13px]"
            >
              Sell Device
            </Link>
          </div>

          {/* Mobile actions */}
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2 lg:hidden">
            <button
              type="button"
              onClick={openWishlist}
              aria-label={`Open wishlist (${wishlistCount} saved items)`}
              className="glass-pill relative inline-flex h-9 w-9 items-center justify-center rounded-full text-[#171717] sm:h-10 sm:w-10"
            >
              <Heart className="h-4 w-4" />
              {wishlistCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#171717] px-1 font-mono text-[9.5px] font-semibold text-[#F8F6F2]">
                  {wishlistCount}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={openDrawer}
              aria-label={`Open cart (${totalCount} items)`}
              className="glass-pill relative inline-flex h-9 w-9 items-center justify-center rounded-full text-[#171717] sm:h-10 sm:w-10"
            >
              <ShoppingBag className="h-4 w-4" />
              {totalCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#A83D42] px-1 font-mono text-[9.5px] font-semibold text-white">
                  {totalCount}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => setMobileOpen((prev) => !prev)}
              className="glass-pill inline-flex h-9 w-9 items-center justify-center rounded-full text-[#171717] sm:h-10 sm:w-10"
              aria-expanded={mobileOpen}
              aria-label="Toggle navigation menu"
            >
              {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </div>
        </div>
      </div>

      {/* Animated mobile navigation drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.2, ease: EDITORIAL_EASE }}
            className="border-b border-[#E8E3DC] bg-[#F8F6F2]/96 px-4 py-4 shadow-lg backdrop-blur-xl lg:hidden"
          >
            <nav aria-label="Mobile navigation" className="flex flex-col gap-1">
              {NAV_LINKS.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className="rounded-xl px-3.5 py-2.5 text-sm font-medium text-[#171717] hover:bg-white"
                >
                  {item.label}
                </Link>
              ))}
              <Link
                href="/repairs"
                onClick={() => setMobileOpen(false)}
                className="rounded-xl px-3.5 py-2.5 text-sm font-medium text-[#171717] hover:bg-white"
              >
                Book a Repair
              </Link>
              <Link
                href="/request-part"
                onClick={() => setMobileOpen(false)}
                className="rounded-xl px-3.5 py-2.5 text-sm font-medium text-[#171717] hover:bg-white"
              >
                Request a Part
              </Link>
              <Link
                href="/seller/apply"
                onClick={() => setMobileOpen(false)}
                className="rounded-xl px-3.5 py-2.5 text-sm font-medium text-[#171717] hover:bg-white"
              >
                Become a Seller
              </Link>
            </nav>
            <div className="mt-4 grid grid-cols-2 gap-2 border-t border-[#E8E3DC] pt-4">
              <Link
                href="/cart"
                onClick={() => setMobileOpen(false)}
                className="flex items-center justify-center gap-1.5 rounded-full border border-[#E8E3DC] bg-white py-2 text-xs font-medium text-[#171717]"
              >
                <ShoppingBag className="h-3.5 w-3.5" /> Cart ({totalCount})
              </Link>
              <Link
                href={dashboardHref}
                onClick={() => setMobileOpen(false)}
                className="flex items-center justify-center gap-1.5 rounded-full border border-[#E8E3DC] bg-white py-2 text-xs font-medium text-[#171717]"
              >
                <User className="h-3.5 w-3.5" /> {isAuthenticated ? 'Dashboard' : 'Sign In'}
              </Link>
            </div>
            <Link
              href="/sell-electronics"
              onClick={() => setMobileOpen(false)}
              className="mt-2.5 flex w-full items-center justify-center rounded-full bg-[#A83D42] py-2.5 text-xs font-medium text-white"
            >
              Request to Sell Electronics
            </Link>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
