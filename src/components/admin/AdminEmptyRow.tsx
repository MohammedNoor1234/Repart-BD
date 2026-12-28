import Link from 'next/link';

interface AdminEmptyRowProps {
  title: string;
  description?: string;
  resetHref?: string;
  resetLabel?: string;
  actionHref?: string;
  actionLabel?: string;
}

export function AdminEmptyRow({
  title,
  description,
  resetHref,
  resetLabel = 'Clear filters',
  actionHref,
  actionLabel,
}: AdminEmptyRowProps) {
  return (
    <div className="p-10 text-center">
      <p className="text-sm font-medium text-[#171717]">{title}</p>
      {description && <p className="mx-auto mt-1 max-w-md text-xs text-[#77736F]">{description}</p>}
      {(resetHref || (actionHref && actionLabel)) && (
        <div className="mt-4 flex flex-wrap justify-center gap-2">
          {resetHref && (
            <Link
              href={resetHref}
              className="rounded-lg border border-[#E8E3DC] bg-white px-3.5 py-1.5 text-xs font-medium text-[#171717] hover:border-[#171717]"
            >
              {resetLabel}
            </Link>
          )}
          {actionHref && actionLabel && (
            <Link
              href={actionHref}
              className="rounded-lg bg-[#A83D42] px-3.5 py-1.5 text-xs font-medium text-white hover:bg-[#8E2F34]"
            >
              {actionLabel}
            </Link>
          )}
        </div>
      )}
    </div>
  );
}
