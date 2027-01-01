'use client';

import { useRef } from 'react';
import { useScroll } from 'framer-motion';
import {
  ConceptRailDivider,
  ConceptScrollWord,
  ConceptTextReveal,
} from '@/components/concept/motion/ConceptMotion';

const QUOTE_WORDS: { text: string; accent?: boolean }[] = [
  { text: 'Most' },
  { text: 'retired' },
  { text: 'electronics' },
  { text: 'are' },
  { text: 'not' },
  { text: 'waste.' },
  { text: 'They' },
  { text: 'are' },
  { text: 'working', accent: true },
  { text: 'displays,', accent: true },
  { text: 'calibrated' },
  { text: 'memory,' },
  { text: 'clean' },
  { text: 'chassis,' },
  { text: 'and' },
  { text: 'serviceable' },
  { text: 'boards' },
  { text: 'waiting' },
  { text: 'for' },
  { text: 'someone' },
  { text: 'who' },
  { text: 'needs' },
  { text: 'them' },
  { text: 'next.' },
];

export function ConceptStatement() {
  const ref = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ['start 0.85', 'end 0.45'],
  });

  return (
    <section
      ref={ref}
      id="about"
      className="border-b border-[var(--c-border)] bg-[var(--c-bg-alt)] py-24 sm:py-32 lg:py-36"
    >
      <div className="concept-shell px-5 sm:px-7 lg:px-10">
        <ConceptTextReveal>
          <p className="font-c-mono text-[11px] uppercase tracking-[0.14em] text-[var(--c-accent-sage-ink)]">
            Philosophy · 01
          </p>
        </ConceptTextReveal>

        <h2 className="font-c-serif mt-5 max-w-5xl text-[clamp(28px,4vw,48px)] font-normal leading-[1.13] tracking-[-0.02em]">
          {QUOTE_WORDS.map((item, idx) => {
            const start = (idx / QUOTE_WORDS.length) * 0.85;
            const end = start + 0.14;
            return (
              <ConceptScrollWord
                key={`${item.text}-${idx}`}
                word={item.text}
                accent={item.accent}
                progress={scrollYProgress}
                start={start}
                end={end}
              />
            );
          })}
        </h2>

        <ConceptRailDivider className="mt-12" />

        <ConceptTextReveal delay={0.1}>
          <div className="mt-8 grid grid-cols-1 gap-8 text-[13.5px] leading-[1.68] text-[var(--c-muted)] md:grid-cols-2">
            <p>
              RePart BD exists to bring quiet discipline to how technology moves through its second
              life — pairing careful inspection with honest disclosure so buyers know exactly what
              they are holding.
            </p>
            <p>
              Nothing enters our marketplace without a clear record of how it was sourced, tested,
              and graded. Where a defect exists, it is written plainly. Where a component belongs in
              recycling, it never pretends to be resale stock.
            </p>
          </div>
        </ConceptTextReveal>
      </div>
    </section>
  );
}
