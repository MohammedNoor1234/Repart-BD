'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { ConceptSuccessCheck, ConceptTextReveal } from '@/components/concept/motion/ConceptMotion';

export function ConceptFinalCta() {
  const [acknowledged, setAcknowledged] = useState(false);

  return (
    <section
      id="final-cta"
      className="concept-arch-grid relative overflow-hidden border-b border-white/[0.08] bg-[#171717] py-24 text-[#F6F4EF] sm:py-28 lg:py-36"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-[280px]"
        style={{
          background:
            'radial-gradient(ellipse 60% 65% at 50% 100%, rgba(168, 61, 66, 0.24), transparent 72%)',
        }}
      />

      <div className="concept-shell relative px-5 text-center sm:px-7 lg:px-10">
        <ConceptTextReveal>
          <p className="font-c-mono text-[11px] uppercase tracking-[0.14em] text-[#A5B49D]">
            Next Chapter
          </p>
          <h2 className="font-c-serif mt-5 text-[clamp(38px,5.6vw,74px)] font-normal leading-[1.02] tracking-[-0.03em] text-[#F6F4EF]">
            Give technology a <em className="italic text-[#D0666B]">second</em> life.
          </h2>
          <p className="mx-auto mt-5 max-w-lg text-[14.5px] leading-[1.6] text-[#F6F4EF]/65">
            This isolated /concept page previews the proposed direction for RePart BD. Your live
            storefront, dashboard, and buyback intake remain untouched.
          </p>

          <div className="mt-10 flex flex-wrap items-center justify-center gap-3">
            <Link
              href="/parts"
              className="inline-flex items-center gap-2 rounded-full bg-[#F6F4EF] px-7 py-3.5 text-[14px] font-medium text-[#171717] transition-colors hover:bg-[#A83D42] hover:text-white"
            >
              <span>Explore Devices</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            <Link
              href="/sell-electronics"
              className="inline-flex items-center gap-2 rounded-full border border-white/22 bg-transparent px-7 py-3.5 text-[14px] font-medium text-[#F6F4EF] transition-colors hover:border-[#A5B49D] hover:text-[#A5B49D]"
            >
              <span>Sell Your Device</span>
            </Link>
          </div>

          <div className="mt-10 flex flex-col items-center justify-center gap-3">
            {!acknowledged ? (
              <button
                type="button"
                onClick={() => setAcknowledged(true)}
                className="font-c-mono text-[11px] text-[#F6F4EF]/52 underline decoration-white/20 underline-offset-4 transition-colors hover:text-[#A5B49D]"
              >
                Mark concept preview as reviewed (local feedback demo)
              </button>
            ) : (
              <div className="inline-flex items-center gap-2 rounded-full border border-[#A5B49D]/40 bg-[#A5B49D]/12 px-4 py-2 text-[12.5px] text-[#A5B49D]">
                <ConceptSuccessCheck size={18} label="Concept reviewed locally" />
                <span>Marked reviewed locally — no server data sent.</span>
              </div>
            )}
          </div>
        </ConceptTextReveal>
      </div>
    </section>
  );
}
