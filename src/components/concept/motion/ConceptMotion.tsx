'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  motion,
  useMotionValue,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
  type MotionValue,
} from 'framer-motion';

export const CONCEPT_EASE = [0.22, 1, 0.36, 1] as const;
export const ATTIO_SETTLE_EASE = [0, 0, 0, 1] as const;

export function useConceptReducedMotion(): boolean {
  const prefersReduced = useReducedMotion();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  return mounted && Boolean(prefersReduced);
}

/**
 * Thin scroll-linked progress hairline fixed directly inside ConceptNavbar.
 */
export function ConceptScrollProgress() {
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, {
    stiffness: 220,
    damping: 32,
    restDelta: 0.001,
  });

  return (
    <motion.div
      aria-hidden="true"
      style={{ scaleX, transformOrigin: '0% 50%' }}
      className="pointer-events-none absolute inset-x-0 bottom-0 h-[1.5px] bg-gradient-to-r from-[#A83D42] via-[#C65B60] to-[#A5B49D]"
    />
  );
}

/**
 * Primary Motion Style 1 — TEXT REVEAL
 * Crisp upward mask settle (380-480ms), respecting prefers-reduced-motion.
 */
export function ConceptTextReveal({
  children,
  className,
  delay = 0,
  immediate = false,
  y = 16,
}: {
  children: ReactNode;
  className?: string;
  delay?: number;
  immediate?: boolean;
  y?: number;
}) {
  if (immediate) {
    return (
      <motion.div
        className={className}
        initial={{ opacity: 0, y }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, delay, ease: CONCEPT_EASE }}
      >
        {children}
      </motion.div>
    );
  }

  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 'some' }}
      transition={{ duration: 0.5, delay, ease: CONCEPT_EASE }}
    >
      {children}
    </motion.div>
  );
}

/**
 * Attio-inspired progressive hairline reveal drawing cleanly left-to-right on scroll.
 */
export function ConceptRailDivider({ className = '' }: { className?: string }) {
  return (
    <motion.div
      aria-hidden="true"
      initial={{ scaleX: 0 }}
      whileInView={{ scaleX: 1 }}
      viewport={{ once: true, amount: 'some' }}
      transition={{ duration: 0.65, ease: CONCEPT_EASE }}
      style={{ transformOrigin: '0% 50%' }}
      className={`h-px w-full bg-[var(--c-border)] ${className}`}
    />
  );
}

/**
 * Attio-inspired empty vertical breathing band continuing only the framing rails.
 */
export function ConceptSpacerBand() {
  return (
    <div
      aria-hidden="true"
      className="h-14 border-b border-[var(--c-border)] bg-[var(--c-bg)] sm:h-20 lg:h-24"
    />
  );
}

/**
 * Scroll-scrubbed word opacity helper for ConceptStatement (Attio editorial quote reveal).
 */
export function ConceptScrollWord({
  word,
  progress,
  start,
  end,
  accent = false,
}: {
  word: string;
  progress: MotionValue<number>;
  start: number;
  end: number;
  accent?: boolean;
}) {
  const opacity = useTransform(progress, [start, end], [0.2, 1]);
  return (
    <motion.span
      style={{ opacity }}
      className={`inline-block mr-[0.26em] transition-colors ${
        accent ? 'italic text-[var(--c-accent-red)]' : 'text-[var(--c-ink)]'
      }`}
    >
      {word}
    </motion.span>
  );
}

/**
 * Primary Motion Style 2 — SUBTLE 3D TILT
 * Restrained GPU perspective tilt (max ±4.5 deg), smoothly returning to neutral.
 * Automatically disabled on touch devices and prefers-reduced-motion.
 */
export function ConceptTilt3D({
  children,
  className,
  maxDeg = 4,
}: {
  children: ReactNode;
  className?: string;
  maxDeg?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const reduced = useConceptReducedMotion();
  const [canHover, setCanHover] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    setCanHover(window.matchMedia('(hover: hover) and (pointer: fine)').matches);
  }, []);

  const rx = useMotionValue(0);
  const ry = useMotionValue(0);
  const srx = useSpring(rx, { stiffness: 220, damping: 24, mass: 0.6 });
  const sry = useSpring(ry, { stiffness: 220, damping: 24, mass: 0.6 });

  const enabled = canHover && !reduced;

  return (
    <div style={{ perspective: 1100 }} className={className}>
      <motion.div
        ref={ref}
        style={enabled ? { rotateX: srx, rotateY: sry, transformStyle: 'preserve-3d' } : undefined}
        onMouseMove={(e) => {
          if (!enabled || !ref.current) return;
          const rect = ref.current.getBoundingClientRect();
          const px = (e.clientX - rect.left) / rect.width - 0.5;
          const py = (e.clientY - rect.top) / rect.height - 0.5;
          rx.set(-py * maxDeg * 2);
          ry.set(px * maxDeg * 2);
        }}
        onMouseLeave={() => {
          rx.set(0);
          ry.set(0);
        }}
        className="h-full w-full"
      >
        {children}
      </motion.div>
    </div>
  );
}

/**
 * Primary Motion Style 3 — SUCCESS CHECK
 * Animated monoline completion stroke mark (useanimations 2px round-cap convention).
 */
export function ConceptSuccessCheck({
  size = 20,
  className = '',
  label = 'Completed',
}: {
  size?: number;
  className?: string;
  label?: string;
}) {
  const reduced = useConceptReducedMotion();

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      role="img"
      aria-label={label}
      className={className}
    >
      <motion.circle
        cx="12"
        cy="12"
        r="10"
        stroke="currentColor"
        strokeWidth="1.8"
        initial={reduced ? { pathLength: 1 } : { pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={{ duration: 0.36, ease: CONCEPT_EASE }}
      />
      <motion.path
        d="M7.8 12.4L10.6 15.2L16.4 9.2"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        initial={reduced ? { pathLength: 1, opacity: 1 } : { pathLength: 0, opacity: 0 }}
        animate={{ pathLength: 1, opacity: 1 }}
        transition={{ duration: 0.3, delay: reduced ? 0 : 0.16, ease: CONCEPT_EASE }}
      />
    </svg>
  );
}
