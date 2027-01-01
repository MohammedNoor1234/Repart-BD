'use client';

import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowRight,
  ArrowUpRight,
  Bell,
  Clock,
  Cpu,
  Megaphone,
  Package,
  PackageSearch,
  Search,
  Smartphone,
  Sparkles,
  Store,
  Wrench,
} from 'lucide-react';
import {
  ConceptThemeSurface,
  useConceptTheme,
} from '@/components/concept/ConceptThemeProvider';
import { CONCEPT_EASE, ConceptTextReveal } from '@/components/concept/motion/ConceptMotion';
import { CategoryExplorer } from '@/components/home/CategoryExplorer';
import { EcosystemLoop } from '@/components/home/EcosystemLoop';
import { ExplodedDeviceHero } from '@/components/home/ExplodedDeviceHero';
import { ProductCard } from '@/components/marketplace/ProductCard';
import { formatBdt } from '@/lib/domain/pricing';
import {
  isFreshArrival,
  type MemberFeedEntry,
  type MemberHomeData,
} from '@/lib/home/member-feed-helpers';
import type { ProductCategory, ProductSummary } from '@/types/domain';

type FeedTab = 'all' | 'news' | 'part' | 'activity';

const TABS: { key: FeedTab; label: string; icon: typeof Sparkles }[] = [
  { key: 'all', label: 'All Updates', icon: Sparkles },
  { key: 'news', label: 'News & Releases', icon: Megaphone },
  { key: 'part', label: 'Fresh Parts', icon: Package },
  { key: 'activity', label: 'My Activity', icon: Bell },
];

function badgeClass(tone: MemberFeedEntry['badgeTone']): string {
  switch (tone) {
    case 'sage':
      return 'border-[#A5B49D]/45 bg-[var(--c-accent-sage-soft)] text-[var(--c-accent-sage-ink)]';
    case 'red':
      return 'border-[#A83D42]/45 bg-[#A83D42]/14 text-[var(--c-accent-red)]';
    case 'amber':
      return 'border-amber-400/40 bg-amber-400/12 text-amber-500';
    default:
      return 'border-[var(--c-border)] bg-[var(--c-surface-soft)] text-[var(--c-muted)]';
  }
}

function formatShortDate(iso: string): string {
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return 'Recently';
  try {
    return new Intl.DateTimeFormat('en-BD', {
      month: 'short',
      day: 'numeric',
    }).format(new Date(ms));
  } catch {
    return 'Recently';
  }
}

interface MemberHomeHubProps {
  data: MemberHomeData;
  roles: string[];
  categories?: ProductCategory[];
  featuredProducts?: ProductSummary[];
  recentProducts?: ProductSummary[];
  source?: 'supabase' | 'development_seed';
}

/**
 * Signed-in Member Home — blends personalized greeting + interactive modular hardware
 * diagram, streamlined search & enlarged non-scrolling changelog filter tabs,
 * live Featured Spare Parts explorer, and the circular Ecosystem Loop.
 * Pulse KPI cards live strictly inside /dashboard and /admin.
 */
export function MemberHomeHub({
  data,
  roles,
  categories = [],
  featuredProducts = [],
  recentProducts = [],
  source = 'supabase',
}: MemberHomeHubProps) {
  const [activeTab, setActiveTab] = useState<FeedTab>('all');
  const searchRef = useRef<HTMLInputElement>(null);
  const { theme } = useConceptTheme();

  // Power-user "/" shortcut jumps straight into parts search
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const typing =
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.isContentEditable;
      if (e.key === '/' && !typing && !e.metaKey && !e.ctrlKey && !e.altKey) {
        e.preventDefault();
        searchRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const visibleFeed =
    activeTab === 'all' ? data.feed : data.feed.filter((item) => item.kind === activeTab);
  const dashboardHref = '/dashboard';
  const isSample = source === 'development_seed';
  const isDark = theme === 'dark';
  const explorerProducts =
    featuredProducts.length > 0
      ? [
          ...featuredProducts,
          ...recentProducts.filter((r) => !featuredProducts.some((f) => f.id === r.id)),
        ]
      : recentProducts;
  const explorerCategories = categories.length > 0 ? categories : data.categories;

  return (
    <ConceptThemeSurface>
      {/* 1. Split Greeting Hero + Restored Interactive Exploded Hardware Diagram */}
      <section className="concept-arch-grid border-b border-[var(--c-border)] bg-[var(--c-bg)]">
        <div className="concept-shell px-5 py-10 sm:px-7 sm:py-12 lg:px-10 lg:py-14">
          <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-8">
            {/* Left: Welcome back {Name} + Classic Intro + Browse Parts & Sell Parts only */}
            <div className="lg:col-span-6">
              <ConceptTextReveal immediate>
                <div className="flex flex-wrap items-center gap-2 font-c-mono text-[10.5px] uppercase tracking-[0.12em] text-[var(--c-muted)]">
                  <span>{data.dateLabel}</span>
                  <span>·</span>
                  {roles.map((role) => (
                    <span
                      key={role}
                      className="rounded-full border border-[var(--c-border)] bg-[var(--c-surface)] px-2.5 py-0.5 text-[9.5px] text-[var(--c-ink)]"
                    >
                      {role}
                    </span>
                  ))}
                </div>

                <h1 className="font-c-serif mt-4 text-[clamp(38px,5vw,64px)] font-normal leading-[1.03] tracking-[-0.03em] text-[var(--c-ink)]">
                  Welcome back,{' '}
                  <em className="italic text-[var(--c-accent-red)]">{data.firstName}</em>
                </h1>

                <p className="mt-5 max-w-lg text-[15px] leading-[1.68] text-[var(--c-muted)] sm:text-[16px]">
                  Give old electronics a second chance. Sell your unused or damaged devices and
                  discover reusable spare parts for repair, maintenance, and refurbishment.
                </p>

                <div className="mt-8 flex flex-wrap items-center gap-3">
                  <Link
                    href="/parts"
                    className="inline-flex items-center gap-2 rounded-full bg-[var(--c-cta-bg)] px-6 py-3 text-[13.5px] font-medium text-[var(--c-cta-ink)] transition-colors hover:bg-[#A83D42] hover:text-white"
                  >
                    <Package className="h-4 w-4" aria-hidden="true" />
                    <span>Browse Parts</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                  <Link
                    href="/sell-electronics"
                    className="inline-flex items-center gap-2 rounded-full border border-[var(--c-border-strong)] bg-[var(--c-surface)] px-6 py-3 text-[13.5px] font-medium text-[var(--c-ink)] transition-colors hover:border-[#A5B49D]"
                  >
                    <Smartphone className="h-4 w-4" aria-hidden="true" />
                    <span>Sell Parts</span>
                  </Link>
                </div>
              </ConceptTextReveal>
            </div>

            {/* Right: Restored Interactive Exploded Hardware Diagram (Dark/Light aware) */}
            <div className="lg:col-span-6">
              <ExplodedDeviceHero theme={theme} />
            </div>
          </div>
        </div>
      </section>

      {/* 2. Updates Toolbar (Compact Search + Enlarged Non-Scrolling Filter Tabs) & Live Feed */}
      <section className="border-b border-[var(--c-border)] bg-[var(--c-bg)]">
        <div className="concept-shell px-5 py-12 sm:px-7 sm:py-14 lg:px-10 lg:py-16">
          <div className="flex flex-col gap-5 border-b border-[var(--c-border)] pb-6 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <h2 className="text-[18px] font-semibold tracking-[-0.015em] text-[var(--c-ink)]">
                What’s New &amp; Recent Drops
              </h2>
              <p className="mt-1 text-[13px] text-[var(--c-muted)]">
                Latest platform updates, newly published inventory, and your account alerts.
              </p>
            </div>

            {/* Enlarged, wrap-safe filter tabs placed directly beside the compact search bar */}
            <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center lg:flex-nowrap">
              <form
                action="/parts"
                method="GET"
                role="search"
                className="flex w-full items-center gap-2 rounded-full border border-[var(--c-border)] bg-[var(--c-surface)] px-3.5 py-2 transition-colors focus-within:border-[var(--c-border-strong)] sm:w-[235px] lg:w-[240px]"
              >
                <Search className="h-3.5 w-3.5 shrink-0 text-[var(--c-muted)]" aria-hidden="true" />
                <input
                  ref={searchRef}
                  type="search"
                  name="q"
                  placeholder="Search parts or SKU..."
                  aria-label="Search spare parts"
                  className="min-w-0 flex-1 bg-transparent text-[12.5px] text-[var(--c-ink)] placeholder:text-[var(--c-muted)] focus:outline-none focus-visible:outline-none"
                />
                <kbd className="hidden rounded border border-[var(--c-border)] px-1.5 py-0.5 font-c-mono text-[9.5px] text-[var(--c-muted)] sm:inline-block">
                  /
                </kbd>
              </form>

              <div
                role="tablist"
                aria-label="Filter member feed"
                className="inline-flex flex-wrap items-center gap-1 rounded-2xl border border-[var(--c-border)] bg-[var(--c-surface)] p-1.5 sm:rounded-full"
              >
                {TABS.map((tab) => {
                  const active = activeTab === tab.key;
                  const Icon = tab.icon;
                  return (
                    <motion.button
                      key={tab.key}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      whileTap={{ scale: 0.96 }}
                      onClick={() => setActiveTab(tab.key)}
                      className={`relative inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 py-2 text-[12.5px] font-medium transition-colors duration-200 focus-visible:outline-none ${
                        active
                          ? 'text-[var(--c-cta-ink)]'
                          : 'text-[var(--c-muted)] hover:text-[var(--c-ink)]'
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="member-feed-tab-pill"
                          transition={{ type: 'spring', stiffness: 300, damping: 28, mass: 0.85 }}
                          className="absolute inset-0 rounded-full bg-[var(--c-cta-bg)]"
                        />
                      )}
                      <Icon className="relative z-10 h-3.5 w-3.5" aria-hidden="true" />
                      <span className="relative z-10">{tab.label}</span>
                    </motion.button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="mt-8 grid grid-cols-1 items-start gap-8 lg:grid-cols-12">
            {/* LEFT: Filterable Changelog & Fresh Drops */}
            <div className="min-h-[300px] lg:col-span-8">
              <AnimatePresence mode="wait">
                <motion.div
                  key={activeTab}
                  initial={{ opacity: 0, x: 14 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -10 }}
                  transition={{ duration: 0.22, ease: CONCEPT_EASE }}
                  className="space-y-3"
                >
                  {visibleFeed.length === 0 ? (
                    <div className="rounded-[14px] border border-[var(--c-border)] bg-[var(--c-surface)] p-10 text-center">
                      <p className="text-[14px] font-medium text-[var(--c-ink)]">
                        Nothing new in this tab yet
                      </p>
                      <p className="mt-1 text-[12.5px] text-[var(--c-muted)]">
                        When new announcements, fresh spare parts, or order alerts arrive, they
                        will appear right here automatically.
                      </p>
                      <Link
                        href="/parts"
                        className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-[var(--c-cta-bg)] px-4 py-2 text-[12px] font-medium text-[var(--c-cta-ink)]"
                      >
                        <span>Explore Catalog</span>
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </Link>
                    </div>
                  ) : (
                    visibleFeed.map((entry) => (
                      <Link
                        key={entry.id}
                        href={entry.href}
                        className="group flex items-start gap-4 rounded-[14px] border border-[var(--c-border)] bg-[var(--c-surface)] p-4 transition-colors duration-150 hover:border-[var(--c-border-strong)]"
                      >
                        {entry.part?.primaryImageUrl ? (
                          <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-xl border border-[var(--c-border)] bg-[var(--c-bg-alt)]">
                            <Image
                              src={entry.part.primaryImageUrl}
                              alt={entry.part.name}
                              fill
                              sizes="56px"
                              className="object-cover"
                            />
                          </div>
                        ) : (
                          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[var(--c-border)] bg-[var(--c-bg)] text-[var(--c-ink)]">
                            {entry.kind === 'news' ? (
                              <Megaphone className="h-4 w-4 text-[var(--c-accent-red)]" aria-hidden="true" />
                            ) : entry.kind === 'part' ? (
                              <Cpu className="h-4 w-4 text-[var(--c-accent-sage-ink)]" aria-hidden="true" />
                            ) : (
                              <Bell className="h-4 w-4 text-[var(--c-accent-sage-ink)]" aria-hidden="true" />
                            )}
                          </div>
                        )}

                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className={`inline-flex items-center rounded-full border px-2 py-0.5 font-c-mono text-[9.5px] font-medium uppercase tracking-[0.08em] ${badgeClass(
                                entry.badgeTone
                              )}`}
                            >
                              {entry.badge}
                            </span>
                            {entry.part && isFreshArrival(entry.part.createdAt) && (
                              <span className="rounded-full bg-[#A5B49D]/20 px-2 py-0.5 font-c-mono text-[9.5px] font-medium text-[var(--c-accent-sage-ink)]">
                                Just added
                              </span>
                            )}
                            {entry.part && entry.part.stockQty > 0 && entry.part.stockQty <= 3 && (
                              <span className="font-c-mono text-[10px] text-[var(--c-accent-red)]">
                                Only {entry.part.stockQty} left
                              </span>
                            )}
                            {entry.unread && (
                              <span
                                className="h-2 w-2 rounded-full bg-[#A5B49D]"
                                aria-label="Unread notification"
                              />
                            )}
                            <span className="ml-auto inline-flex items-center gap-1 font-c-mono text-[10px] text-[var(--c-muted)]">
                              <Clock className="h-3 w-3" aria-hidden="true" />
                              {formatShortDate(entry.timestamp)}
                            </span>
                          </div>

                          <h3 className="mt-1.5 truncate text-[14.5px] font-medium tracking-[-0.012em] text-[var(--c-ink)] group-hover:text-[var(--c-accent-red)]">
                            {entry.title}
                          </h3>
                          <p className="mt-0.5 line-clamp-2 text-[12.5px] leading-relaxed text-[var(--c-muted)]">
                            {entry.body}
                          </p>

                          <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                            <span className="font-c-mono text-[10.5px] text-[var(--c-muted)]">
                              {entry.meta}
                            </span>
                            {entry.part ? (
                              <span className="font-c-mono text-[13px] font-semibold text-[var(--c-ink)]">
                                {formatBdt(entry.part.priceBdt)}
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-[11.5px] font-medium text-[var(--c-ink)] group-hover:text-[var(--c-accent-red)]">
                                <span>Open</span>
                                <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
                              </span>
                            )}
                          </div>
                        </div>
                      </Link>
                    ))
                  )}
                </motion.div>
              </AnimatePresence>
            </div>

            {/* RIGHT RAIL: Continue Tracking + Quick Services + Policies */}
            <aside className="space-y-5 lg:col-span-4">
              <div className="rounded-[14px] border border-[var(--c-border)] bg-[var(--c-surface)] p-5">
                <div className="flex items-center justify-between">
                  <h3 className="text-[13.5px] font-semibold text-[var(--c-ink)]">
                    Continue Tracking
                  </h3>
                  <Link
                    href={dashboardHref}
                    className="font-c-mono text-[10px] text-[var(--c-muted)] hover:text-[var(--c-ink)]"
                  >
                    View all →
                  </Link>
                </div>
                {data.continueItems.length === 0 ? (
                  <p className="mt-3 text-[12.5px] leading-relaxed text-[var(--c-muted)]">
                    No active orders, buybacks, or repairs right now. Everything you start will stay
                    pinned here for quick tracking.
                  </p>
                ) : (
                  <div className="mt-3 divide-y divide-[var(--c-border)]">
                    {data.continueItems.map((item) => (
                      <Link
                        key={`${item.kind}-${item.refCode}`}
                        href={item.href}
                        className="group flex items-center justify-between gap-2 py-2.5 text-[12.5px]"
                      >
                        <div className="min-w-0">
                          <p className="truncate font-medium text-[var(--c-ink)] group-hover:text-[var(--c-accent-red)]">
                            {item.title}
                          </p>
                          <p className="font-c-mono text-[10px] uppercase text-[var(--c-muted)]">
                            {item.kind} · {item.status.replace(/_/g, ' ')}
                          </p>
                        </div>
                        <ArrowUpRight
                          className="h-3.5 w-3.5 shrink-0 text-[var(--c-muted)] group-hover:text-[var(--c-ink)]"
                          aria-hidden="true"
                        />
                      </Link>
                    ))}
                  </div>
                )}
              </div>

              <div className="rounded-[14px] border border-[var(--c-border)] bg-[var(--c-surface)] p-5">
                <h3 className="text-[13.5px] font-semibold text-[var(--c-ink)]">Quick Services</h3>
                <div className="mt-3 space-y-2">
                  {[
                    { href: '/repairs', label: 'Book a Hardware Repair', icon: Wrench },
                    { href: '/request-part', label: 'Request an Unavailable Part', icon: PackageSearch },
                    { href: '/seller/apply', label: 'Apply as Marketplace Seller', icon: Store },
                  ].map((action) => {
                    const Icon = action.icon;
                    return (
                      <Link
                        key={action.href}
                        href={action.href}
                        className="flex items-center justify-between gap-2 rounded-xl border border-[var(--c-border)] bg-[var(--c-bg)] px-3.5 py-2.5 text-[12.5px] font-medium text-[var(--c-ink)] transition-colors hover:border-[var(--c-border-strong)]"
                      >
                        <span className="inline-flex items-center gap-2">
                          <Icon className="h-3.5 w-3.5 text-[var(--c-accent-red)]" aria-hidden="true" />
                          <span>{action.label}</span>
                        </span>
                        <ArrowRight className="h-3.5 w-3.5 text-[var(--c-muted)]" aria-hidden="true" />
                      </Link>
                    );
                  })}
                </div>
              </div>

              {data.guides.length > 0 && (
                <div className="rounded-[14px] border border-[var(--c-border)] bg-[var(--c-surface)] p-5">
                  <h3 className="text-[13.5px] font-semibold text-[var(--c-ink)]">
                    Policies &amp; Guides
                  </h3>
                  <ul className="mt-3 space-y-2 text-[12.5px]">
                    {data.guides.map((g) => (
                      <li key={g.slug}>
                        <Link
                          href={`/${g.slug}`}
                          className="group flex items-center justify-between gap-2 text-[var(--c-muted)] hover:text-[var(--c-ink)]"
                        >
                          <span className="truncate">{g.title}</span>
                          <span className="shrink-0 font-c-mono text-[10px]">
                            {formatShortDate(g.updatedAt)}
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </aside>
          </div>
        </div>
      </section>

      {/* 3. Theme-Aware Featured Spare Parts Explorer (Image 4) */}
      <section
        id="featured"
        className="scroll-mt-20 border-b border-[var(--c-border)] bg-[var(--c-bg-alt)] py-16 text-[var(--c-ink)] sm:py-20"
      >
        <div className="concept-shell px-5 sm:px-7 lg:px-10">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <span className="font-c-mono text-[10.5px] uppercase tracking-[0.12em] text-[var(--c-accent-red)]">
                {isSample ? 'Curated Preview · Sample Data' : 'Available Inventory · Verified Stock'}
              </span>
              <h2 className="mt-2 font-c-serif text-3xl tracking-[-0.02em] text-[var(--c-ink)] sm:text-4xl lg:text-5xl">
                Featured <em className="italic">spare parts</em>
              </h2>
              <p className="mt-2 max-w-xl text-[13.5px] text-[var(--c-muted)]">
                Browse real pulled components with honest condition grades, bench test notes, and
                transparent BDT pricing.
              </p>
            </div>
            <Link
              href="/parts"
              className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[var(--c-border-strong)] bg-[var(--c-surface)] px-4 py-2 text-xs font-medium text-[var(--c-ink)] transition-colors hover:border-[#A83D42] hover:text-[var(--c-accent-red)]"
            >
              <span>View full catalog</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>

          {explorerProducts.length === 0 ? (
            <div className="mt-8 rounded-[14px] border border-[var(--c-border)] bg-[var(--c-surface)] p-10 text-center text-sm text-[var(--c-muted)]">
              No published products found yet.
            </div>
          ) : explorerCategories.length > 0 ? (
            <div className="mt-8">
              <CategoryExplorer
                categories={explorerCategories}
                products={explorerProducts}
                dataSource={source}
                theme={theme}
              />
            </div>
          ) : (
            <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {explorerProducts.slice(0, 6).map((product) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  isSampleData={isSample}
                  theme={theme}
                />
              ))}
            </div>
          )}
        </div>
      </section>

      {/* 4. Theme-Aware Circular Ecosystem Loop (Image 5) */}
      <section
        className={`border-b border-[var(--c-border)] bg-[var(--c-bg)] py-16 text-[var(--c-ink)] sm:py-22 ${
          isDark ? 'concept-arch-grid' : 'repart-grid-bg'
        }`}
      >
        <div className="concept-shell px-5 sm:px-7 lg:px-10">
          <div className="max-w-2xl">
            <span className="font-c-mono text-[10.5px] uppercase tracking-[0.14em] text-[var(--c-accent-sage-ink)]">
              Circular Hardware Loop
            </span>
            <h2 className="mt-2 font-c-serif text-3xl tracking-[-0.02em] text-[var(--c-ink)] sm:text-4xl lg:text-5xl">
              Built for <em className="italic text-[var(--c-accent-red)]">reuse</em>
            </h2>
            <p className="mt-3 text-[13.5px] leading-relaxed text-[var(--c-muted)] sm:text-sm">
              Every module in RePart BD reinforces the next — turning retired consumer hardware into
              documented OEM components for buyers, repair labs, and Bangladeshi technicians.
            </p>
          </div>

          <div className="mt-10">
            <EcosystemLoop theme={theme} />
          </div>
        </div>
      </section>
    </ConceptThemeSurface>
  );
}
