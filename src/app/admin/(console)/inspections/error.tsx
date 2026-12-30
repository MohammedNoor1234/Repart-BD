'use client';

import Link from 'next/link';
import { AlertCircle, RotateCcw } from 'lucide-react';

export default function AdminInspectionsError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div
      role="alert"
      className="space-y-4 rounded-2xl border border-[#A83D42]/35 bg-white p-6"
    >
      <div className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.08em] text-[#A83D42]">
        <AlertCircle className="h-4 w-4" aria-hidden="true" />
        <span>Inspections Workspace Error</span>
      </div>
      <h1 className="font-serif text-2xl text-[#171717]">Could not load bench queue</h1>
      <p className="text-xs leading-relaxed text-[#77736F]">
        {error.message || 'An unexpected error occurred while reading inspection records.'}
      </p>
      <div className="flex flex-wrap gap-2.5">
        <button
          type="button"
          onClick={reset}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#171717] px-4 py-2 text-xs font-medium text-[#F8F6F2] hover:bg-[#A83D42]"
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Try Again</span>
        </button>
        <Link
          href="/admin/buybacks"
          className="rounded-lg border border-[#E8E3DC] bg-white px-4 py-2 text-xs font-medium text-[#171717] hover:border-[#171717]"
        >
          Open Buyback Requests
        </Link>
      </div>
    </div>
  );
}
