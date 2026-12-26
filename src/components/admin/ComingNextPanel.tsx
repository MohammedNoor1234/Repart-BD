import Link from 'next/link';
import { ArrowLeft, CalendarClock, Database } from 'lucide-react';

interface Props {
  title: string;
  section: string;
  description: string;
  metrics: { label: string; value: number }[];
  plannedFeatures: string[];
}

export function ComingNextPanel({
  title,
  section,
  description,
  metrics,
  plannedFeatures,
}: Props) {
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3 border-b border-[#E8E3DC] pb-4">
        <div>
          <div className="inline-flex items-center gap-1.5 font-mono text-[10.5px] uppercase tracking-[0.1em] text-[#77736F]">
            <CalendarClock className="h-3.5 w-3.5 text-[#A83D42]" aria-hidden="true" />
            <span>{section} · Coming next</span>
          </div>
          <h1 className="mt-1 font-serif text-3xl text-[#171717]">{title}</h1>
        </div>
        <Link
          href="/admin"
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#E8E3DC] bg-white px-3 py-1.5 text-xs font-medium text-[#171717] hover:border-[#A83D42]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Overview</span>
        </Link>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {metrics.map((m) => (
          <div key={m.label} className="rounded-xl border border-[#E8E3DC] bg-white p-4">
            <span className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.06em] text-[#77736F]">
              <Database className="h-3 w-3 text-[#849B83]" />
              {m.label}
            </span>
            <span className="mt-1.5 block font-mono text-2xl font-semibold text-[#171717]">
              {m.value}
            </span>
          </div>
        ))}
      </div>

      <div className="rounded-xl border border-[#E8E3DC] bg-white p-6">
        <p className="text-sm leading-relaxed text-[#77736F]">{description}</p>
        <ul className="mt-4 list-disc space-y-1.5 pl-5 text-xs text-[#242323]">
          {plannedFeatures.map((f) => (
            <li key={f}>{f}</li>
          ))}
        </ul>
      </div>
    </div>
  );
}
