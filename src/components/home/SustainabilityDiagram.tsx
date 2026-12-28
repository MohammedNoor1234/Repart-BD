'use client';

import { motion } from 'framer-motion';
import { ArrowDownRight, CheckCircle2, Cpu, Recycle, ShieldCheck } from 'lucide-react';
import { EDITORIAL_EASE, useHydratedReducedMotion } from '@/components/motion/MotionPrimitives';

const STREAMS = [
  {
    badge: 'Grades A – C',
    title: 'Tested Reusable Modules',
    body: 'Displays, RAM, SSDs, batteries, and power adapters bench-tested and listed with honest defect notes and warranty windows.',
    destination: 'Direct Marketplace Resale',
    barWidth: '100%',
    tone: 'bg-[#849B83]',
    textTone: 'text-[#2F4430]',
    borderTone: 'border-[#849B83]/35',
    bgTone: 'bg-[#849B83]/10',
    icon: CheckCircle2,
  },
  {
    badge: 'Grade D',
    title: 'Donor & Micro-Soldering Boards',
    body: 'Non-working logic boards and sub-assemblies explicitly marked Faulty/Donor so skilled technicians harvest ICs, ports, and connectors.',
    destination: 'Repair-Shop Recovery Stream',
    barWidth: '68%',
    tone: 'bg-[#C65B60]',
    textTone: 'text-[#8E2F34]',
    borderTone: 'border-[#C65B60]/35',
    bgTone: 'bg-[#A83D42]/[0.05]',
    icon: Cpu,
  },
  {
    badge: 'Grade E',
    title: 'Recycling Only Stream',
    body: 'Damaged, unsafe, or non-viable hardware is blocked from marketplace publishing and routed strictly to responsible e-waste handling.',
    destination: 'Blocked from Resale',
    barWidth: '34%',
    tone: 'bg-[#242323]',
    textTone: 'text-[#242323]',
    borderTone: 'border-[#E8E3DC]',
    bgTone: 'bg-[#F8F6F2]',
    icon: Recycle,
  },
];

export function SustainabilityDiagram() {
  const shouldReduceMotion = useHydratedReducedMotion();

  return (
    <div className="rounded-3xl border border-[#E8E3DC] bg-[#F8F6F2]/75 p-6 sm:p-8">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E8E3DC] pb-4">
        <div>
          <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#2F4430]">
            Component Disposition Flow
          </span>
          <h3 className="mt-1 font-serif text-2xl text-[#171717]">
            How one retired device avoids landfill
          </h3>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-[#849B83]/40 bg-white px-3 py-1 font-mono text-[10px] font-medium text-[#2F4430]">
          <ShieldCheck className="h-3 w-3 text-[#849B83]" aria-hidden="true" />
          Qualitative flow · No fake tonnage
        </span>
      </div>

      <div className="mt-6 space-y-4">
        {STREAMS.map((stream, i) => {
          const Icon = stream.icon;
          return (
            <motion.div
              key={stream.badge}
              initial={{ opacity: 0, x: -12 }}
              animate={shouldReduceMotion ? { opacity: 1, x: 0 } : undefined}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true, amount: 'some' }}
              transition={
                shouldReduceMotion
                  ? { duration: 0 }
                  : { duration: 0.5, delay: i * 0.08, ease: EDITORIAL_EASE }
              }
              className={`rounded-2xl border ${stream.borderTone} ${stream.bgTone} p-4 sm:p-5`}
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-white/80 bg-white shadow-2xs">
                    <Icon className={`h-4 w-4 ${stream.textTone}`} aria-hidden="true" />
                  </div>
                  <div>
                    <span className={`font-mono text-[10px] font-semibold uppercase tracking-[0.1em] ${stream.textTone}`}>
                      {stream.badge}
                    </span>
                    <h4 className="mt-0.5 text-sm font-semibold text-[#171717]">{stream.title}</h4>
                    <p className="mt-1 max-w-md text-xs leading-relaxed text-[#77736F]">
                      {stream.body}
                    </p>
                  </div>
                </div>
                <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-white px-2.5 py-1 font-mono text-[10px] font-medium text-[#171717] shadow-2xs">
                  <ArrowDownRight className="h-3 w-3 text-[#849B83]" aria-hidden="true" />
                  {stream.destination}
                </span>
              </div>

              <div className="mt-4 h-1.5 w-full overflow-hidden rounded-full bg-white/85">
                <motion.div
                  initial={{ scaleX: 0 }}
                  animate={shouldReduceMotion ? { scaleX: 1 } : undefined}
                  whileInView={{ scaleX: 1 }}
                  viewport={{ once: true, amount: 'some' }}
                  transition={
                    shouldReduceMotion
                      ? { duration: 0 }
                      : { duration: 0.75, delay: 0.15 + i * 0.1, ease: EDITORIAL_EASE }
                  }
                  style={{ width: stream.barWidth, transformOrigin: 'left center' }}
                  className={`h-full rounded-full ${stream.tone}`}
                />
              </div>
            </motion.div>
          );
        })}
      </div>

      <p className="mt-4 text-[11px] leading-relaxed text-[#77736F]">
        Bar widths illustrate priority order (reuse first, donor recovery second, responsible recycling last) rather than claimed company recycling tonnage.
      </p>
    </div>
  );
}
