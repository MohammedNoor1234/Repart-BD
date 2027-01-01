import type { ReactNode } from 'react';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';

interface InfoPageTemplateProps {
  eyebrow: string;
  title: string;
  subtitle: string;
  sections: { heading: string; body: string }[];
  footerNote?: ReactNode;
}

export function InfoPageTemplate({
  eyebrow,
  title,
  subtitle,
  sections,
  footerNote,
}: InfoPageTemplateProps) {
  return (
    <div className="min-h-[75vh] bg-[#F8F6F2] py-12 sm:py-16">
      <div className="mx-auto max-w-[1384px] px-5 sm:px-7 lg:px-10">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#77736F] transition-colors hover:text-[#171717]"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Back to Home</span>
        </Link>

        <article className="mt-6 max-w-4xl rounded-3xl border border-[#E8E3DC] bg-white p-7 sm:p-10 lg:p-12">
          <span className="font-mono text-[10.5px] uppercase tracking-[0.12em] text-[#A83D42]">
            {eyebrow}
          </span>
          <h1 className="mt-2 font-serif text-4xl tracking-[-0.02em] text-[#171717] sm:text-5xl">
            {title}
          </h1>
          <p className="mt-2.5 max-w-2xl text-sm leading-relaxed text-[#77736F]">{subtitle}</p>

          <div className="mt-8 space-y-6 border-t border-[#E8E3DC] pt-8">
            {sections.map((section) => (
              <section key={section.heading}>
                <h2 className="text-base font-semibold text-[#171717]">{section.heading}</h2>
                <p className="mt-2 text-sm leading-relaxed text-[#77736F]">{section.body}</p>
              </section>
            ))}
          </div>

          {footerNote && (
            <div className="mt-8 border-t border-[#E8E3DC] pt-5">{footerNote}</div>
          )}
        </article>
      </div>
    </div>
  );
}
