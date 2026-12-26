'use client';

import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ChevronDown } from 'lucide-react';
import { EDITORIAL_EASE } from '@/components/motion/MotionPrimitives';
import type { FaqEntry } from '@/types/domain';

interface FaqAccordionProps {
  faqs: FaqEntry[];
}

export function FaqAccordion({ faqs }: FaqAccordionProps) {
  const [openId, setOpenId] = useState<string | null>(faqs[0]?.id ?? null);

  if (faqs.length === 0) {
    return (
      <div className="rounded-2xl border border-[#E8E3DC] bg-white p-6 text-sm text-[#77736F]">
        No FAQs published yet. Administrators can publish FAQ entries from the CMS panel.
      </div>
    );
  }

  return (
    <div className="divide-y divide-[#E8E3DC] overflow-hidden rounded-2xl border border-[#E8E3DC] bg-white">
      {faqs.map((faq) => {
        const isOpen = openId === faq.id;
        return (
          <div key={faq.id}>
            <button
              type="button"
              onClick={() => setOpenId(isOpen ? null : faq.id)}
              aria-expanded={isOpen}
              className="flex w-full items-center justify-between gap-4 px-6 py-5 text-left transition-colors hover:bg-[#F8F6F2]/70"
            >
              <div>
                <span className="mb-1 block font-mono text-[10px] uppercase tracking-[0.1em] text-[#A83D42]">
                  {faq.category}
                </span>
                <span className="text-[15px] font-medium text-[#171717]">
                  {faq.question}
                </span>
              </div>
              <ChevronDown
                className={`h-4 w-4 shrink-0 text-[#77736F] transition-transform duration-200 ${
                  isOpen ? 'rotate-180 text-[#A83D42]' : ''
                }`}
                aria-hidden="true"
              />
            </button>
            <AnimatePresence initial={false}>
              {isOpen && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.24, ease: EDITORIAL_EASE }}
                  className="overflow-hidden"
                >
                  <div className="px-6 pb-5 text-sm leading-relaxed text-[#77736F]">
                    {faq.answer}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        );
      })}
    </div>
  );
}
