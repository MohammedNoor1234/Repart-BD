'use client';

import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight } from 'lucide-react';
import {
  CONCEPT_EASE,
  ConceptRailDivider,
  ConceptSuccessCheck,
  ConceptTextReveal,
} from '@/components/concept/motion/ConceptMotion';

const BUY_STEPS = [
  {
    step: '01',
    title: 'Discover',
    body: 'Browse verified device categories and recovered modules without creating an account.',
  },
  {
    step: '02',
    title: 'Compare',
    body: 'Inspect disclosed grades, compatibility details, and honest defect notes side by side.',
  },
  {
    step: '03',
    title: 'Choose',
    body: 'Select the right condition grade and warranty tier for your repair or daily build.',
  },
  {
    step: '04',
    title: 'Receive',
    body: 'Packed for safe transit with clear tracking updates from dispatch through handover.',
  },
];

const SELL_STEPS = [
  {
    step: '01',
    title: 'Submit Device',
    body: 'Share device model, known faults, and optional photos to receive a tracking reference.',
  },
  {
    step: '02',
    title: 'Receive',
    body: 'Coordinate Dhaka pickup, Mirpur-10 hub drop-off, or courier arrival safely logged.',
  },
  {
    step: '03',
    title: 'Inspect',
    body: 'Technicians test each functional module separately from cosmetic wear on the bench.',
  },
  {
    step: '04',
    title: 'Final Offer',
    body: 'Review the transparent post-inspection offer — nothing is harvested without consent.',
  },
  {
    step: '05',
    title: 'Payment',
    body: 'Accept for verified payout, or decline and arrange safe return of your original unit.',
  },
];

export function ConceptHowItWorks() {
  const [track, setTrack] = useState<'buy' | 'sell'>('sell');
  const [previewedStep, setPreviewedStep] = useState<string | null>(null);
  const steps = track === 'buy' ? BUY_STEPS : SELL_STEPS;

  return (
    <section
      id="process"
      className="border-b border-[var(--c-border)] bg-[var(--c-bg-alt)] py-24 sm:py-28 lg:py-32"
    >
      <div className="concept-shell px-5 sm:px-7 lg:px-10">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <ConceptTextReveal>
            <p className="font-c-mono text-[11px] uppercase tracking-[0.14em] text-[var(--c-accent-sage-ink)]">
              How RePart Works · 03
            </p>
            <h2 className="font-c-serif mt-3 text-[clamp(32px,4.2vw,48px)] font-normal leading-[1.05] tracking-[-0.025em] text-[var(--c-ink)]">
              Clarity from first step to handover
            </h2>
          </ConceptTextReveal>

          {/* Silky damped-spring segmented toggle */}
          <div
            role="tablist"
            aria-label="Customer journey track"
            className="inline-flex w-fit rounded-full border border-[var(--c-border)] bg-[var(--c-bg)] p-1"
          >
            {(['buy', 'sell'] as const).map((key) => {
              const active = track === key;
              return (
                <motion.button
                  key={key}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  whileTap={{ scale: 0.96 }}
                  onClick={() => {
                    setTrack(key);
                    setPreviewedStep(null);
                  }}
                  className={`relative rounded-full px-5 py-2 text-[12.5px] font-medium transition-colors duration-250 ${
                    active
                      ? 'text-[var(--c-cta-ink)]'
                      : 'text-[var(--c-muted)] hover:text-[var(--c-ink)]'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="concept-process-pill"
                      transition={{ type: 'spring', stiffness: 280, damping: 28, mass: 0.9 }}
                      className="absolute inset-0 rounded-full bg-[var(--c-cta-bg)] shadow-sm"
                    />
                  )}
                  <span className="relative z-10">{key === 'buy' ? 'Buying' : 'Selling'}</span>
                </motion.button>
              );
            })}
          </div>
        </div>

        <ConceptRailDivider className="mt-12" />

        {/* Fixed min-height keeps section stable during smooth slide-swap */}
        <div className="mt-10 min-h-[210px]">
          <AnimatePresence mode="wait">
            <motion.div
              key={track}
              initial={{ opacity: 0, x: track === 'buy' ? -18 : 18 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: track === 'buy' ? 18 : -18 }}
              transition={{ duration: 0.28, ease: CONCEPT_EASE }}
              className={`grid grid-cols-1 gap-x-6 gap-y-10 md:grid-cols-2 ${
                track === 'buy' ? 'lg:grid-cols-4' : 'lg:grid-cols-5'
              }`}
            >
              {steps.map((item, idx) => {
                const isSelected = previewedStep === `${track}-${item.step}`;
                return (
                  <button
                    key={`${track}-${item.step}`}
                    type="button"
                    onClick={() => setPreviewedStep(`${track}-${item.step}`)}
                    className="group relative text-left"
                  >
                    <div className="flex items-center gap-3">
                      <span
                        className={`font-c-mono inline-flex h-8 w-8 items-center justify-center rounded-full border text-[11px] font-medium transition-colors duration-150 ${
                          isSelected
                            ? 'border-[#A5B49D] bg-[var(--c-accent-sage-soft)] text-[var(--c-accent-sage-ink)]'
                            : 'border-[var(--c-border)] bg-[var(--c-bg)] text-[var(--c-ink)] group-hover:border-[var(--c-border-strong)]'
                        }`}
                      >
                        {item.step}
                      </span>
                      {idx < steps.length - 1 && (
                        <ArrowRight
                          aria-hidden="true"
                          className="hidden h-3.5 w-3.5 text-[var(--c-muted)]/60 lg:block"
                        />
                      )}
                    </div>

                    <h3 className="mt-4 text-[16.5px] font-medium tracking-[-0.018em] text-[var(--c-ink)]">
                      {item.title}
                    </h3>
                    <p className="mt-1.5 text-[13px] leading-[1.6] text-[var(--c-muted)]">
                      {item.body}
                    </p>

                    {isSelected && (
                      <div className="mt-4 inline-flex items-center gap-2 text-[12px] font-medium text-[var(--c-accent-sage-ink)]">
                        <ConceptSuccessCheck size={16} label="Step preview selected" />
                        <span>Stage highlighted</span>
                      </div>
                    )}
                  </button>
                );
              })}
            </motion.div>
          </AnimatePresence>
        </div>

        <p className="mt-10 font-c-mono text-[11px] text-[var(--c-muted)]">
          Concept preview only — selecting a stage does not submit an order, quote, or payment.
        </p>
      </div>
    </section>
  );
}
