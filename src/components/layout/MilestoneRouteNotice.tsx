import Link from 'next/link';
import { ArrowRight, CalendarClock, Database, ShieldCheck } from 'lucide-react';

interface MilestoneRouteNoticeProps {
  eyebrow: string;
  title: string;
  description: string;
  targetWeek: string;
  schemaTables: string[];
}

export function MilestoneRouteNotice({
  eyebrow,
  title,
  description,
  targetWeek,
  schemaTables,
}: MilestoneRouteNoticeProps) {
  return (
    <div className="min-h-[75vh] bg-[#F8F6F2] py-14">
      <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
        <div className="rounded-3xl border border-[#E8E3DC] bg-white p-8 sm:p-10">
          <div className="inline-flex items-center gap-2 rounded-full border border-[#E8E3DC] bg-[#F8F6F2] px-3 py-1 font-mono text-[10.5px] uppercase tracking-[0.08em] text-[#242323]">
            <CalendarClock className="h-3.5 w-3.5 text-[#A83D42]" aria-hidden="true" />
            <span>
              {eyebrow} · Scheduled for {targetWeek}
            </span>
          </div>

          <h1 className="mt-5 font-serif text-4xl tracking-[-0.02em] text-[#171717]">
            {title}
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-[#77736F]">{description}</p>

          <div className="mt-6 rounded-2xl border border-[#E8E3DC] bg-[#F8F6F2]/75 p-5">
            <div className="flex items-center gap-2 font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-[#171717]">
              <Database className="h-4 w-4 text-[#849B83]" aria-hidden="true" />
              <span>Schema &amp; RLS Ready in Migrations</span>
            </div>
            <p className="mt-2 text-xs text-[#77736F]">
              PostgreSQL tables, constraints, and Row Level Security policies are defined in{' '}
              <code className="font-mono text-[#171717]">supabase/migrations/</code>:
            </p>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {schemaTables.map((tbl) => (
                <span
                  key={tbl}
                  className="rounded-md border border-[#E8E3DC] bg-white px-2 py-0.5 font-mono text-[10.5px] text-[#242323]"
                >
                  {tbl}
                </span>
              ))}
            </div>
          </div>

          <div className="mt-6 flex items-center gap-2 text-xs text-[#77736F]">
            <ShieldCheck className="h-4 w-4 shrink-0 text-[#849B83]" aria-hidden="true" />
            <span>
              Interactive submission will be enabled in {targetWeek} (no simulated success states).
            </span>
          </div>

          <div className="mt-8 flex flex-wrap gap-3">
            <Link
              href="/parts"
              className="inline-flex items-center gap-2 rounded-full bg-[#171717] px-5 py-2.5 text-xs font-medium text-[#F8F6F2] transition-colors hover:bg-[#A83D42]"
            >
              <span>Explore Marketplace</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
            <Link
              href="/"
              className="inline-flex items-center rounded-full border border-[#E8E3DC] px-5 py-2.5 text-xs font-medium text-[#171717] transition-colors hover:bg-[#F8F6F2]"
            >
              Return Home
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
