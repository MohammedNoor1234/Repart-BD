import Link from 'next/link';
import type { LucideIcon } from 'lucide-react';
import { ArrowUpRight } from 'lucide-react';

interface MetricCardProps {
  label: string;
  /** Numeric count, or `null` when the query failed / is unavailable (never coerced to 0). */
  value: number | null;
  hint?: string;
  highlight?: boolean;
  hasError?: boolean;
  icon?: LucideIcon;
  href?: string;
  onClick?: () => void;
  size?: 'default' | 'compact';
}

export function MetricCard({
  label,
  value,
  hint,
  highlight = false,
  hasError = false,
  icon: Icon,
  href,
  onClick,
  size = 'default',
}: MetricCardProps) {
  const isUnavailable = hasError || value === null;
  const paddingClass = size === 'compact' ? 'px-4 py-3.5' : 'p-4 sm:p-5';
  const borderClass = isUnavailable
    ? 'border-[#A83D42]/45 bg-[#A83D42]/[0.03]'
    : highlight
      ? 'border-[#A83D42]/45 bg-white hover:border-[#A83D42]'
      : 'border-[#E8E3DC] bg-white hover:border-[#171717]/35';

  const valueColor = isUnavailable
    ? 'text-[#8E2F34]'
    : highlight
      ? 'text-[#8E2F34]'
      : 'text-[#171717]';

  const hintColor = isUnavailable
    ? 'font-medium text-[#8E2F34]'
    : highlight
      ? 'font-medium text-[#A83D42]'
      : 'text-[#77736F]';

  const content = (
    <>
      <div className="flex items-center justify-between gap-2">
        <span className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#77736F]">
          {label}
        </span>
        {Icon ? (
          <Icon className="h-3.5 w-3.5 shrink-0 text-[#77736F]" aria-hidden="true" />
        ) : href ? (
          <ArrowUpRight
            className="h-3.5 w-3.5 shrink-0 text-[#77736F] transition-colors group-hover:text-[#A83D42]"
            aria-hidden="true"
          />
        ) : null}
      </div>
      <span
        className={`mt-2 block font-mono font-semibold ${
          size === 'compact' ? 'text-2xl' : 'text-2xl sm:text-3xl'
        } ${valueColor}`}
      >
        {value === null ? '—' : value}
      </span>
      {hint && <span className={`mt-1 block text-[11px] ${hintColor}`}>{hint}</span>}
    </>
  );

  const className = `group block w-full rounded-2xl border text-left transition-colors ${paddingClass} ${borderClass}`;

  if (href) {
    return (
      <Link href={href} className={className}>
        {content}
      </Link>
    );
  }

  if (onClick) {
    return (
      <button type="button" onClick={onClick} className={className}>
        {content}
      </button>
    );
  }

  return <div className={className}>{content}</div>;
}
