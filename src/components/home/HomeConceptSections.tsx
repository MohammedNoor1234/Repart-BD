'use client';

import Image from 'next/image';
import Link from 'next/link';
import {
  ArrowRight,
  ArrowUpRight,
  Laptop,
  PackageSearch,
  Store,
  Wrench,
} from 'lucide-react';
import {
  ConceptThemeSurface,
  useConceptTheme,
} from '@/components/concept/ConceptThemeProvider';
import { ConceptHero } from '@/components/concept/hero/ConceptHero';
import {
  ConceptRailDivider,
  ConceptSpacerBand,
  ConceptTextReveal,
  ConceptTilt3D,
} from '@/components/concept/motion/ConceptMotion';
import { ConceptStatement } from '@/components/concept/sections/ConceptStatement';
import { ConceptHowItWorks } from '@/components/concept/sections/ConceptHowItWorks';
import { ConceptInspection } from '@/components/concept/sections/ConceptInspection';
import { ConceptSustainability } from '@/components/concept/sections/ConceptSustainability';
import { CategoryExplorer } from '@/components/home/CategoryExplorer';
import { FaqAccordion } from '@/components/home/FaqAccordion';
import { ProductCard } from '@/components/marketplace/ProductCard';
import type { FaqEntry, ProductCategory, ProductSummary } from '@/types/domain';

interface HomeLandingProps {
  categories: ProductCategory[];
  featuredProducts: ProductSummary[];
  recentProducts: ProductSummary[];
  faqs: FaqEntry[];
  source: 'supabase' | 'development_seed';
  isAuthenticated: boolean;
  isAdmin: boolean;
}

const STUDIO_CATEGORY_CARDS = [
  {
    id: 'components',
    title: 'Components & Spare Parts',
    subtitle: 'Displays, RAM, SSDs, copper cooling, cameras & donor boards.',
    image: '/concept/cat-components.jpg',
    alt: 'Overhead layout of precision laptop logic board, copper cooling fan, NVMe SSD, RAM, camera module, and hinge',
    href: '/categories',
    spanClass: 'lg:col-span-7',
    aspectClass: 'aspect-[4/3] lg:aspect-[16/10]',
  },
  {
    id: 'smartphones',
    title: 'Mobile Phone Parts',
    subtitle: 'Screens, batteries, boards & modules with disclosed grades.',
    image: '/concept/cat-smartphones.jpg',
    alt: 'Matte charcoal modern smartphone resting on warm travertine stone',
    href: '/categories/mobile-phone-parts',
    spanClass: 'lg:col-span-5',
    aspectClass: 'aspect-[4/3]',
  },
  {
    id: 'laptops',
    title: 'Laptop & Desktop',
    subtitle: 'RAM, SSD, displays, keyboards, chargers & cooling fans.',
    image: '/concept/cat-laptops.jpg',
    alt: 'Slim matte black anodized aluminum laptop on warm ivory table',
    href: '/categories/laptop-desktop',
    spanClass: 'lg:col-span-4',
    aspectClass: 'aspect-[4/3]',
  },
  {
    id: 'tablets',
    title: 'TV & Monitor',
    subtitle: 'Panels, power boards, main boards & display assemblies.',
    image: '/concept/cat-tablets.jpg',
    alt: 'Minimalist matte charcoal display hardware on warm stone surface',
    href: '/categories/tv-monitor',
    spanClass: 'lg:col-span-4',
    aspectClass: 'aspect-[4/3]',
  },
  {
    id: 'accessories',
    title: 'Other Electronics',
    subtitle: 'Chargers, braided cables, networking & tested essentials.',
    image: '/concept/cat-accessories.jpg',
    alt: 'Matte white GaN charger, braided USB-C cable, and precision bit case',
    href: '/categories/other-electronics',
    spanClass: 'lg:col-span-4',
    aspectClass: 'aspect-[4/3]',
  },
];

const SERVICES = [
  {
    href: '/repairs',
    icon: Wrench,
    eyebrow: 'Hardware Lab',
    title: 'Book a Repair',
    body: 'Log phone, laptop, or monitor faults and track technician updates with an RPR reference.',
  },
  {
    href: '/request-part',
    icon: PackageSearch,
    eyebrow: 'Sourcing',
    title: 'Request a Part',
    body: 'Can’t find a display, board, or charger? Ask our Dhaka lab to check incoming stock.',
  },
  {
    href: '/seller/apply',
    icon: Store,
    eyebrow: 'Marketplace',
    title: 'Become a Seller',
    body: 'Submit spare-part listings for admin verification and track transparent payout ledgers.',
  },
  {
    href: '/partners',
    icon: Laptop,
    eyebrow: 'B2B Network',
    title: 'Repair Shop Partners',
    body: 'Apply as a Bangladeshi repair shop for verified OEM components and donor lots.',
  },
];

export function HomeLandingExperience({
  categories,
  featuredProducts,
  recentProducts,
  faqs,
  source,
  isAuthenticated,
}: HomeLandingProps) {
  const { theme } = useConceptTheme();
  const isSample = source === 'development_seed';
  const explorerProducts =
    featuredProducts.length > 0
      ? [
          ...featuredProducts,
          ...recentProducts.filter((r) => !featuredProducts.some((f) => f.id === r.id)),
        ]
      : recentProducts;
  const dashboardHref = '/dashboard';

  return (
    <ConceptThemeSurface>
      {/* 1. Seamless Dark/Light Hero + Interactive Three.js 3D Laptop + 4 Floating Cards */}
      <ConceptHero />

      <ConceptSpacerBand />

      {/* 2. Scroll-scrubbed editorial brand statement */}
      <ConceptStatement />

      <ConceptSpacerBand />

      {/* 3. Studio Category Showcase linking straight to live /categories routes */}
      <section
        id="categories"
        className="border-b border-[var(--c-border)] bg-[var(--c-bg)] py-20 sm:py-24 lg:py-28"
      >
        <div className="concept-shell px-5 sm:px-7 lg:px-10">
          <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
            <ConceptTextReveal>
              <p className="font-c-mono text-[11px] uppercase tracking-[0.14em] text-[var(--c-accent-red)]">
                Explore publicly · No account needed
              </p>
              <h2 className="font-c-serif mt-3 text-[clamp(32px,4.2vw,50px)] font-normal leading-[1.05] tracking-[-0.025em] text-[var(--c-ink)]">
                Browse real <em className="italic">hardware</em> categories
              </h2>
            </ConceptTextReveal>

            <ConceptTextReveal delay={0.08} className="max-w-sm">
              <p className="text-[13px] leading-relaxed text-[var(--c-muted)]">
                Explore every category, search specs, and inspect condition grades freely. Sign in
                only when ordering, saving quotes, or requesting a sellback.
              </p>
              <Link
                href="/parts"
                className="mt-3 inline-flex items-center gap-1.5 text-[13px] font-medium text-[var(--c-ink)] transition-colors hover:text-[var(--c-accent-red)]"
              >
                <span>Open full spare-parts catalog</span>
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </ConceptTextReveal>
          </div>

          <ConceptRailDivider className="mt-8" />

          <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-12 lg:gap-7">
            {STUDIO_CATEGORY_CARDS.map((cat, idx) => (
              <div key={cat.id} className={cat.spanClass}>
                <ConceptTextReveal delay={idx * 0.05} className="h-full">
                  <ConceptTilt3D maxDeg={3} className="h-full">
                    <Link
                      href={cat.href}
                      className="group flex h-full flex-col justify-between overflow-hidden rounded-[14px] border border-[var(--c-border)] bg-[var(--c-surface)] transition-colors duration-200 hover:border-[var(--c-border-strong)]"
                    >
                      <div
                        className={`relative w-full overflow-hidden border-b border-[var(--c-border)] ${cat.aspectClass}`}
                      >
                        <Image
                          src={cat.image}
                          alt={cat.alt}
                          fill
                          sizes={
                            idx === 0
                              ? '(max-width: 1024px) 100vw, 760px'
                              : idx === 1
                                ? '(max-width: 1024px) 100vw, 540px'
                                : '(max-width: 1024px) 100vw, 420px'
                          }
                          className="object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
                        />
                      </div>

                      <div className="flex items-start justify-between gap-4 p-5">
                        <div>
                          <h3 className="text-[16px] font-medium tracking-[-0.018em] text-[var(--c-ink)]">
                            {cat.title}
                          </h3>
                          <p className="mt-1 max-w-md text-[12.5px] leading-relaxed text-[var(--c-muted)]">
                            {cat.subtitle}
                          </p>
                        </div>
                        <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[var(--c-border)] text-[var(--c-ink)] transition-colors duration-150 group-hover:border-[var(--c-cta-bg)] group-hover:bg-[var(--c-cta-bg)] group-hover:text-[var(--c-cta-ink)]">
                          <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                        </span>
                      </div>
                    </Link>
                  </ConceptTilt3D>
                </ConceptTextReveal>
              </div>
            ))}
          </div>
        </div>
      </section>

      <ConceptSpacerBand />

      {/* 4. Theme-Aware Inventory Strip */}
      <section
        id="featured"
        className="scroll-mt-20 border-b border-[var(--c-border)] bg-[var(--c-bg-alt)] py-18 text-[var(--c-ink)] sm:py-22"
      >
        <div className="concept-shell px-5 sm:px-7 lg:px-10">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <span className="font-c-mono text-[10.5px] uppercase tracking-[0.12em] text-[var(--c-accent-red)]">
                {isSample ? 'Curated Preview · Sample Data' : 'Available Inventory · Verified Stock'}
              </span>
              <h2 className="mt-2 font-c-serif text-3xl tracking-[-0.02em] text-[var(--c-ink)] sm:text-4xl lg:text-5xl">
                Featured spare parts
              </h2>
              <p className="mt-2 max-w-xl text-[13.5px] text-[var(--c-muted)]">
                Browse real pulled components with honest condition grades, bench test notes, and
                transparent BDT pricing — sign in when you’re ready to place an order.
              </p>
            </div>
            <Link
              href="/parts"
              className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[var(--c-border-strong)] bg-[var(--c-surface)] px-4 py-2 text-xs font-medium text-[var(--c-ink)] transition-colors hover:border-[#A83D42] hover:text-[var(--c-accent-red)]"
            >
              <span>View all</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>

          {explorerProducts.length === 0 ? (
            <div className="mt-8 rounded-[14px] border border-[var(--c-border)] bg-[var(--c-surface)] p-10 text-center text-sm text-[var(--c-muted)]">
              No published products found yet.
            </div>
          ) : categories.length > 0 ? (
            <div className="mt-8">
              <CategoryExplorer
                categories={categories}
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

      <ConceptSpacerBand />

      {/* 5. Interactive Buying / Selling Process */}
      <ConceptHowItWorks />

      <ConceptSpacerBand />

      {/* 6. Inspection & Trust (Fixed 432px Diagnostic Bench Sheet + Dark/Light Bench Photo) */}
      <ConceptInspection />

      <ConceptSpacerBand />

      {/* 7. Sustainability & 4-Door Platform Services Hub */}
      <ConceptSustainability />

      <section
        aria-label="Platform services"
        className="border-b border-[var(--c-border)] bg-[var(--c-bg)] py-16 sm:py-20"
      >
        <div className="concept-shell px-5 sm:px-7 lg:px-10">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {SERVICES.map((card) => {
              const Icon = card.icon;
              return (
                <Link
                  key={card.href}
                  href={card.href}
                  className="group flex flex-col justify-between rounded-[14px] border border-[var(--c-border)] bg-[var(--c-surface)] p-5 transition-colors duration-150 hover:border-[var(--c-border-strong)]"
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="font-c-mono text-[10px] uppercase tracking-[0.09em] text-[var(--c-muted)]">
                        {card.eyebrow}
                      </span>
                      <Icon className="h-4 w-4 text-[var(--c-accent-red)]" aria-hidden="true" />
                    </div>
                    <h3 className="mt-2.5 text-[14.5px] font-semibold text-[var(--c-ink)] group-hover:text-[var(--c-accent-red)]">
                      {card.title}
                    </h3>
                    <p className="mt-1 text-[12.5px] leading-relaxed text-[var(--c-muted)]">
                      {card.body}
                    </p>
                  </div>
                  <span className="mt-4 inline-flex items-center gap-1 text-[12px] font-medium text-[var(--c-ink)] group-hover:text-[var(--c-accent-red)]">
                    <span>Open</span>
                    <ArrowRight className="h-3 w-3" aria-hidden="true" />
                  </span>
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      {/* 8. FAQ (Light card surface keeps FaqAccordion high contrast) */}
      <section className="border-b border-[#E5E1D8] bg-[#F8F6F2] py-16 text-[#171717] sm:py-20">
        <div className="concept-shell max-w-4xl px-5 sm:px-7 lg:px-10">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
            <div>
              <span className="font-mono text-[10.5px] uppercase tracking-[0.12em] text-[#77736F]">
                Questions &amp; Clarity
              </span>
              <h2 className="mt-2 font-serif text-3xl tracking-[-0.02em] text-[#171717] sm:text-4xl">
                Frequently asked questions
              </h2>
            </div>
            <Link href="/faq" className="text-xs font-medium text-[#A83D42] hover:underline">
              View all FAQs &rarr;
            </Link>
          </div>
          <div className="mt-8">
            <FaqAccordion faqs={faqs} />
          </div>
        </div>
      </section>

      {/* 9. Auth-Aware Closing CTA */}
      <section className="concept-arch-grid relative overflow-hidden bg-[#171717] py-22 text-[#F6F4EF] sm:py-28 lg:py-32">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-[280px]"
          style={{
            background:
              'radial-gradient(ellipse 60% 65% at 50% 100%, rgba(168, 61, 66, 0.25), transparent 72%)',
          }}
        />
        <div className="concept-shell relative px-5 text-center sm:px-7 lg:px-10">
          <ConceptTextReveal>
            <p className="font-c-mono text-[11px] uppercase tracking-[0.14em] text-[#A5B49D]">
              RePart BD · Dhaka &amp; Nationwide
            </p>
            <h2 className="font-c-serif mt-5 text-[clamp(36px,5.4vw,72px)] font-normal leading-[1.02] tracking-[-0.03em] text-[#F6F4EF]">
              Give technology a <em className="italic text-[#D0666B]">second</em> life.
            </h2>
            <p className="mx-auto mt-5 max-w-lg text-[14.5px] leading-[1.6] text-[#F6F4EF]/65">
              {isAuthenticated
                ? 'Manage your orders, buyback quotes, repair jobs, messages, and saved parts from your account dashboard.'
                : 'Explore every category and spare part freely. Create an account or sign in when you are ready to order, sell a device, or track requests.'}
            </p>

            <div className="mt-9 flex flex-wrap items-center justify-center gap-3">
              {isAuthenticated ? (
                <>
                  <Link
                    href={dashboardHref}
                    className="inline-flex items-center gap-2 rounded-full bg-[#F6F4EF] px-7 py-3 text-[13.5px] font-medium text-[#171717] transition-colors hover:bg-[#A83D42] hover:text-white"
                  >
                    <span>Open Dashboard</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                  <Link
                    href="/sell-electronics"
                    className="inline-flex items-center gap-2 rounded-full border border-white/22 px-7 py-3 text-[13.5px] font-medium text-[#F6F4EF] transition-colors hover:border-[#A5B49D] hover:text-[#A5B49D]"
                  >
                    <span>Sell Your Electronics</span>
                  </Link>
                </>
              ) : (
                <>
                  <Link
                    href="/auth/signup"
                    className="inline-flex items-center gap-2 rounded-full bg-[#F6F4EF] px-7 py-3 text-[13.5px] font-medium text-[#171717] transition-colors hover:bg-[#A83D42] hover:text-white"
                  >
                    <span>Create Free Account</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                  <Link
                    href="/auth/login"
                    className="inline-flex items-center gap-2 rounded-full border border-white/22 px-7 py-3 text-[13.5px] font-medium text-[#F6F4EF] transition-colors hover:border-[#A5B49D] hover:text-[#A5B49D]"
                  >
                    <span>Sign In</span>
                  </Link>
                  <Link
                    href="/parts"
                    className="inline-flex items-center gap-2 rounded-full border border-white/14 bg-white/[0.04] px-6 py-3 text-[13.5px] font-medium text-[#F6F4EF]/85 transition-colors hover:text-white"
                  >
                    <span>Keep Browsing</span>
                  </Link>
                </>
              )}
            </div>
          </ConceptTextReveal>
        </div>
      </section>
    </ConceptThemeSurface>
  );
}
