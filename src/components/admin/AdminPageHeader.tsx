import type { ReactNode } from 'react';

interface AdminPageHeaderProps {
  eyebrow: string;
  title: string;
  subtitle?: string;
  count?: number;
  countLabel?: string;
  actions?: ReactNode;
}

export function AdminPageHeader({
  eyebrow,
  title,
  subtitle,
  count,
  countLabel = 'record',
  actions,
}: AdminPageHeaderProps) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3 border-b border-[#E8E3DC] pb-4">
      <div>
        <span className="font-mono text-[10.5px] uppercase tracking-[0.1em] text-[#77736F]">
          {eyebrow}
        </span>
        <div className="mt-1 flex flex-wrap items-baseline gap-2.5">
          <h1 className="font-serif text-3xl tracking-[-0.02em] text-[#171717] sm:text-4xl">
            {title}
          </h1>
          {typeof count === 'number' && (
            <span className="rounded-full border border-[#E8E3DC] bg-white px-2.5 py-0.5 font-mono text-[10.5px] text-[#77736F]">
              {count} {countLabel}
              {count === 1 ? '' : 's'}
            </span>
          )}
        </div>
        {subtitle && <p className="mt-1 text-xs text-[#77736F]">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}
