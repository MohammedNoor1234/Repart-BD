import { Leaf } from 'lucide-react';
import { ConceptTextReveal } from '@/components/concept/motion/ConceptMotion';

const REUSE_TIERS = [
  {
    index: '01',
    title: 'Direct reuse first',
    body: 'Complete devices that pass functional testing stay whole — extending their working life without unnecessary teardown.',
  },
  {
    index: '02',
    title: 'Component recovery second',
    body: 'When a chassis or motherboard fails, healthy displays, RAM, SSDs, hinges, and cameras are carefully recovered for repairers.',
  },
  {
    index: '03',
    title: 'Responsible recycling last',
    body: 'Unsafe cells and non-recoverable boards are isolated from the marketplace under Grade E handling rules.',
  },
];

export function ConceptSustainability() {
  return (
    <section
      id="sustainability"
      className="border-b border-[var(--c-sust-border)] bg-[var(--c-sust-bg)] py-24 sm:py-28 lg:py-32"
    >
      <div className="concept-shell px-5 sm:px-7 lg:px-10">
        <div className="grid grid-cols-1 gap-12 lg:grid-cols-12">
          <ConceptTextReveal className="lg:col-span-5">
            <span className="inline-flex items-center gap-2 font-c-mono text-[11px] uppercase tracking-[0.14em] text-[var(--c-accent-sage-ink)]">
              <Leaf className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Sustainability · 05</span>
            </span>
            <h2 className="font-c-serif mt-4 text-[clamp(30px,4vw,48px)] font-normal leading-[1.06] tracking-[-0.025em] text-[var(--c-ink)]">
              The greenest part is the one already{' '}
              <em className="italic text-[var(--c-accent-sage-ink)]">built</em>.
            </h2>
            <p className="mt-4 text-[13.5px] leading-[1.65] text-[var(--c-ink-secondary)]">
              Every manufactured screen, memory module, and aluminum frame carries real energy and
              materials. Repair and reuse delay premature replacement — without inflating claims or
              displaying unsupported environmental counters.
            </p>
          </ConceptTextReveal>

          <div className="grid grid-cols-1 divide-y divide-[var(--c-sust-border)] border-y border-[var(--c-sust-border)] lg:col-span-7">
            {REUSE_TIERS.map((tier, idx) => (
              <ConceptTextReveal
                key={tier.index}
                delay={idx * 0.06}
                className="flex flex-col gap-3 py-7 sm:flex-row sm:items-baseline sm:gap-8"
              >
                <span className="font-c-mono text-[12px] font-medium text-[var(--c-accent-sage-ink)]">
                  {tier.index}
                </span>
                <div>
                  <h3 className="text-[20px] font-medium tracking-[-0.02em] text-[var(--c-ink)]">
                    {tier.title}
                  </h3>
                  <p className="mt-1.5 max-w-lg text-[14px] leading-[1.6] text-[var(--c-muted)]">
                    {tier.body}
                  </p>
                </div>
              </ConceptTextReveal>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
