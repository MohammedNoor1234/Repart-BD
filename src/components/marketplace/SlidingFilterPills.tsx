'use client';

import Link from 'next/link';
import { motion } from 'framer-motion';
import { CONCEPT_EASE } from '@/components/concept/motion/ConceptMotion';

export interface SlidingPillLink {
  key: string;
  label: string;
  href: string;
  active: boolean;
  tone?: 'dark' | 'red';
}

/**
 * Reusable sliding active-pill navigation strip matching the homepage explorer motion.
 */
export function SlidingFilterPills({
  items,
  layoutId,
  ariaLabel,
}: {
  items: SlidingPillLink[];
  layoutId: string;
  ariaLabel: string;
}) {
  return (
    <nav aria-label={ariaLabel} className="flex flex-wrap items-center gap-1.5">
      {items.map((item) => (
        <Link
          key={item.key}
          href={item.href}
          data-sliding-pill="true"
          data-active={item.active ? 'true' : undefined}
          data-tone={item.tone ?? 'dark'}
          className={`relative inline-flex items-center rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors duration-150 ${
            item.active
              ? 'border-transparent text-[#F8F6F2]'
              : 'border-[#E8E3DC] bg-white text-[#77736F] hover:border-[#171717]/35 hover:text-[#171717]'
          }`}
        >
          {item.active && (
            <motion.span
              layoutId={layoutId}
              transition={{ type: 'spring', stiffness: 320, damping: 30, mass: 0.8 }}
              className={`absolute inset-0 z-0 rounded-full ${
                item.tone === 'red' ? 'bg-[#A83D42]' : 'bg-[#171717]'
              }`}
            />
          )}
          <span className="relative z-10">{item.label}</span>
        </Link>
      ))}
    </nav>
  );
}

/**
 * Subtle section crossfade/fade-up helper for tab transitions.
 */
export function TabContentTransition({
  transitionKey,
  children,
}: {
  transitionKey: string;
  children: React.ReactNode;
}) {
  return (
    <motion.div
      key={transitionKey}
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2, ease: CONCEPT_EASE }}
    >
      {children}
    </motion.div>
  );
}
