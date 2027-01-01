import type { Metadata } from 'next';
import { FaqAccordion } from '@/components/home/FaqAccordion';
import { getHomepageData } from '@/lib/data/repository';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Frequently Asked Questions',
  description: 'Answers about selling broken electronics, grading standards, privacy, and BDT orders.',
};

export default async function FaqPage() {
  const { faqs } = await getHomepageData();
  return (
    <div className="min-h-[75vh] bg-[#F8F6F2] py-14">
      <div className="mx-auto max-w-[1384px] px-5 sm:px-7 lg:px-10">
        <span className="font-mono text-[10.5px] uppercase tracking-[0.12em] text-[#A83D42]">
          Support &amp; Clarity
        </span>
        <h1 className="mt-2 font-serif text-4xl tracking-[-0.02em] text-[#171717] sm:text-5xl">
          Frequently asked <span className="italic">questions</span>
        </h1>
        <div className="mt-8">
          <FaqAccordion faqs={faqs} />
        </div>
      </div>
    </div>
  );
}
