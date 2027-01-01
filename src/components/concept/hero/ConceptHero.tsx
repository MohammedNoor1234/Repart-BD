'use client';

import { useCallback, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import Image from 'next/image';
import Link from 'next/link';
import {
  AnimatePresence,
  motion,
  useMotionValueEvent,
  useScroll,
  useSpring,
  useTransform,
} from 'framer-motion';
import {
  ArrowRight,
  BatteryCharging,
  Box,
  Cpu,
  Image as ImageIcon,
  MonitorCheck,
  ShieldCheck,
} from 'lucide-react';
import { useConceptTheme } from '@/components/concept/ConceptThemeProvider';
import {
  CONCEPT_EASE,
  ConceptTextReveal,
  ConceptTilt3D,
  useConceptReducedMotion,
} from '@/components/concept/motion/ConceptMotion';

const ConceptLaptop3D = dynamic(
  () => import('./ConceptLaptop3D').then((m) => m.ConceptLaptop3D),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-full w-full items-center justify-center font-c-mono text-[11px] uppercase tracking-[0.12em] text-[var(--c-muted)]">
        Initializing WebGL 3D Laptop...
      </div>
    ),
  }
);

const FLOATING_CARDS = [
  {
    id: 'display',
    position: 'left-0 top-10',
    icon: MonitorCheck,
    eyebrow: 'Display · Grade A',
    title: 'Zero dead pixels logged',
    body: 'Brightness, glass clarity & touch response verified separately.',
    accent: 'text-[var(--c-accent-sage-ink)]',
    dot: 'bg-[#A5B49D]',
    parallaxRange: [-8, -42],
  },
  {
    id: 'battery',
    position: 'right-0 top-14',
    icon: BatteryCharging,
    eyebrow: 'Battery Check',
    title: 'Safety screened cells',
    body: 'Charge stability & swelling checks run before listing.',
    accent: 'text-[var(--c-accent-red)]',
    dot: 'bg-[#A83D42]',
    parallaxRange: [6, -32],
  },
  {
    id: 'logic',
    position: 'left-2 bottom-10',
    icon: Cpu,
    eyebrow: 'Logic Board',
    title: 'Module-level recovery',
    body: 'Healthy boards, RAM & SSDs stay in circulation.',
    accent: 'text-[var(--c-accent-sage-ink)]',
    dot: 'bg-[#A5B49D]',
    parallaxRange: [10, -24],
  },
  {
    id: 'consent',
    position: 'right-2 bottom-8',
    icon: ShieldCheck,
    eyebrow: 'Offer Consent',
    title: 'Approve before harvest',
    body: 'Decline any final quote and keep your original device.',
    accent: 'text-[var(--c-accent-red)]',
    dot: 'bg-[#A83D42]',
    parallaxRange: [-4, -38],
  },
];

function FloatingCallout({
  card,
  smoothProgress,
  reduced,
}: {
  card: (typeof FLOATING_CARDS)[number];
  smoothProgress: ReturnType<typeof useSpring>;
  reduced: boolean;
}) {
  const Icon = card.icon;
  const y = useTransform(smoothProgress, [0, 1], reduced ? [0, 0] : card.parallaxRange);

  return (
    <motion.div
      style={{ y, boxShadow: 'var(--c-shadow-float)' }}
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.55, delay: 0.22, ease: CONCEPT_EASE }}
      className={`absolute z-20 hidden w-[216px] rounded-[14px] border border-[var(--c-border)] bg-[var(--c-surface)]/88 p-3.5 backdrop-blur-md xl:block ${card.position}`}
    >
      <div className="flex items-center gap-1.5">
        <span className={`h-1.5 w-1.5 rounded-full ${card.dot}`} aria-hidden="true" />
        <Icon className={`h-3.5 w-3.5 ${card.accent}`} aria-hidden="true" />
        <span className="font-c-mono text-[9.5px] uppercase tracking-[0.1em] text-[var(--c-muted)]">
          {card.eyebrow}
        </span>
      </div>
      <p className="mt-1.5 text-[12.5px] font-medium tracking-[-0.01em] text-[var(--c-ink)]">
        {card.title}
      </p>
      <p className="mt-0.5 text-[11.5px] leading-snug text-[var(--c-muted)]">{card.body}</p>
    </motion.div>
  );
}

/**
 * First landing viewport featuring:
 *  - Seamless Dark/Light hero photograph dissolving cleanly into the grid (zero white slab!)
 *  - Optional dynamically loaded pure Three.js interactive 3D exploded laptop (scroll-exploded + drag-orbit)
 *  - Four floating hardware cards with gentle spring-glided scroll parallax
 */
export function ConceptHero() {
  const { theme } = useConceptTheme();
  const sectionRef = useRef<HTMLElement>(null);
  const reduced = useConceptReducedMotion();
  const [viewMode, setViewMode] = useState<'studio' | '3d'>('studio');
  const [explodeAmount, setExplodeAmount] = useState(0.55);
  const handleWebGLUnavailable = useCallback(() => setViewMode('studio'), []);

  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ['start start', 'end start'],
  });
  // Gentle gliding inertia (not exaggerated)
  const smoothProgress = useSpring(scrollYProgress, {
    stiffness: 110,
    damping: 26,
    restDelta: 0.001,
  });

  useMotionValueEvent(smoothProgress, 'change', (latest) => {
    if (viewMode === '3d') {
      const target = Math.min(1, Math.max(0.18, 0.25 + latest * 1.15));
      setExplodeAmount(target);
    }
  });

  const copyOpacity = useTransform(smoothProgress, [0, 0.72], reduced ? [1, 1] : [1, 0.22]);
  const copyY = useTransform(smoothProgress, [0, 0.8], reduced ? [0, 0] : [0, -24]);
  const stageScale = useTransform(smoothProgress, [0, 0.9], reduced ? [1, 1] : [1, 0.955]);
  const stageY = useTransform(smoothProgress, [0, 0.9], reduced ? [0, 0] : [0, 18]);

  const heroImageSrc =
    theme === 'dark' ? '/concept/hero-exploded-dark.jpg' : '/concept/hero-exploded.jpg';

  return (
    <section
      ref={sectionRef}
      id="hero"
      className="concept-arch-grid relative overflow-hidden border-b border-[var(--c-border)] bg-[var(--c-bg)]"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[320px]"
        style={{ background: 'var(--c-hero-top-glow)' }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-[280px]"
        style={{ background: 'var(--c-glow-red)' }}
      />

      <div className="concept-shell relative px-5 pb-16 pt-12 sm:px-7 sm:pb-20 sm:pt-14 lg:px-10 lg:pb-24 lg:pt-16">
        {/* Centered Headline Block */}
        <motion.div
          style={{ opacity: copyOpacity, y: copyY }}
          className="mx-auto max-w-5xl text-center"
        >
          <ConceptTextReveal immediate delay={0.02}>
            <span className="inline-flex items-center gap-2 rounded-full border border-[var(--c-border-strong)] bg-[var(--c-pill-bg)] px-3.5 py-1 font-c-mono text-[10px] uppercase tracking-[0.14em] text-[var(--c-muted)]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#A5B49D]" aria-hidden="true" />
              <span>RePart BD · Dhaka &amp; Nationwide</span>
            </span>
          </ConceptTextReveal>

          <ConceptTextReveal immediate delay={0.08}>
            <h1 className="font-c-serif mt-5 text-balance text-[clamp(38px,5.4vw,72px)] font-normal leading-[1.02] tracking-[-0.025em] text-[var(--c-ink)]">
              Every circuit deserves a{' '}
              <span className="whitespace-nowrap text-[var(--c-accent-red)]">second chapter.</span>
            </h1>
          </ConceptTextReveal>

          <ConceptTextReveal immediate delay={0.14}>
            <p className="mx-auto mt-4 max-w-lg text-[14px] leading-[1.6] text-[var(--c-ink-secondary)] sm:text-[15px]">
              Browse honestly graded spare parts without signing up, or create an account to sell a
              device and track every step from intake to final offer.
            </p>
          </ConceptTextReveal>

          <ConceptTextReveal immediate delay={0.2}>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
              <Link
                href="/parts"
                className="inline-flex items-center gap-2 rounded-full bg-[var(--c-cta-bg)] px-6 py-2.5 text-[13px] font-medium text-[var(--c-cta-ink)] transition-colors duration-200 hover:bg-[#A83D42] hover:text-white"
              >
                <span>Explore Spare Parts</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
              <Link
                href="/sell-electronics"
                className="inline-flex items-center gap-2 rounded-full border border-[var(--c-border-strong)] bg-[var(--c-surface-soft)] px-6 py-2.5 text-[13px] font-medium text-[var(--c-ink)] transition-colors duration-200 hover:border-[#A5B49D] hover:text-[var(--c-accent-sage-ink)]"
              >
                <span>Sell Your Electronics</span>
              </Link>
            </div>
          </ConceptTextReveal>

          <ConceptTextReveal immediate delay={0.25}>
            <div className="mx-auto mt-7 flex max-w-2xl flex-wrap items-center justify-center gap-x-6 gap-y-2 border-t border-[var(--c-border)] pt-4 font-c-mono text-[10px] uppercase tracking-[0.11em] text-[var(--c-muted)]">
              <span>Explicit offer approval</span>
              <span>Staff-only IMEI/serial logs</span>
              <span>Manual MFS &amp; COD checks</span>
            </div>
          </ConceptTextReveal>
        </motion.div>

        {/* Seamless Blended Hardware Stage + 4 Floating Parallax Cards */}
        <motion.div
          style={{ scale: stageScale, y: stageY }}
          className="relative mx-auto mt-10 max-w-[1220px] lg:mt-12"
        >
          {FLOATING_CARDS.map((card) => (
            <FloatingCallout
              key={card.id}
              card={card}
              smoothProgress={smoothProgress}
              reduced={reduced}
            />
          ))}

          {/* Mode Toggle: Studio View (instant seamless dark/ivory photo) vs Interactive Three.js 3D */}
          <div className="relative mx-auto max-w-[780px]">
            <div className="mb-3 flex items-center justify-center gap-2">
              <div
                role="tablist"
                aria-label="Hero hardware display mode"
                className="inline-flex items-center rounded-full border border-[var(--c-border)] bg-[var(--c-pill-bg)] p-1 backdrop-blur-sm"
              >
                {([
                  { key: 'studio', label: 'Studio View', icon: ImageIcon },
                  { key: '3d', label: 'Interactive 3D', icon: Box },
                ] as const).map((opt) => {
                  const Icon = opt.icon;
                  const active = viewMode === opt.key;
                  return (
                    <motion.button
                      key={opt.key}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      whileTap={{ scale: 0.96 }}
                      onClick={() => setViewMode(opt.key)}
                      className={`relative inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[11.5px] font-medium transition-colors duration-200 ${
                        active
                          ? 'text-[var(--c-cta-ink)]'
                          : 'text-[var(--c-muted)] hover:text-[var(--c-ink)]'
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="concept-hero-view-pill"
                          transition={{ type: 'spring', stiffness: 300, damping: 28, mass: 0.85 }}
                          className="absolute inset-0 rounded-full bg-[var(--c-cta-bg)]"
                        />
                      )}
                      <Icon className="relative z-10 h-3.5 w-3.5" aria-hidden="true" />
                      <span className="relative z-10">{opt.label}</span>
                    </motion.button>
                  );
                })}
              </div>
            </div>

            <div className="relative aspect-[16/9] w-full">
              <AnimatePresence mode="wait">
                {viewMode === 'studio' ? (
                  <motion.div
                    key={`studio-${theme}`}
                    initial={{ opacity: 0, scale: 0.985 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.985 }}
                    transition={{ duration: 0.35, ease: CONCEPT_EASE }}
                    className="h-full w-full"
                  >
                    <ConceptTilt3D maxDeg={3.5} className="h-full w-full">
                      {/* Soft feathered edge blend so hardware dissolves directly into the page canvas */}
                      <div
                        className="relative h-full w-full overflow-hidden rounded-[16px]"
                        style={{
                          WebkitMaskImage:
                            'radial-gradient(ellipse 92% 90% at 50% 50%, #000 72%, transparent 100%)',
                          maskImage:
                            'radial-gradient(ellipse 92% 90% at 50% 50%, #000 72%, transparent 100%)',
                        }}
                      >
                        <Image
                          src={heroImageSrc}
                          alt="Exploded modular laptop and smartphone hardware showing titanium lid, display, logic board with copper heatpipes, RAM, battery, and milled chassis"
                          fill
                          priority
                          sizes="(max-width: 1024px) 100vw, 780px"
                          className="object-cover"
                        />
                      </div>
                    </ConceptTilt3D>
                  </motion.div>
                ) : (
                  <motion.div
                    key="webgl-3d"
                    initial={{ opacity: 0, scale: 0.985 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.985 }}
                    transition={{ duration: 0.35, ease: CONCEPT_EASE }}
                    className="relative h-full w-full rounded-[16px] border border-[var(--c-border)] bg-transparent"
                  >
                    <ConceptLaptop3D
                      explodeAmount={explodeAmount}
                      theme={theme}
                      onWebGLUnavailable={handleWebGLUnavailable}
                    />
                    <div className="pointer-events-none absolute inset-x-0 bottom-2.5 flex items-center justify-center">
                      <span className="rounded-full border border-[var(--c-border)] bg-[var(--c-surface)]/80 px-3 py-1 font-c-mono text-[10px] text-[var(--c-muted)] backdrop-blur-sm">
                        Drag to rotate · Double-click to reset · Scroll separates layers
                      </span>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>

          {/* Mobile/Tablet cards below stage */}
          <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:hidden">
            {FLOATING_CARDS.map((card) => {
              const Icon = card.icon;
              return (
                <div
                  key={card.id}
                  className="rounded-[14px] border border-[var(--c-border)] bg-[var(--c-surface)] p-4"
                >
                  <div className="flex items-center gap-1.5">
                    <span className={`h-1.5 w-1.5 rounded-full ${card.dot}`} aria-hidden="true" />
                    <Icon className={`h-3.5 w-3.5 ${card.accent}`} aria-hidden="true" />
                    <span className="font-c-mono text-[9.5px] uppercase tracking-[0.1em] text-[var(--c-muted)]">
                      {card.eyebrow}
                    </span>
                  </div>
                  <p className="mt-1.5 text-[12.5px] font-medium text-[var(--c-ink)]">{card.title}</p>
                  <p className="mt-0.5 text-[11.5px] text-[var(--c-muted)]">{card.body}</p>
                </div>
              );
            })}
          </div>
        </motion.div>
      </div>
    </section>
  );
}
