'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowRight,
  ChevronDown,
  Heart,
  Moon,
  ShoppingBag,
  Sun,
} from 'lucide-react';
import { useCart } from '@/components/cart/CartProvider';
import { useWishlist } from '@/components/wishlist/WishlistProvider';
import { useConceptTheme } from '@/components/concept/ConceptThemeProvider';
import {
  ATTIO_SETTLE_EASE,
  CONCEPT_EASE,
  ConceptScrollProgress,
} from '@/components/concept/motion/ConceptMotion';
import { ConceptLogoMark } from '@/components/concept/ui/ConceptLogo';
import {
  AnimatedMenuToggle,
  EditorialMenuDrawer,
} from '@/components/layout/EditorialMenuDrawer';
import { HeaderNotificationBell } from '@/components/layout/HeaderNotificationBell';
import type { HeaderNotificationPreview } from '@/lib/notifications/header-preview';
import type { BrandSettings } from '@/types/domain';

interface SiteHeaderProps {
  brand: BrandSettings;
  dataSource: 'supabase' | 'development_seed';
  isAuthenticated?: boolean;
  isStaff?: boolean;
  isAdmin?: boolean;
  notifications?: HeaderNotificationPreview[];
  unreadNotificationCount?: number;
}

interface MenuGroup {
  eyebrow: string;
  items: { title: string; description: string; href: string; prefetch?: boolean }[];
}

const EXPLORE_GROUPS: MenuGroup[] = [
  {
    eyebrow: 'Marketplace',
    items: [
      { title: 'All Spare Parts', description: 'Browse live graded inventory', href: '/parts' },
      { title: 'Browse Categories', description: 'Phones, laptops, TV & more', href: '/categories' },
      { title: 'Request a Part', description: 'Ask our lab to source it', href: '/request-part' },
    ],
  },
  {
    eyebrow: 'Transparency',
    items: [
      { title: 'How It Works', description: 'Six-step buyback & grading flow', href: '/how-it-works' },
      { title: 'Track Request', description: 'Look up RPB / RPO status', href: '/track-request' },
      { title: 'FAQ', description: 'Shipping, warranty & policies', href: '/faq' },
    ],
  },
  {
    eyebrow: 'Company',
    items: [
      { title: 'About RePart BD', description: 'Circular hardware mission', href: '/about' },
      { title: 'Support Desk', description: 'AI assistant & human escalation', href: '/support' },
      { title: 'Contact Hub', description: 'Mirpur-10, Dhaka drop-off', href: '/contact' },
    ],
  },
];

const SERVICES_GROUPS: MenuGroup[] = [
  {
    eyebrow: 'Sell & Repair',
    items: [
      { title: 'Sell Electronics', description: 'Submit faults for honest quote', href: '/sell-electronics' },
      { title: 'Book a Repair', description: 'Log phone, laptop or panel fault', href: '/repairs' },
    ],
  },
  {
    eyebrow: 'Partners & Sellers',
    items: [
      { title: 'Become a Seller', description: 'List verified spare parts', href: '/seller/apply' },
      { title: 'Repair Shop Partners', description: 'B2B OEM & donor lots', href: '/partners' },
      { title: 'Seller Portal', description: 'Sign in to manage listings', href: '/seller', prefetch: false },
    ],
  },
  {
    eyebrow: 'Account Access',
    items: [
      { title: 'Create Free Account', description: 'Required to order or save quotes', href: '/auth/signup' },
      { title: 'Sign In', description: 'View orders, buybacks & repairs', href: '/auth/login' },
    ],
  },
];

type DropdownId = 'explore' | 'services' | null;

export function SiteHeader({
  brand,
  dataSource,
  isAuthenticated = false,
  notifications = [],
  unreadNotificationCount = 0,
}: SiteHeaderProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [openMenu, setOpenMenu] = useState<DropdownId>(null);
  const [scrolled, setScrolled] = useState(false);
  const pathname = usePathname();
  const navRef = useRef<HTMLElement>(null);
  const { totalCount, openDrawer } = useCart();
  const { count: wishlistCount, openDrawer: openWishlist } = useWishlist();
  const { theme, toggleTheme } = useConceptTheme();

  const isHome = pathname === '/';
  const isDarkChrome = theme === 'dark';

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 14);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMobileOpen(false);
        setOpenMenu(null);
      }
    };
    const onClickOutside = (e: MouseEvent) => {
      if (navRef.current && !navRef.current.contains(e.target as Node)) {
        setOpenMenu(null);
      }
    };
    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('mousedown', onClickOutside);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('mousedown', onClickOutside);
    };
  }, []);

  const activeGroups =
    openMenu === 'explore'
      ? EXPLORE_GROUPS
      : openMenu === 'services'
        ? isAuthenticated
          ? SERVICES_GROUPS.filter((group) => group.eyebrow !== 'Account Access')
          : SERVICES_GROUPS
        : null;

  const headerBg = isDarkChrome
    ? scrolled
      ? 'bg-[#141413]/94 border-white/[0.1] text-[#F6F4EF] shadow-[0_2px_18px_rgba(0,0,0,0.38)]'
      : 'bg-[#141413] border-white/[0.08] text-[#F6F4EF]'
    : scrolled
      ? 'bg-[#FFFFFF]/96 border-[#E5E1D8] text-[#20211F] shadow-[0_2px_16px_rgba(32,33,31,0.05)]'
      : isHome
        ? 'bg-[#F6F4EF] border-[#E5E1D8] text-[#20211F]'
        : 'bg-[#FFFFFF] border-[#E5E1D8] text-[#20211F]';

  const pillTrack = isDarkChrome
    ? 'border-white/[0.12] bg-white/[0.04]'
    : 'border-[#E5E1D8] bg-white/85';

  const linkIdle = isDarkChrome
    ? 'text-[#F6F4EF]/72 hover:text-[#F6F4EF]'
    : 'text-[#64635E] hover:text-[#20211F]';

  const activePill = isDarkChrome
    ? 'bg-[#F6F4EF] text-[#171717]'
    : 'bg-[#20211F] text-[#F6F4EF]';

  const iconBtn = isDarkChrome
    ? 'border-white/[0.12] bg-white/[0.04] text-[#F6F4EF] hover:border-white/30'
    : 'border-[#E5E1D8] bg-white text-[#20211F] hover:border-[#A83D42]/45 hover:text-[#A83D42]';

  return (
    <>
    <header ref={navRef} className={`sticky top-0 z-40 w-full border-b backdrop-blur-md transition-colors duration-250 ${headerBg}`}>
      {/* Slim optional hub bar on subpages or sample preview */}
      {dataSource === 'development_seed' && (
        <div className="border-b border-[#E8E3DC]/30 bg-[#171717] text-[#F8F6F2]">
          <div className="concept-shell flex items-center justify-between gap-3 px-4 py-1 font-mono text-[10px] sm:px-7 lg:px-10">
            <span className="truncate">Sample preview inventory · {brand.hubAddress}</span>
            <span className="hidden shrink-0 text-[#F8F6F2]/70 md:inline">{brand.operatingHours}</span>
          </div>
        </div>
      )}

      <div className="concept-shell flex h-[66px] items-center justify-between gap-4 px-4 sm:px-7 lg:px-10">
        {/* Left: Brand + Pill Navigation shifted cleanly next to logo */}
        <div className="flex min-w-0 items-center gap-5 xl:gap-6">
          <Link
            href="/"
            onClick={() => setOpenMenu(null)}
            className="inline-flex shrink-0 items-center gap-2.5 whitespace-nowrap"
          >
            <ConceptLogoMark className="h-6 w-6" inverted={isDarkChrome} />
            <span className="text-[15px] font-semibold tracking-[-0.02em]">RePart BD</span>
          </Link>

          <nav
            aria-label="Main navigation"
            className={`hidden items-center gap-0.5 rounded-full border p-1 lg:flex ${pillTrack}`}
          >
            <button
              type="button"
              aria-expanded={openMenu === 'explore'}
              onClick={() => setOpenMenu((m) => (m === 'explore' ? null : 'explore'))}
              className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-3 py-1.5 text-[12.5px] font-medium transition-colors duration-150 ${
                openMenu === 'explore' ? activePill : linkIdle
              }`}
            >
              <span>Explore</span>
              <ChevronDown
                className={`h-3.5 w-3.5 transition-transform duration-200 ${
                  openMenu === 'explore' ? 'rotate-180' : ''
                }`}
                aria-hidden="true"
              />
            </button>

            <Link
              href="/parts"
              onClick={() => setOpenMenu(null)}
              className={`shrink-0 whitespace-nowrap rounded-full px-3 py-1.5 text-[12.5px] font-medium transition-colors duration-150 ${
                pathname === '/parts' || pathname.startsWith('/parts/') ? activePill : linkIdle
              }`}
            >
              Spare Parts
            </Link>

            <Link
              href="/categories"
              onClick={() => setOpenMenu(null)}
              className={`shrink-0 whitespace-nowrap rounded-full px-3 py-1.5 text-[12.5px] font-medium transition-colors duration-150 ${
                pathname === '/categories' || pathname.startsWith('/categories/') ? activePill : linkIdle
              }`}
            >
              Categories
            </Link>

            <button
              type="button"
              aria-expanded={openMenu === 'services'}
              onClick={() => setOpenMenu((m) => (m === 'services' ? null : 'services'))}
              className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-3 py-1.5 text-[12.5px] font-medium transition-colors duration-150 ${
                openMenu === 'services' ? activePill : linkIdle
              }`}
            >
              <span>Services</span>
              <ChevronDown
                className={`h-3.5 w-3.5 transition-transform duration-200 ${
                  openMenu === 'services' ? 'rotate-180' : ''
                }`}
                aria-hidden="true"
              />
            </button>

            <Link
              href="/track-request"
              onClick={() => setOpenMenu(null)}
              className={`shrink-0 whitespace-nowrap rounded-full px-3 py-1.5 text-[12.5px] font-medium transition-colors duration-150 ${
                pathname === '/track-request' || pathname.startsWith('/track-request/')
                  ? activePill
                  : linkIdle
              }`}
            >
              Track
            </Link>
          </nav>
        </div>

        {/* Right: Utilities — Bell (signed-in), Wishlist, Theme, Cart, 3-Bar Menu */}
        <div className="hidden shrink-0 items-center gap-1.5 xl:gap-2 lg:flex">
          {isAuthenticated && (
            <HeaderNotificationBell
              initialItems={notifications}
              initialUnreadCount={unreadNotificationCount}
              iconBtnClassName={iconBtn}
              isDarkChrome={isDarkChrome}
            />
          )}

          <button
            type="button"
            onClick={openWishlist}
            className={`relative inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 text-[12.5px] font-medium transition-colors duration-150 ${iconBtn}`}
            aria-label={`Open wishlist (${wishlistCount} saved items)`}
            title="Saved Wishlist"
          >
            <Heart className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span className="sr-only">Saved</span>
            {wishlistCount > 0 && (
              <span className="inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#A5B49D] px-1 font-mono text-[10px] font-semibold text-[#171717]">
                {wishlistCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={toggleTheme}
            aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
            title={`Switch to ${theme === 'dark' ? 'Light' : 'Dark'} mode`}
            className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border transition-colors duration-150 ${iconBtn}`}
          >
            <AnimatePresence mode="wait" initial={false}>
              {theme === 'dark' ? (
                <motion.span
                  key="sun"
                  initial={{ rotate: -35, opacity: 0, scale: 0.7 }}
                  animate={{ rotate: 0, opacity: 1, scale: 1 }}
                  exit={{ rotate: 35, opacity: 0, scale: 0.7 }}
                  transition={{ duration: 0.16, ease: ATTIO_SETTLE_EASE }}
                >
                  <Sun className="h-4 w-4" aria-hidden="true" />
                </motion.span>
              ) : (
                <motion.span
                  key="moon"
                  initial={{ rotate: 35, opacity: 0, scale: 0.7 }}
                  animate={{ rotate: 0, opacity: 1, scale: 1 }}
                  exit={{ rotate: -35, opacity: 0, scale: 0.7 }}
                  transition={{ duration: 0.16, ease: ATTIO_SETTLE_EASE }}
                >
                  <Moon className="h-4 w-4" aria-hidden="true" />
                </motion.span>
              )}
            </AnimatePresence>
          </button>

          <button
            type="button"
            onClick={openDrawer}
            className={`relative inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 text-[12.5px] font-medium transition-colors duration-150 xl:px-3 ${iconBtn}`}
            aria-label={`Open cart (${totalCount} items)`}
            title="Shopping Cart"
          >
            <ShoppingBag className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span className="sr-only xl:not-sr-only">Cart</span>
            {totalCount > 0 && (
              <span className="inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#A83D42] px-1 font-mono text-[10px] font-semibold text-white">
                {totalCount}
              </span>
            )}
          </button>

          <AnimatedMenuToggle
            open={mobileOpen}
            onClick={() => {
              setOpenMenu(null);
              setMobileOpen((prev) => !prev);
            }}
            isDarkChrome={isDarkChrome}
          />
        </div>

        {/* Mobile actions */}
        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2 lg:hidden">
          {isAuthenticated && (
            <HeaderNotificationBell
              initialItems={notifications}
              initialUnreadCount={unreadNotificationCount}
              iconBtnClassName={iconBtn}
              isDarkChrome={isDarkChrome}
            />
          )}

          <button
            type="button"
            onClick={openWishlist}
            aria-label={`Open wishlist (${wishlistCount} saved items)`}
            className={`relative inline-flex h-9 w-9 items-center justify-center rounded-full border ${iconBtn}`}
          >
            <Heart className="h-4 w-4" />
            {wishlistCount > 0 && (
              <span className="absolute -top-0.5 -right-0.5 inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#A5B49D] px-1 font-mono text-[9.5px] font-semibold text-[#171717]">
                {wishlistCount}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
            className={`inline-flex h-9 w-9 items-center justify-center rounded-full border ${iconBtn}`}
          >
            {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
          <button
            type="button"
            onClick={openDrawer}
            aria-label={`Open cart (${totalCount} items)`}
            className={`relative inline-flex h-9 w-9 items-center justify-center rounded-full border ${iconBtn}`}
          >
            <ShoppingBag className="h-4 w-4" />
            {totalCount > 0 && (
              <span className="absolute -top-0.5 -right-0.5 inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#A83D42] px-1 font-mono text-[9.5px] font-semibold text-white">
                {totalCount}
              </span>
            )}
          </button>
          <AnimatedMenuToggle
            open={mobileOpen}
            onClick={() => {
              setOpenMenu(null);
              setMobileOpen((prev) => !prev);
            }}
            isDarkChrome={isDarkChrome}
          />
        </div>
      </div>

      {/* Scroll-linked reading hairline on homepage */}
      {isHome && <ConceptScrollProgress />}

      {/* Solid opaque dark precision mega-dropdown (clip-path curtain drop, zero layout shift) */}
      <AnimatePresence mode="wait">
        {openMenu && activeGroups && (
          <motion.div
            key={openMenu}
            initial={{ opacity: 0, y: -12, clipPath: 'inset(0% 0% 100% 0%)' }}
            animate={{ opacity: 1, y: 0, clipPath: 'inset(0% 0% 0% 0%)' }}
            exit={{ opacity: 0, y: -8, clipPath: 'inset(0% 0% 100% 0%)' }}
            transition={{ duration: 0.28, ease: CONCEPT_EASE }}
            className="absolute inset-x-0 top-full z-50 hidden border-b border-white/[0.1] bg-[#111210] text-[#F6F4EF] shadow-[0_24px_56px_-14px_rgba(0,0,0,0.55)] lg:block"
          >
            <div className="concept-shell px-10 py-8">
              <div
                className={`grid gap-8 ${activeGroups.length === 2 ? 'grid-cols-2' : 'grid-cols-3'}`}
              >
                {activeGroups.map((group, idx) => (
                  <motion.div
                    key={group.eyebrow}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.22, delay: 0.04 + idx * 0.04, ease: CONCEPT_EASE }}
                    className={idx > 0 ? 'border-l border-white/10 pl-8' : ''}
                  >
                    <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#A5B49D]">
                      {group.eyebrow}
                    </p>
                    <ul className="mt-4 space-y-2.5">
                      {group.items.map((item) => (
                        <li key={item.href}>
                          <Link
                            href={item.href}
                            prefetch={item.prefetch}
                            onClick={() => setOpenMenu(null)}
                            className="group -mx-2 block rounded-xl p-2 transition-colors duration-100 hover:bg-white/[0.05]"
                          >
                            <span className="block text-[13.5px] font-medium text-[#F6F4EF]">
                              {item.title}
                            </span>
                            <span className="mt-0.5 block text-[12px] leading-snug text-[#F6F4EF]/58">
                              {item.description}
                            </span>
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </motion.div>
                ))}
              </div>

              {!isAuthenticated && (
                <div className="mt-7 flex items-center justify-between border-t border-white/10 pt-4 text-[12px]">
                  <span className="text-[#F6F4EF]/62">
                    Explore everything publicly — sign in or create an account when placing orders or tracking private quotes.
                  </span>
                  <Link
                    href="/auth/signup"
                    onClick={() => setOpenMenu(null)}
                    className="inline-flex items-center gap-1.5 font-medium text-[#A5B49D] hover:text-[#F6F4EF]"
                  >
                    <span>Create Free Account</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

    </header>

    {/* Render outside <header> so backdrop-blur never traps fixed inset-0 height */}
    <EditorialMenuDrawer
      open={mobileOpen}
      onClose={() => setMobileOpen(false)}
      isAuthenticated={isAuthenticated}
      onOpenWishlist={openWishlist}
      wishlistCount={wishlistCount}
    />
    </>
  );
}
