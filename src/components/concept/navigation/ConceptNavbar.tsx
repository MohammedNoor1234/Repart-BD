'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, ChevronDown, Menu, Moon, Sun, X } from 'lucide-react';
import { useConceptTheme } from '@/components/concept/ConceptThemeProvider';
import {
  ATTIO_SETTLE_EASE,
  CONCEPT_EASE,
  ConceptScrollProgress,
} from '@/components/concept/motion/ConceptMotion';
import { ConceptLogoMark } from '@/components/concept/ui/ConceptLogo';

interface MenuGroup {
  eyebrow: string;
  items: { title: string; description: string; href: string }[];
}

const EXPLORE_GROUPS: MenuGroup[] = [
  {
    eyebrow: 'Devices',
    items: [
      { title: 'Smartphones', description: 'Inspected flagship & daily phones', href: '#marketplace' },
      { title: 'Laptops', description: 'Refurbished business & studio builds', href: '#marketplace' },
      { title: 'Tablets', description: 'Clean glass, calibrated batteries', href: '#marketplace' },
    ],
  },
  {
    eyebrow: 'Components',
    items: [
      { title: 'Spare Parts', description: 'Displays, RAM, SSDs & logic boards', href: '#marketplace' },
      { title: 'Accessories', description: 'Chargers, braided cables & kits', href: '#marketplace' },
    ],
  },
  {
    eyebrow: 'Services',
    items: [
      { title: 'Buyback Intake', description: 'Turn retired hardware into fair value', href: '#process' },
      { title: 'Bench Inspection', description: 'Transparent multi-point diagnostics', href: '#inspection' },
    ],
  },
  {
    eyebrow: 'Standards',
    items: [
      { title: 'Condition Grading', description: 'Grades A through E disclosed clearly', href: '#inspection' },
      { title: 'Circular Reuse', description: 'Reuse first, recycle responsibly last', href: '#sustainability' },
      { title: 'Concept Note', description: 'Isolated redesign preview (no live DB)', href: '#final-cta' },
    ],
  },
];

const PROCESS_GROUPS: MenuGroup[] = [
  {
    eyebrow: 'For Buyers',
    items: [
      { title: 'Discover & Compare', description: 'Real specs and disclosed faults', href: '#process' },
      { title: 'Verified Dispatch', description: 'Carefully packed hardware delivery', href: '#process' },
    ],
  },
  {
    eyebrow: 'For Sellers',
    items: [
      { title: 'Submit Device', description: 'Share faults and optional photos', href: '#process' },
      { title: 'Explicit Final Offer', description: 'Approve before any recovery occurs', href: '#process' },
    ],
  },
  {
    eyebrow: 'Transparency',
    items: [
      { title: 'Diagnostic Report', description: 'Battery, display & board checks', href: '#inspection' },
      { title: 'Sustainability', description: 'Extending useful hardware lifespan', href: '#sustainability' },
    ],
  },
];

type DropdownId = 'explore' | 'process' | null;

export function ConceptNavbar() {
  const { theme, toggleTheme } = useConceptTheme();
  const [scrolled, setScrolled] = useState(false);
  const [openMenu, setOpenMenu] = useState<DropdownId>(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const navRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 18);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpenMenu(null);
        setMobileOpen(false);
      }
    };
    const onClickOutside = (e: MouseEvent) => {
      if (navRef.current && !navRef.current.contains(e.target as Node)) {
        setOpenMenu(null);
      }
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('mousedown', onClickOutside);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('mousedown', onClickOutside);
    };
  }, []);

  const activeGroups =
    openMenu === 'explore' ? EXPLORE_GROUPS : openMenu === 'process' ? PROCESS_GROUPS : null;

  return (
    <header
      ref={navRef}
      className={`sticky top-0 z-50 w-full border-b transition-colors duration-250 ${
        scrolled
          ? 'border-[var(--c-border)] bg-[var(--c-nav-bg)] backdrop-blur-md'
          : 'border-[var(--c-border)] bg-[var(--c-bg)]/95 backdrop-blur-xs'
      }`}
    >
      <div className="concept-shell flex h-[66px] items-center justify-between gap-4 px-5 sm:px-7 lg:px-10">
        {/* Brand */}
        <Link
          href="/platform"
          onClick={() => setOpenMenu(null)}
          className="inline-flex shrink-0 items-center gap-2.5 whitespace-nowrap text-[var(--c-ink)]"
        >
          <ConceptLogoMark className="h-6 w-6" />
          <span className="text-[15px] font-semibold tracking-[-0.02em]">RePart BD</span>
          <span className="hidden rounded-full border border-[var(--c-border)] bg-[var(--c-pill-bg)] px-2 py-0.5 font-c-mono text-[9.5px] uppercase tracking-[0.08em] text-[var(--c-muted)] sm:inline-flex">
            Platform
          </span>
        </Link>

        {/* Center pill navigation */}
        <nav
          aria-label="Concept navigation"
          className="hidden items-center gap-0.5 rounded-full border border-[var(--c-border)] bg-[var(--c-pill-bg)] p-1 lg:flex"
        >
          <button
            type="button"
            aria-expanded={openMenu === 'explore'}
            onClick={() => setOpenMenu((m) => (m === 'explore' ? null : 'explore'))}
            className={`relative inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-3.5 py-1.5 text-[13px] font-medium transition-colors duration-150 ${
              openMenu === 'explore'
                ? 'bg-[var(--c-cta-bg)] text-[var(--c-cta-ink)]'
                : 'text-[var(--c-ink-secondary)] hover:text-[var(--c-ink)]'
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

          <a
            href="#marketplace"
            onClick={() => setOpenMenu(null)}
            className="shrink-0 whitespace-nowrap rounded-full px-3.5 py-1.5 text-[13px] font-medium text-[var(--c-ink-secondary)] transition-colors duration-150 hover:text-[var(--c-ink)]"
          >
            Buy Devices
          </a>

          <a
            href="#process"
            onClick={() => setOpenMenu(null)}
            className="shrink-0 whitespace-nowrap rounded-full px-3.5 py-1.5 text-[13px] font-medium text-[var(--c-ink-secondary)] transition-colors duration-150 hover:text-[var(--c-ink)]"
          >
            Sell Your Device
          </a>

          <button
            type="button"
            aria-expanded={openMenu === 'process'}
            onClick={() => setOpenMenu((m) => (m === 'process' ? null : 'process'))}
            className={`relative inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-3.5 py-1.5 text-[13px] font-medium transition-colors duration-150 ${
              openMenu === 'process'
                ? 'bg-[var(--c-cta-bg)] text-[var(--c-cta-ink)]'
                : 'text-[var(--c-ink-secondary)] hover:text-[var(--c-ink)]'
            }`}
          >
            <span>Our Process</span>
            <ChevronDown
              className={`h-3.5 w-3.5 transition-transform duration-200 ${
                openMenu === 'process' ? 'rotate-180' : ''
              }`}
              aria-hidden="true"
            />
          </button>

          <a
            href="#sustainability"
            onClick={() => setOpenMenu(null)}
            className="shrink-0 whitespace-nowrap rounded-full px-3.5 py-1.5 text-[13px] font-medium text-[var(--c-ink-secondary)] transition-colors duration-150 hover:text-[var(--c-ink)]"
          >
            About
          </a>
        </nav>

        {/* Right actions + Theme toggle */}
        <div className="hidden shrink-0 items-center gap-2.5 lg:flex">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
            title={`Switch to ${theme === 'dark' ? 'Light' : 'Dark'} mode`}
            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[var(--c-border)] bg-[var(--c-pill-bg)] text-[var(--c-ink)] transition-colors duration-150 hover:border-[var(--c-border-strong)]"
          >
            <AnimatePresence mode="wait" initial={false}>
              {theme === 'dark' ? (
                <motion.span
                  key="sun"
                  initial={{ rotate: -35, opacity: 0, scale: 0.7 }}
                  animate={{ rotate: 0, opacity: 1, scale: 1 }}
                  exit={{ rotate: 35, opacity: 0, scale: 0.7 }}
                  transition={{ duration: 0.18, ease: ATTIO_SETTLE_EASE }}
                >
                  <Sun className="h-4 w-4" aria-hidden="true" />
                </motion.span>
              ) : (
                <motion.span
                  key="moon"
                  initial={{ rotate: 35, opacity: 0, scale: 0.7 }}
                  animate={{ rotate: 0, opacity: 1, scale: 1 }}
                  exit={{ rotate: -35, opacity: 0, scale: 0.7 }}
                  transition={{ duration: 0.18, ease: ATTIO_SETTLE_EASE }}
                >
                  <Moon className="h-4 w-4" aria-hidden="true" />
                </motion.span>
              )}
            </AnimatePresence>
          </button>

          <Link
            href="/"
            className="whitespace-nowrap text-[12.5px] font-medium text-[var(--c-muted)] transition-colors hover:text-[var(--c-ink)]"
          >
            Live Site
          </Link>
          <span className="h-4 w-px bg-[var(--c-border)]" aria-hidden="true" />
          <a
            href="#marketplace"
            className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-[var(--c-cta-bg)] px-4 py-2 text-[13px] font-medium text-[var(--c-cta-ink)] transition-colors duration-150 hover:bg-[#A83D42] hover:text-white"
          >
            <span>Explore Marketplace</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </a>
        </div>

        {/* Mobile controls */}
        <div className="flex items-center gap-2 lg:hidden">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
            className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[var(--c-border)] bg-[var(--c-pill-bg)] text-[var(--c-ink)]"
          >
            {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
          <button
            type="button"
            aria-expanded={mobileOpen}
            aria-label="Toggle concept navigation menu"
            onClick={() => setMobileOpen((v) => !v)}
            className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[var(--c-border)] bg-[var(--c-pill-bg)] text-[var(--c-ink)]"
          >
            {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Scroll-linked progress hairline */}
      <ConceptScrollProgress />

      {/* Smooth Dropping Dark Precision Mega-Dropdown (clip-path curtain + staggered groups) */}
      <AnimatePresence mode="wait">
        {openMenu && activeGroups && (
          <motion.div
            key={openMenu}
            initial={{ opacity: 0, y: -12, clipPath: 'inset(0% 0% 100% 0%)' }}
            animate={{ opacity: 1, y: 0, clipPath: 'inset(0% 0% 0% 0%)' }}
            exit={{ opacity: 0, y: -10, clipPath: 'inset(0% 0% 100% 0%)' }}
            transition={{ duration: 0.3, ease: CONCEPT_EASE }}
            style={{ boxShadow: 'var(--c-shadow-float)' }}
            className="absolute inset-x-0 top-full z-50 hidden border-b border-[var(--c-dropdown-border)] bg-[var(--c-dropdown-bg)] text-[var(--c-dropdown-ink)] lg:block"
          >
            <div className="concept-shell px-10 py-8">
              <div
                className={`grid gap-8 ${
                  activeGroups.length === 4 ? 'grid-cols-4' : 'grid-cols-3'
                }`}
              >
                {activeGroups.map((group, idx) => (
                  <motion.div
                    key={group.eyebrow}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.24, delay: 0.05 + idx * 0.04, ease: CONCEPT_EASE }}
                    className={idx > 0 ? 'border-l border-white/10 pl-8' : ''}
                  >
                    <p className="font-c-mono text-[10.5px] uppercase tracking-[0.12em] text-[#A5B49D]">
                      {group.eyebrow}
                    </p>
                    <ul className="mt-4 space-y-3">
                      {group.items.map((item) => (
                        <li key={item.title}>
                          <a
                            href={item.href}
                            onClick={() => setOpenMenu(null)}
                            className="group -mx-2 block rounded-xl p-2 transition-colors duration-100 hover:bg-white/[0.05]"
                          >
                            <span className="block text-[14px] font-medium text-[#F6F4EF]">
                              {item.title}
                            </span>
                            <span className="mt-0.5 block text-[12.5px] leading-snug text-[#F6F4EF]/58">
                              {item.description}
                            </span>
                          </a>
                        </li>
                      ))}
                    </ul>
                  </motion.div>
                ))}
              </div>

              <div className="mt-7 flex items-center justify-between border-t border-white/10 pt-5 text-[12.5px]">
                <div className="flex items-center gap-2.5 text-[#F6F4EF]/65">
                  <span className="rounded-full border border-[#A5B49D]/35 bg-[#A5B49D]/12 px-2 py-0.5 font-c-mono text-[10px] uppercase text-[#A5B49D]">
                    Preview
                  </span>
                  <span>
                    Isolated /concept redesign prototype — live marketplace &amp; buyback remain at /.
                  </span>
                </div>
                <Link
                  href="/parts"
                  onClick={() => setOpenMenu(null)}
                  className="inline-flex items-center gap-1.5 font-medium text-[#F6F4EF] transition-colors hover:text-[#A5B49D]"
                >
                  <span>Open live catalog</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Mobile smooth-drop drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0, y: -10, clipPath: 'inset(0% 0% 100% 0%)' }}
            animate={{ opacity: 1, y: 0, clipPath: 'inset(0% 0% 0% 0%)' }}
            exit={{ opacity: 0, y: -8, clipPath: 'inset(0% 0% 100% 0%)' }}
            transition={{ duration: 0.26, ease: CONCEPT_EASE }}
            className="border-b border-[var(--c-border)] bg-[var(--c-bg)] px-5 pb-6 pt-3 shadow-xl lg:hidden"
          >
            <nav
              aria-label="Mobile concept navigation"
              className="flex flex-col divide-y divide-[var(--c-border)]"
            >
              {[
                { label: 'Explore', href: '#marketplace' },
                { label: 'Buy Devices', href: '#marketplace' },
                { label: 'Sell Your Device', href: '#process' },
                { label: 'Inspection & Trust', href: '#inspection' },
                { label: 'Sustainability', href: '#sustainability' },
              ].map((item) => (
                <a
                  key={item.label}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className="flex items-center justify-between py-3.5 text-[15px] font-medium text-[var(--c-ink)]"
                >
                  <span>{item.label}</span>
                  <ArrowRight className="h-4 w-4 text-[var(--c-muted)]" aria-hidden="true" />
                </a>
              ))}
            </nav>
            <div className="mt-5 flex flex-col gap-2.5">
              <a
                href="#marketplace"
                onClick={() => setMobileOpen(false)}
                className="flex items-center justify-center gap-2 rounded-full bg-[var(--c-cta-bg)] py-3 text-[14px] font-medium text-[var(--c-cta-ink)]"
              >
                <span>Explore Marketplace</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </a>
              <Link
                href="/"
                onClick={() => setMobileOpen(false)}
                className="flex items-center justify-center rounded-full border border-[var(--c-border)] bg-[var(--c-surface)] py-2.5 text-[13.5px] font-medium text-[var(--c-ink)]"
              >
                Return to Live Site
              </Link>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
