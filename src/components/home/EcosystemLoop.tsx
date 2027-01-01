'use client';

import { useState } from 'react';
import Link from 'next/link';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowRight,
  Cpu,
  Recycle,
  RefreshCw,
  ShoppingBag,
  Smartphone,
  Wrench,
} from 'lucide-react';
import { EDITORIAL_EASE, useHydratedReducedMotion } from '@/components/motion/MotionPrimitives';

interface EcosystemStage {
  id: 'buy' | 'sell' | 'recover' | 'repair' | 'reuse';
  index: string;
  label: string;
  tagline: string;
  description: string;
  highlights: string[];
  ctaLabel: string;
  ctaHref: string;
  accent: string;
  icon: typeof ShoppingBag;
}

const STAGES: EcosystemStage[] = [
  {
    id: 'sell',
    index: '01',
    label: 'Sell',
    tagline: 'Retire damaged hardware responsibly',
    description:
      'Individuals and offices submit broken phones, laptops, monitors, or unused modules with photos and fault notes. You receive a preliminary BDT estimate first, then an explicit post-inspection final offer.',
    highlights: ['Private photo storage', 'Unique RPB- tracking code', 'No password collection'],
    ctaLabel: 'Start Buyback',
    ctaHref: '/sell-electronics',
    accent: '#C65B60',
    icon: Smartphone,
  },
  {
    id: 'recover',
    index: '02',
    label: 'Recover',
    tagline: 'Verify ownership before teardown',
    description:
      'Only purchase-verified, accepted devices enter our Dhaka recovery bench. Technicians log serial/IMEI checks internally, test each pulled module separately, and record exact source lineage.',
    highlights: ['Rejected devices never harvested', 'Staff-only inspection logs', 'Traceable source buyback IDs'],
    ctaLabel: 'See Recovery Rules',
    ctaHref: '/how-it-works',
    accent: '#849B83',
    icon: Cpu,
  },
  {
    id: 'buy',
    index: '03',
    label: 'Buy',
    tagline: 'Source honest OEM spare parts',
    description:
      'Browse real pulled displays, RAM, SSDs, batteries, and donor boards with Grade A–E physical ratings separated from functional test status. Order safely in BDT with live atomic stock checks.',
    highlights: ['Separate Grade & Test Status', 'COD & manual MFS verification', 'Server-validated BDT totals'],
    ctaLabel: 'Explore Spare Parts',
    ctaHref: '/parts',
    accent: '#F8F6F2',
    icon: ShoppingBag,
  },
  {
    id: 'repair',
    index: '04',
    label: 'Repair',
    tagline: 'Book lab repairs & equip shops',
    description:
      'Log phone, laptop, or panel faults online with live RPR tracking updates, while partner repair shops source authentic pulled modules and micro-soldering donor boards.',
    highlights: ['Live RPR repair tracking', 'Donor boards disclosed honestly', 'Nationwide courier dispatch'],
    ctaLabel: 'Book a Repair',
    ctaHref: '/repairs',
    accent: '#C65B60',
    icon: Wrench,
  },
  {
    id: 'reuse',
    index: '05',
    label: 'Reuse',
    tagline: 'Keep working silicon in circulation',
    description:
      'Every recovered display, memory module, or charger that powers another repair extends hardware life, lowers e-waste pressure in Dhaka, and feeds demand back into fair buybacks.',
    highlights: ['Closed circular loop', 'Grade E routed to recycling', 'Verified seller listings'],
    ctaLabel: 'Track a Request',
    ctaHref: '/track-request',
    accent: '#849B83',
    icon: RefreshCw,
  },
];

export function EcosystemLoop({ theme = 'dark' }: { theme?: 'light' | 'dark' } = {}) {
  const [activeId, setActiveId] = useState<EcosystemStage['id']>('sell');
  const shouldReduceMotion = useHydratedReducedMotion();
  const isDark = theme === 'dark';
  const active = STAGES.find((s) => s.id === activeId) ?? STAGES[0];
  const ActiveIcon = active.icon;
  const activeIdx = STAGES.findIndex((s) => s.id === active.id);

  return (
    <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12">
      {/* Left: Interactive 5-stage orbital ring */}
      <div className="lg:col-span-5">
        <div className="relative mx-auto flex aspect-square w-full max-w-[320px] items-center justify-center sm:max-w-[360px]">
          {/* Outer blueprint rings */}
          <svg
            viewBox="0 0 360 360"
            className="pointer-events-none absolute inset-0 h-full w-full"
            aria-hidden="true"
          >
            <circle
              cx="180"
              cy="180"
              r="142"
              fill="none"
              stroke={isDark ? 'rgba(248,246,242,0.12)' : 'rgba(23,23,23,0.12)'}
              strokeWidth="1"
            />
            <motion.circle
              cx="180"
              cy="180"
              r="142"
              fill="none"
              stroke={isDark ? 'rgba(198,91,96,0.55)' : 'rgba(168,61,66,0.55)'}
              strokeWidth="1.5"
              strokeDasharray="110 780"
              strokeLinecap="round"
              animate={shouldReduceMotion ? { rotate: 0 } : { rotate: 360 }}
              transition={
                shouldReduceMotion
                  ? { duration: 0 }
                  : { duration: 28, repeat: Infinity, ease: 'linear' }
              }
              style={{ transformOrigin: '180px 180px' }}
            />
            <circle
              cx="180"
              cy="180"
              r="96"
              fill="none"
              stroke={isDark ? 'rgba(132,155,131,0.22)' : 'rgba(52,68,48,0.22)'}
              strokeDasharray="4 6"
              strokeWidth="1"
            />
          </svg>

          {/* Center active hub */}
          <div
            className={`relative z-10 flex h-28 w-28 flex-col items-center justify-center rounded-full border p-3 text-center shadow-2xl sm:h-36 sm:w-36 sm:p-4 ${
              isDark
                ? 'border-[#F8F6F2]/15 bg-[#242323]/90'
                : 'border-[#E5E1D8] bg-white shadow-[0_14px_34px_rgba(23,23,23,0.08)]'
            }`}
          >
            <AnimatePresence mode="wait">
              <motion.div
                key={active.id}
                initial={{ opacity: 0, scale: 0.92 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.92 }}
                transition={{ duration: 0.22, ease: EDITORIAL_EASE }}
                className="flex flex-col items-center"
              >
                <ActiveIcon
                  className="h-5 w-5"
                  style={{
                    color:
                      !isDark && active.accent === '#F8F6F2'
                        ? '#171717'
                        : !isDark && active.accent === '#849B83'
                          ? '#344430'
                          : active.accent,
                  }}
                  aria-hidden="true"
                />
                <span
                  className={`mt-2 font-mono text-[10px] uppercase tracking-[0.14em] ${
                    isDark ? 'text-[#F8F6F2]/50' : 'text-[#77736F]'
                  }`}
                >
                  Stage {active.index}
                </span>
                <span
                  className={`font-serif text-2xl leading-tight ${
                    isDark ? 'text-[#F8F6F2]' : 'text-[#171717]'
                  }`}
                >
                  {active.label}
                </span>
              </motion.div>
            </AnimatePresence>
          </div>

          {/* 5 clickable orbital stage buttons */}
          {STAGES.map((stage, i) => {
            const angleDeg = -90 + i * 72;
            const rad = (angleDeg * Math.PI) / 180;
            const x = 50 + 36.5 * Math.cos(rad);
            const y = 50 + 36.5 * Math.sin(rad);
            const isSelected = stage.id === active.id;
            const Icon = stage.icon;

            return (
              <button
                key={stage.id}
                type="button"
                onClick={() => setActiveId(stage.id)}
                onMouseEnter={() => setActiveId(stage.id)}
                aria-pressed={isSelected}
                style={{ left: `${x}%`, top: `${y}%` }}
                className={`absolute z-20 flex -translate-x-1/2 -translate-y-1/2 items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-medium whitespace-nowrap transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-[#C65B60] sm:gap-1.5 sm:px-3 sm:py-1.5 sm:text-xs ${
                  isSelected
                    ? 'scale-105 border-[#C65B60] bg-[#A83D42] text-white shadow-lg'
                    : isDark
                      ? 'border-[#F8F6F2]/18 bg-[#171717]/95 text-[#F8F6F2]/80 hover:border-[#F8F6F2]/45 hover:text-white'
                      : 'border-[#E5E1D8] bg-white text-[#242323] shadow-sm hover:border-[#A83D42] hover:text-[#A83D42]'
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{stage.label}</span>
              </button>
            );
          })}
        </div>

        <p
          className={`mt-4 flex items-center justify-center gap-2 font-mono text-[10px] uppercase tracking-[0.1em] ${
            isDark ? 'text-[#F8F6F2]/45' : 'text-[#77736F]'
          }`}
        >
          <Recycle className={`h-3.5 w-3.5 ${isDark ? 'text-[#849B83]' : 'text-[#344430]'}`} aria-hidden="true" />
          <span>Select any node to trace the closed loop</span>
        </p>
      </div>

      {/* Right: Stage selector tabs + editorial detail card */}
      <div className="space-y-5 lg:col-span-7">
        <div
          role="tablist"
          aria-label="RePart BD ecosystem stages"
          className="flex flex-wrap gap-1.5"
        >
          {STAGES.map((stage) => {
            const isSelected = stage.id === active.id;
            return (
              <button
                key={stage.id}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => setActiveId(stage.id)}
                className={`relative rounded-full px-3.5 py-1.5 font-mono text-[11px] uppercase tracking-[0.08em] transition-colors ${
                  isSelected
                    ? isDark
                      ? 'text-[#171717]'
                      : 'text-[#F8F6F2]'
                    : isDark
                      ? 'text-[#F8F6F2]/55 hover:text-[#F8F6F2]'
                      : 'text-[#64635E] hover:text-[#171717]'
                }`}
              >
                {isSelected && (
                  <motion.span
                    layoutId="ecosystem-stage-pill"
                    transition={{ duration: 0.25, ease: EDITORIAL_EASE }}
                    className={`absolute inset-0 -z-0 rounded-full ${
                      isDark ? 'bg-[#F8F6F2]' : 'bg-[#171717]'
                    }`}
                  />
                )}
                <span className="relative z-10">
                  {stage.index} {stage.label}
                </span>
              </button>
            );
          })}
        </div>

        <div
          className={`min-h-[268px] rounded-3xl border p-7 sm:p-9 ${
            isDark
              ? 'border-[#F8F6F2]/12 bg-[#242323]/75'
              : 'border-[#E5E1D8] bg-white shadow-[0_10px_30px_rgba(23,23,23,0.05)]'
          }`}
        >
          <AnimatePresence mode="wait">
            <motion.div
              key={active.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.24, ease: EDITORIAL_EASE }}
            >
              <div
                className={`flex items-center justify-between gap-4 border-b pb-4 ${
                  isDark ? 'border-[#F8F6F2]/10' : 'border-[#E5E1D8]'
                }`}
              >
                <span
                  className={`font-mono text-[10.5px] uppercase tracking-[0.12em] ${
                    isDark ? 'text-[#849B83]' : 'text-[#344430]'
                  }`}
                >
                  Step {activeIdx + 1} of {STAGES.length} · {active.tagline}
                </span>
                <span
                  className={`font-mono text-xs ${
                    isDark ? 'text-[#F8F6F2]/40' : 'text-[#77736F]'
                  }`}
                >
                  {active.index}
                </span>
              </div>

              <h3
                className={`mt-5 font-serif text-3xl sm:text-4xl ${
                  isDark ? 'text-[#F8F6F2]' : 'text-[#171717]'
                }`}
              >
                {active.label} —{' '}
                <span className={`italic ${isDark ? 'text-[#C65B60]' : 'text-[#A83D42]'}`}>
                  {active.tagline.toLowerCase()}
                </span>
              </h3>

              <p
                className={`mt-3 max-w-xl text-sm leading-relaxed ${
                  isDark ? 'text-[#F8F6F2]/72' : 'text-[#64635E]'
                }`}
              >
                {active.description}
              </p>

              <ul className="mt-6 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                {active.highlights.map((item) => (
                  <li
                    key={item}
                    className={`rounded-xl border px-3.5 py-2.5 text-[11.5px] ${
                      isDark
                        ? 'border-[#F8F6F2]/10 bg-[#171717]/75 text-[#F8F6F2]/82'
                        : 'border-[#E5E1D8] bg-[#F8F6F2] text-[#242323]'
                    }`}
                  >
                    <span
                      className="mb-1.5 block h-1 w-5 rounded-full"
                      style={{
                        backgroundColor:
                          !isDark && active.accent === '#F8F6F2'
                            ? '#171717'
                            : active.accent,
                      }}
                      aria-hidden="true"
                    />
                    {item}
                  </li>
                ))}
              </ul>

              <div className="mt-7 flex items-center gap-4">
                <Link
                  href={active.ctaHref}
                  className={`inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-xs font-medium transition-colors ${
                    isDark
                      ? 'bg-[#F8F6F2] text-[#171717] hover:bg-[#A83D42] hover:text-white'
                      : 'bg-[#171717] text-[#F8F6F2] hover:bg-[#A83D42] hover:text-white'
                  }`}
                >
                  <span>{active.ctaLabel}</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}
