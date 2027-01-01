'use client';

import { useState } from 'react';
import Image from 'next/image';
import { AnimatePresence, motion } from 'framer-motion';
import { BatteryCharging, CheckCircle2, ClipboardCheck, Layers, ShieldCheck } from 'lucide-react';
import { useConceptTheme } from '@/components/concept/ConceptThemeProvider';
import {
  CONCEPT_EASE,
  ConceptSuccessCheck,
  ConceptTextReveal,
} from '@/components/concept/motion/ConceptMotion';

type ConsoleTab = 'overview' | 'battery' | 'testing' | 'grading';

const TAB_ITEMS: { key: ConsoleTab; label: string; icon: typeof ClipboardCheck }[] = [
  { key: 'overview', label: 'Overview', icon: ClipboardCheck },
  { key: 'battery', label: 'Battery', icon: BatteryCharging },
  { key: 'testing', label: 'Functional', icon: ShieldCheck },
  { key: 'grading', label: 'Grading A–E', icon: Layers },
];

const GRADE_ROWS = [
  { grade: 'A', label: 'Tested Working', bar: 92, tone: '#A5B49D', note: 'Primary resale tier' },
  { grade: 'B', label: 'Working, Disclosed Wear', bar: 76, tone: '#B8C1B1', note: 'Minor note listed' },
  { grade: 'C', label: 'Untested As-Is', bar: 52, tone: '#9A978E', note: 'Explicitly marked' },
  { grade: 'D', label: 'Faulty / Donor', bar: 34, tone: '#C66A6F', note: 'Skilled repairers' },
  { grade: 'E', label: 'Recycling Only', bar: 18, tone: '#A83D42', note: 'Excluded from shop' },
];

/**
 * Reference 3 inspired diagnostic console interface with:
 *  - Smooth spring-sliding active pill on sidebar tabs (layoutId)
 *  - Smooth horizontal slide-fade transition between options (AnimatePresence mode="wait")
 *  - STRICTLY IDENTICAL fixed height (sm:h-[360px]) across every option — zero layout jump!
 */
export function ConceptInspection() {
  const { theme } = useConceptTheme();
  const [activeTab, setActiveTab] = useState<ConsoleTab>('overview');
  const benchImage =
    theme === 'dark' ? '/concept/lab-inspection-dark.jpg' : '/concept/lab-inspection.jpg';

  return (
    <section
      id="inspection"
      className="border-b border-[var(--c-border)] bg-[var(--c-bg)] py-24 sm:py-28 lg:py-32"
    >
      <div className="concept-shell px-5 sm:px-7 lg:px-10">
        <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12 lg:gap-10">
          {/* Left editorial photography + narrative */}
          <div className="space-y-6 lg:col-span-5">
            <ConceptTextReveal>
              <p className="font-c-mono text-[11px] uppercase tracking-[0.14em] text-[var(--c-accent-red)]">
                Inspection &amp; Trust · 04
              </p>
              <h2 className="font-c-serif mt-3 text-[clamp(30px,3.8vw,46px)] font-normal leading-[1.06] tracking-[-0.025em] text-[var(--c-ink)]">
                Proof before price, <em className="italic">every</em> time
              </h2>
              <p className="mt-3 text-[13.5px] leading-[1.65] text-[var(--c-muted)]">
                Cosmetic grade and functional testing are recorded independently. You see what
                passed, what shows wear, and what was held back from the marketplace.
              </p>
            </ConceptTextReveal>

            {/* Attio-style crisp 1px edge-to-edge media frame (zero chunky mat border) */}
            <div className="relative aspect-[4/3] w-full overflow-hidden rounded-[14px] border border-[var(--c-border)] bg-[var(--c-surface)]">
              <Image
                src={benchImage}
                alt="Technician hands using precision tweezers and a diagnostic probe on a dark laptop logic board at a clean modern bench"
                fill
                sizes="(max-width: 1024px) 100vw, 520px"
                className="object-cover transition-opacity duration-300"
              />
            </div>
          </div>

          {/* Right: Uniform fixed-size rounded diagnostic console */}
          <div className="lg:col-span-7">
            <div
              style={{ boxShadow: 'var(--c-shadow-float)' }}
              className="overflow-hidden rounded-[26px] border border-[var(--c-border)] bg-[var(--c-surface)]"
            >
              {/* Top chrome */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--c-border)] px-5 py-4 sm:px-6">
                <div>
                  <p className="text-[14px] font-semibold tracking-[-0.015em] text-[var(--c-ink)]">
                    Diagnostic Bench Sheet
                  </p>
                  <p className="font-c-mono text-[10.5px] text-[var(--c-muted)]">
                    Illustrative specimen · Not customer data
                  </p>
                </div>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[#A5B49D]/45 bg-[var(--c-accent-sage-soft)] px-3 py-1 font-c-mono text-[10px] uppercase tracking-[0.08em] text-[var(--c-accent-sage-ink)]">
                  <ConceptSuccessCheck size={14} label="Specimen passed check" />
                  <span>Schema Verified</span>
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-12">
                {/* Sliding pill sidebar */}
                <div
                  role="tablist"
                  aria-label="Diagnostic inspection tabs"
                  className="flex gap-1.5 overflow-x-auto border-b border-[var(--c-border)] bg-[var(--c-surface-elevated)] p-3 sm:col-span-4 sm:h-[360px] sm:flex-col sm:border-b-0 sm:border-r sm:p-4"
                >
                  {TAB_ITEMS.map((item) => {
                    const Icon = item.icon;
                    const active = activeTab === item.key;
                    return (
                      <button
                        key={item.key}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => setActiveTab(item.key)}
                        className={`relative inline-flex shrink-0 items-center gap-2.5 whitespace-nowrap rounded-xl px-3.5 py-2.5 text-left text-[12.5px] font-medium transition-colors duration-150 ${
                          active
                            ? 'text-[var(--c-cta-ink)]'
                            : 'text-[var(--c-muted)] hover:text-[var(--c-ink)]'
                        }`}
                      >
                        {active && (
                          <motion.span
                            layoutId="concept-inspect-active"
                            transition={{ type: 'spring', stiffness: 300, damping: 28, mass: 0.85 }}
                            className="absolute inset-0 rounded-xl bg-[var(--c-cta-bg)] shadow-xs"
                          />
                        )}
                        <Icon className="relative z-10 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span className="relative z-10">{item.label}</span>
                      </button>
                    );
                  })}
                </div>

                {/* STRICTLY UNIFORM FIXED HEIGHT CONTENT PANEL across all 4 options */}
                <div className="flex min-h-[330px] flex-col justify-center overflow-hidden p-5 sm:col-span-8 sm:h-[360px] sm:p-6">
                  <AnimatePresence mode="wait">
                    <motion.div
                      key={activeTab}
                      initial={{ opacity: 0, x: 16 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: -14 }}
                      transition={{ duration: 0.24, ease: CONCEPT_EASE }}
                      className="flex h-full flex-col justify-center"
                    >
                      {activeTab === 'overview' && (
                        <div className="space-y-5">
                          <div className="grid grid-cols-2 gap-3">
                            <div className="rounded-2xl border border-[var(--c-border)] bg-[var(--c-bg)] p-4">
                              <span className="font-c-mono text-[10px] uppercase text-[var(--c-muted)]">
                                Checkpoints
                              </span>
                              <p className="mt-1 font-c-mono text-[22px] font-semibold tracking-tight text-[var(--c-ink)]">
                                6 Areas
                              </p>
                              <p className="mt-0.5 text-[11.5px] text-[var(--c-accent-sage-ink)]">
                                Separated by function
                              </p>
                            </div>
                            <div className="rounded-2xl border border-[var(--c-border)] bg-[var(--c-bg)] p-4">
                              <span className="font-c-mono text-[10px] uppercase text-[var(--c-muted)]">
                                Grade Scale
                              </span>
                              <p className="mt-1 font-c-mono text-[22px] font-semibold tracking-tight text-[var(--c-ink)]">
                                A – E
                              </p>
                              <p className="mt-0.5 text-[11.5px] text-[var(--c-accent-red)]">
                                Grade E never resold
                              </p>
                            </div>
                          </div>

                          <div className="space-y-2.5 border-t border-[var(--c-border)] pt-4">
                            {[
                              'Device cosmetic condition logged separately from function',
                              'Battery cycle & charging stability disclosed plainly',
                              'Ports, audio, display & board checks verified before pricing',
                              'Component provenance stays linked to its intake record',
                            ].map((line) => (
                              <div
                                key={line}
                                className="flex items-start gap-2.5 text-[13px] text-[var(--c-ink-secondary)]"
                              >
                                <CheckCircle2
                                  className="mt-0.5 h-4 w-4 shrink-0 text-[var(--c-accent-sage)]"
                                  aria-hidden="true"
                                />
                                <span>{line}</span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {activeTab === 'battery' && (
                        <div className="space-y-4">
                          <h3 className="text-[16px] font-semibold text-[var(--c-ink)]">
                            Battery &amp; Power Assessment
                          </h3>
                          <p className="text-[13.5px] leading-relaxed text-[var(--c-muted)]">
                            Every rechargeable device is reviewed for charge intake, swelling
                            safety, and sustained discharge before any resale grade is assigned.
                          </p>
                          <div className="space-y-3 rounded-2xl border border-[var(--c-border)] bg-[var(--c-bg)] p-4 text-[13px]">
                            <div className="flex justify-between gap-2">
                              <span className="text-[var(--c-muted)]">Physical safety inspection</span>
                              <span className="font-c-mono text-[var(--c-accent-sage-ink)]">
                                Required
                              </span>
                            </div>
                            <div className="flex justify-between gap-2">
                              <span className="text-[var(--c-muted)]">Courier handling note</span>
                              <span className="font-c-mono text-[var(--c-ink)]">
                                Ground-only lithium
                              </span>
                            </div>
                            <div className="flex justify-between gap-2">
                              <span className="text-[var(--c-muted)]">Swollen cells</span>
                              <span className="font-c-mono text-[var(--c-accent-red)]">
                                Blocked from resale
                              </span>
                            </div>
                          </div>
                        </div>
                      )}

                      {activeTab === 'testing' && (
                        <div className="space-y-3">
                          <h3 className="text-[16px] font-semibold text-[var(--c-ink)]">
                            Functional Bench Checklist
                          </h3>
                          {[
                            { label: 'Display & Touch / Dead Pixels', status: 'Separate note' },
                            { label: 'Thermals & Fan Acoustics', status: 'Bench verified' },
                            { label: 'USB-C / HDMI / Charging Ports', status: 'Continuity tested' },
                            { label: 'Audio, Mic & Camera Modules', status: 'Signal checked' },
                            { label: 'Storage & Memory Stability', status: 'Logged per unit' },
                          ].map((row) => (
                            <div
                              key={row.label}
                              className="flex items-center justify-between gap-3 rounded-xl border border-[var(--c-border)] bg-[var(--c-bg)] px-4 py-2.5 text-[12.5px]"
                            >
                              <span className="text-[var(--c-ink)]">{row.label}</span>
                              <span className="shrink-0 font-c-mono text-[10.5px] text-[var(--c-accent-sage-ink)]">
                                {row.status}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}

                      {activeTab === 'grading' && (
                        <div className="space-y-3.5">
                          <div className="flex items-center justify-between">
                            <h3 className="text-[16px] font-semibold text-[var(--c-ink)]">
                              Grading Spectrum (Illustrative)
                            </h3>
                            <span className="font-c-mono text-[10px] text-[var(--c-muted)]">
                              Resale eligibility
                            </span>
                          </div>
                          <div className="space-y-3">
                            {GRADE_ROWS.map((row, idx) => (
                              <div key={row.grade} className="space-y-1">
                                <div className="flex items-center justify-between text-[12px]">
                                  <span className="font-medium text-[var(--c-ink)]">
                                    Grade {row.grade} · {row.label}
                                  </span>
                                  <span className="font-c-mono text-[10.5px] text-[var(--c-muted)]">
                                    {row.note}
                                  </span>
                                </div>
                                <div className="h-2.5 overflow-hidden rounded-full bg-[var(--c-bg)]">
                                  <motion.div
                                    initial={{ width: 0 }}
                                    animate={{ width: `${row.bar}%` }}
                                    transition={{
                                      duration: 0.45,
                                      delay: idx * 0.05,
                                      ease: CONCEPT_EASE,
                                    }}
                                    className="h-full rounded-full"
                                    style={{ backgroundColor: row.tone }}
                                  />
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </motion.div>
                  </AnimatePresence>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
