'use client';

import Image from 'next/image';
import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';
import {
  ConceptRailDivider,
  ConceptTextReveal,
  ConceptTilt3D,
} from '@/components/concept/motion/ConceptMotion';

const CATEGORIES = [
  {
    id: 'components',
    title: 'Components & Spare Parts',
    subtitle: 'Displays, RAM, SSDs, copper cooling, cameras & donor boards.',
    image: '/concept/cat-components.jpg',
    alt: 'Overhead architectural layout of precision laptop logic board, copper cooling fan, NVMe SSD, RAM stick, camera module, and hinge',
    href: '/categories',
    tag: 'Illustrative category',
    spanClass: 'lg:col-span-7',
    aspectClass: 'aspect-[4/3] lg:aspect-[16/10]',
  },
  {
    id: 'smartphones',
    title: 'Smartphones',
    subtitle: 'Inspected daily devices with clear battery and cosmetic notes.',
    image: '/concept/cat-smartphones.jpg',
    alt: 'Matte charcoal modern smartphone resting on a warm travertine plinth in natural daylight',
    href: '/parts',
    tag: 'Illustrative category',
    spanClass: 'lg:col-span-5',
    aspectClass: 'aspect-[4/3]',
  },
  {
    id: 'laptops',
    title: 'Laptops',
    subtitle: 'Business and studio machines evaluated across ports, thermals & glass.',
    image: '/concept/cat-laptops.jpg',
    alt: 'Slim matte black anodized aluminum laptop on a warm ivory architectural desk',
    href: '/parts',
    tag: 'Illustrative category',
    spanClass: 'lg:col-span-4',
    aspectClass: 'aspect-[4/3]',
  },
  {
    id: 'tablets',
    title: 'Tablets',
    subtitle: 'Slim touch hardware paired with honest screen & charge diagnostics.',
    image: '/concept/cat-tablets.jpg',
    alt: 'Minimalist matte charcoal tablet resting on warm stone surface',
    href: '/parts',
    tag: 'Illustrative category',
    spanClass: 'lg:col-span-4',
    aspectClass: 'aspect-[4/3]',
  },
  {
    id: 'accessories',
    title: 'Accessories',
    subtitle: 'Tested chargers, braided USB-C leads & essential hardware kits.',
    image: '/concept/cat-accessories.jpg',
    alt: 'Minimalist matte white GaN charger, braided USB-C cable, and precision anodized bit case on warm ivory stone',
    href: '/parts',
    tag: 'Illustrative category',
    spanClass: 'lg:col-span-4',
    aspectClass: 'aspect-[4/3]',
  },
];

export function ConceptMarketplace() {
  return (
    <section
      id="marketplace"
      className="border-b border-[var(--c-border)] bg-[var(--c-bg)] py-24 sm:py-28 lg:py-32"
    >
      <div className="concept-shell px-5 sm:px-7 lg:px-10">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <ConceptTextReveal>
            <p className="font-c-mono text-[11px] uppercase tracking-[0.14em] text-[var(--c-accent-red)]">
              Explore the Marketplace · 02
            </p>
            <h2 className="font-c-serif mt-3 text-[clamp(32px,4.2vw,50px)] font-normal leading-[1.05] tracking-[-0.025em] text-[var(--c-ink)]">
              Built around real <em className="italic">hardware</em> categories
            </h2>
          </ConceptTextReveal>

          <ConceptTextReveal delay={0.08} className="max-w-sm">
            <p className="text-[13px] leading-relaxed text-[var(--c-muted)]">
              Illustrative concept taxonomy only — no invented prices, stock quantities, or live
              listings appear here.
            </p>
            <Link
              href="/parts"
              className="mt-3 inline-flex items-center gap-1.5 text-[13px] font-medium text-[var(--c-ink)] transition-colors hover:text-[var(--c-accent-red)]"
            >
              <span>Inspect live Supabase catalog</span>
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </ConceptTextReveal>
        </div>

        <ConceptRailDivider className="mt-8" />

        {/* Attio-style crisp 1px edge-to-edge hairline media cards (zero chunky mat border) */}
        <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-12 lg:gap-7">
          {CATEGORIES.map((cat, idx) => (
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
                        <span className="font-c-mono text-[9.5px] uppercase tracking-[0.12em] text-[var(--c-muted)]">
                          {cat.tag}
                        </span>
                        <h3 className="mt-1 text-[16px] font-medium tracking-[-0.018em] text-[var(--c-ink)]">
                          {cat.title}
                        </h3>
                        <p className="mt-1 max-w-md text-[12.5px] leading-relaxed text-[var(--c-muted)]">
                          {cat.subtitle}
                        </p>
                      </div>
                      <span className="mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[var(--c-border)] text-[var(--c-ink)] transition-colors duration-150 group-hover:border-[var(--c-cta-bg)] group-hover:bg-[var(--c-cta-bg)] group-hover:text-[var(--c-cta-ink)]">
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
  );
}
