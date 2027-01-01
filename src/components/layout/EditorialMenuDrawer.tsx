'use client';

import { useEffect, useRef } from 'react';
import Link from 'next/link';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowRight,
  ArrowUpRight,
  Heart,
  LayoutDashboard,
  LogOut,
  Package,
  Smartphone,
  User,
} from 'lucide-react';
import { CONCEPT_EASE } from '@/components/concept/motion/ConceptMotion';
import { ConceptLogoMark } from '@/components/concept/ui/ConceptLogo';
import { useConceptTheme } from '@/components/concept/ConceptThemeProvider';
import { signOutAction } from '@/lib/auth/actions';

interface EditorialMenuDrawerProps {
  open: boolean;
  onClose: () => void;
  isAuthenticated: boolean;
  onOpenWishlist: () => void;
  wishlistCount: number;
}

const DISCOVER_LINKS = [
  { label: 'Explore Devices', href: '/parts', desc: 'Tested spare parts & pulled modules' },
  { label: 'Components & Parts', href: '/categories', desc: 'Phones, laptops, TV panels & more' },
  { label: 'Sell Your Device', href: '/sell-electronics', desc: 'Submit faults for an honest quote' },
  { label: 'How It Works', href: '/how-it-works', desc: 'Six-step recovery & grading process' },
];

const STORY_LINKS = [
  { label: 'Our Story', href: '/about' },
  { label: 'Sustainability & Impact', href: '/platform' },
  { label: 'Journal & Insights', href: '/how-it-works' },
];

const HELP_LINKS = [
  { label: 'Help Centre', href: '/support' },
  { label: 'Contact Us', href: '/contact' },
  { label: 'FAQs', href: '/faq' },
  { label: 'Track Your Order', href: '/track-request' },
];

/**
 * Animated 3-bar hamburger that smoothly morphs into an X close icon.
 */
export function AnimatedMenuToggle({
  open,
  onClick,
  isDarkChrome,
  className = '',
}: {
  open: boolean;
  onClick: () => void;
  isDarkChrome: boolean;
  className?: string;
}) {
  const stroke = isDarkChrome ? '#F6F4EF' : '#20211F';

  return (
    <button
      type="button"
      onClick={onClick}
      aria-expanded={open}
      aria-controls="repart-editorial-menu"
      aria-label={open ? 'Close navigation menu' : 'Open navigation menu'}
      className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A83D42] ${
        isDarkChrome
          ? 'border-white/[0.14] bg-white/[0.04] hover:border-white/35'
          : 'border-[#E5E1D8] bg-white hover:border-[#A83D42]/45'
      } ${className}`}
    >
      <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
        <motion.line
          x1="2.25"
          x2="13.75"
          stroke={stroke}
          strokeWidth="1.5"
          strokeLinecap="round"
          initial={false}
          animate={open ? { y1: 8, y2: 8, rotate: 45 } : { y1: 4, y2: 4, rotate: 0 }}
          transition={{ duration: 0.2, ease: CONCEPT_EASE }}
          style={{ transformOrigin: '8px 8px' }}
        />
        <motion.line
          x1="2.25"
          x2="11.25"
          y1="8"
          y2="8"
          stroke={stroke}
          strokeWidth="1.5"
          strokeLinecap="round"
          initial={false}
          animate={open ? { opacity: 0, scaleX: 0.3 } : { opacity: 1, scaleX: 1 }}
          transition={{ duration: 0.14, ease: CONCEPT_EASE }}
          style={{ transformOrigin: '8px 8px' }}
        />
        <motion.line
          x1="2.25"
          x2="13.75"
          stroke={stroke}
          strokeWidth="1.5"
          strokeLinecap="round"
          initial={false}
          animate={open ? { y1: 8, y2: 8, rotate: -45 } : { y1: 12, y2: 12, rotate: 0 }}
          transition={{ duration: 0.2, ease: CONCEPT_EASE }}
          style={{ transformOrigin: '8px 8px' }}
        />
      </svg>
    </button>
  );
}

/**
 * Editorial full-height slide-over menu inspired by Apple, Linear & Framework restraint:
 * - Warm ivory surface, charcoal serif primary links, muted sage eyebrows, restrained RePart red.
 * - Full-screen touch layout on mobile; spacious 500px side panel over frosted curtain on desktop.
 * - Strictly zero admin links exposed to ordinary visitors/customers.
 */
export function EditorialMenuDrawer({
  open,
  onClose,
  isAuthenticated,
  onOpenWishlist,
  wishlistCount,
}: EditorialMenuDrawerProps) {
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const { theme } = useConceptTheme();
  const dark = theme === 'dark';

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const focusTimer = window.setTimeout(() => closeBtnRef.current?.focus(), 60);

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.clearTimeout(focusTimer);
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [open, onClose]);

  const latestUpdatesHref = isAuthenticated ? '/' : '/platform';

  return (
    <AnimatePresence>
      {open && (
        <div
          id="repart-editorial-menu"
          role="dialog"
          aria-modal="true"
          aria-label="Site navigation menu"
          className="fixed inset-0 z-[60] flex justify-end"
        >
          {/* Apple-inspired frosted curtain */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.24, ease: CONCEPT_EASE }}
            onClick={onClose}
            aria-hidden="true"
            className="fixed inset-0 bg-[#141413]/42 backdrop-blur-[10px]"
          />

          {/* Slide-over editorial panel */}
          <motion.div
            initial={{ x: '100%', opacity: 0.9 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: '100%', opacity: 0.9 }}
            transition={{ duration: 0.28, ease: CONCEPT_EASE }}
            className={`relative z-10 flex h-full w-full flex-col overflow-y-auto shadow-[-24px_0_64px_-20px_rgba(20,20,19,0.28)] sm:max-w-[500px] sm:border-l ${
              dark
                ? 'bg-[#141413] text-[#F6F4EF] sm:border-white/[0.1]'
                : 'bg-[#FAF8F5] text-[#171717] sm:border-[#E5E1D8]'
            }`}
          >
            {/* Panel header */}
            <div
              className={`flex h-[66px] shrink-0 items-center justify-between border-b px-6 sm:px-8 ${
                dark ? 'border-white/[0.1]' : 'border-[#E5E1D8]'
              }`}
            >
              <Link
                href="/"
                onClick={onClose}
                className={`inline-flex items-center gap-2.5 ${dark ? 'text-[#F6F4EF]' : 'text-[#171717]'}`}
              >
                <ConceptLogoMark className="h-5 w-5" inverted={dark} />
                <span className="text-[14.5px] font-semibold tracking-[-0.02em]">RePart BD</span>
              </Link>

              <button
                ref={closeBtnRef}
                type="button"
                onClick={onClose}
                aria-label="Close navigation menu"
                className={`inline-flex h-9 w-9 items-center justify-center rounded-full border transition-colors hover:border-[#A83D42] hover:text-[#A83D42] ${
                  dark
                    ? 'border-white/[0.14] bg-white/[0.04] text-[#F6F4EF]'
                    : 'border-[#E5E1D8] bg-white text-[#171717]'
                }`}
              >
                <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden="true">
                  <path
                    d="M2.5 2.5L11.5 11.5M11.5 2.5L2.5 11.5"
                    stroke="currentColor"
                    strokeWidth="1.6"
                    strokeLinecap="round"
                  />
                </svg>
              </button>
            </div>

            {/* Body */}
            <div className="flex-1 space-y-9 px-6 py-8 sm:px-9 sm:py-10">
              {/* 1. DISCOVER — Primary large editorial typographic jump (Apple-inspired) */}
              <motion.section
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.24, delay: 0.04, ease: CONCEPT_EASE }}
                aria-label="Discover"
              >
                <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#5C725B]">
                  Discover
                </p>
                <ul className="mt-4 space-y-1">
                  {DISCOVER_LINKS.map((item, idx) => (
                    <motion.li
                      key={item.href}
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.2, delay: 0.06 + idx * 0.025, ease: CONCEPT_EASE }}
                    >
                      <Link
                        href={item.href}
                        onClick={onClose}
                        className="group -mx-3 flex items-center justify-between gap-3 rounded-2xl px-3 py-2.5 transition-colors hover:bg-[#EFECE6]"
                      >
                        <div>
                          <span className="block font-serif text-[26px] leading-[1.12] tracking-[-0.02em] text-[#171717] transition-colors group-hover:text-[#A83D42]">
                            {item.label}
                          </span>
                          <span className="mt-0.5 block text-[12px] text-[#77736F]">
                            {item.desc}
                          </span>
                        </div>
                        <ArrowUpRight
                          className="h-4 w-4 shrink-0 text-[#77736F] transition-all duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#A83D42]"
                          aria-hidden="true"
                        />
                      </Link>
                    </motion.li>
                  ))}
                </ul>
              </motion.section>

              <div className="h-px w-full bg-[#E5E1D8]" aria-hidden="true" />

              {/* 2 & 3. Two-column restrained secondary sections */}
              <div className="grid grid-cols-1 gap-8 sm:grid-cols-2">
                <motion.section
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.24, delay: 0.12, ease: CONCEPT_EASE }}
                  aria-label="The RePart Story"
                >
                  <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#77736F]">
                    The RePart Story
                  </p>
                  <ul className="mt-3.5 space-y-2.5">
                    {STORY_LINKS.slice(0, 2).map((item) => (
                      <li key={item.label}>
                        <Link
                          href={item.href}
                          onClick={onClose}
                          className="group inline-flex items-center gap-1.5 text-[13.5px] font-medium text-[#242323] transition-colors hover:text-[#A83D42]"
                        >
                          <span>{item.label}</span>
                          <ArrowRight
                            className="h-3.5 w-3.5 opacity-0 transition-all duration-150 group-hover:translate-x-0.5 group-hover:opacity-100"
                            aria-hidden="true"
                          />
                        </Link>
                      </li>
                    ))}
                    <li>
                      <Link
                        href={latestUpdatesHref}
                        onClick={onClose}
                        className="group inline-flex items-center gap-1.5 text-[13.5px] font-medium text-[#242323] transition-colors hover:text-[#A83D42]"
                      >
                        <span>Latest Updates</span>
                        <ArrowRight
                          className="h-3.5 w-3.5 opacity-0 transition-all duration-150 group-hover:translate-x-0.5 group-hover:opacity-100"
                          aria-hidden="true"
                        />
                      </Link>
                    </li>
                    <li>
                      <Link
                        href={STORY_LINKS[2].href}
                        onClick={onClose}
                        className="group inline-flex items-center gap-1.5 text-[13.5px] font-medium text-[#242323] transition-colors hover:text-[#A83D42]"
                      >
                        <span>{STORY_LINKS[2].label}</span>
                        <ArrowRight
                          className="h-3.5 w-3.5 opacity-0 transition-all duration-150 group-hover:translate-x-0.5 group-hover:opacity-100"
                          aria-hidden="true"
                        />
                      </Link>
                    </li>
                  </ul>
                </motion.section>

                <motion.section
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.24, delay: 0.16, ease: CONCEPT_EASE }}
                  aria-label="Need Help"
                >
                  <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#77736F]">
                    Need Help?
                  </p>
                  <ul className="mt-3.5 space-y-2.5">
                    {HELP_LINKS.map((item) => (
                      <li key={item.href}>
                        <Link
                          href={item.href}
                          onClick={onClose}
                          className="group inline-flex items-center gap-1.5 text-[13.5px] font-medium text-[#242323] transition-colors hover:text-[#A83D42]"
                        >
                          <span>{item.label}</span>
                          <ArrowRight
                            className="h-3.5 w-3.5 opacity-0 transition-all duration-150 group-hover:translate-x-0.5 group-hover:opacity-100"
                            aria-hidden="true"
                          />
                        </Link>
                      </li>
                    ))}
                  </ul>
                </motion.section>
              </div>

              <div className="h-px w-full bg-[#E5E1D8]" aria-hidden="true" />

              {/* 4. ACCOUNT — Strictly role-safe, zero admin exposure */}
              <motion.section
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.24, delay: 0.2, ease: CONCEPT_EASE }}
                aria-label="Account"
              >
                <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#77736F]">
                  Account
                </p>

                {isAuthenticated ? (
                  <div className="mt-4 space-y-4">
                    <Link
                      href="/dashboard"
                      onClick={onClose}
                      className={`flex items-center justify-between rounded-2xl px-4 py-3 text-[13.5px] font-semibold transition-colors ${
                        dark
                          ? 'bg-[#F6F4EF] text-[#141413] hover:bg-[#A83D42] hover:text-white'
                          : 'bg-[#171717] text-[#F8F6F2] hover:bg-[#A83D42]'
                      }`}
                    >
                      <span className="inline-flex items-center gap-2.5">
                        <LayoutDashboard className="h-4 w-4" aria-hidden="true" />
                        <span>Dashboard</span>
                      </span>
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </Link>

                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <Link
                        href="/profile"
                        onClick={onClose}
                        className="flex items-center gap-2.5 rounded-xl border border-[#E5E1D8] bg-white px-3.5 py-2.5 text-[13px] font-medium text-[#171717] transition-colors hover:border-[#A83D42] hover:text-[#A83D42]"
                      >
                        <User className="h-4 w-4 text-[#77736F]" aria-hidden="true" />
                        <span>My Profile</span>
                      </Link>
                      <Link
                        href="/dashboard?tab=orders"
                        onClick={onClose}
                        className="flex items-center gap-2.5 rounded-xl border border-[#E5E1D8] bg-white px-3.5 py-2.5 text-[13px] font-medium text-[#171717] transition-colors hover:border-[#A83D42] hover:text-[#A83D42]"
                      >
                        <Package className="h-4 w-4 text-[#77736F]" aria-hidden="true" />
                        <span>My Orders</span>
                      </Link>
                      <Link
                        href="/dashboard?tab=buybacks"
                        onClick={onClose}
                        className="flex items-center gap-2.5 rounded-xl border border-[#E5E1D8] bg-white px-3.5 py-2.5 text-[13px] font-medium text-[#171717] transition-colors hover:border-[#A83D42] hover:text-[#A83D42]"
                      >
                        <Smartphone className="h-4 w-4 text-[#77736F]" aria-hidden="true" />
                        <span>My Buyback Requests</span>
                      </Link>
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onOpenWishlist();
                        }}
                        className="flex items-center gap-2.5 rounded-xl border border-[#E5E1D8] bg-white px-3.5 py-2.5 text-left text-[13px] font-medium text-[#171717] transition-colors hover:border-[#A83D42] hover:text-[#A83D42]"
                      >
                        <Heart className="h-4 w-4 text-[#77736F]" aria-hidden="true" />
                        <span>Saved Items{wishlistCount > 0 ? ` (${wishlistCount})` : ''}</span>
                      </button>
                    </div>

                    <form action={signOutAction}>
                      <button
                        type="submit"
                        onClick={onClose}
                        className="inline-flex items-center gap-2 rounded-full border border-[#E5E1D8] bg-white px-4 py-2 text-xs font-medium text-[#242323] transition-colors hover:border-[#A83D42] hover:text-[#A83D42]"
                      >
                        <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Sign Out</span>
                      </button>
                    </form>
                  </div>
                ) : (
                  <div className="mt-4 flex flex-wrap gap-2.5">
                    <Link
                      href="/auth/login"
                      onClick={onClose}
                      className="press-feedback inline-flex items-center gap-1.5 rounded-full bg-[#171717] px-5 py-2.5 text-xs font-medium text-[#F8F6F2] transition-colors hover:bg-[#A83D42]"
                    >
                      <span>Sign In</span>
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                    <Link
                      href="/auth/signup"
                      onClick={onClose}
                      className="press-feedback inline-flex items-center gap-1.5 rounded-full border border-[#E5E1D8] bg-white px-5 py-2.5 text-xs font-medium text-[#171717] transition-colors hover:border-[#171717]"
                    >
                      <span>Create Account</span>
                    </Link>
                  </div>
                )}
              </motion.section>
            </div>

            {/* Subtle footer line inside menu */}
            <div className="shrink-0 border-t border-[#E5E1D8] px-6 py-4 font-mono text-[10px] uppercase tracking-[0.1em] text-[#77736F] sm:px-9">
              Dhaka · Honest Grading · Verified MFS/COD
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
