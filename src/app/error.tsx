'use client';

import Link from 'next/link';
import { AlertCircle, RotateCcw } from 'lucide-react';

export default function GlobalRouteError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="flex min-h-[65vh] items-center justify-center bg-[#F8F6F2] px-4 py-14">
      <div className="w-full max-w-lg rounded-3xl border border-[#E8E3DC] bg-white p-8 text-center">
        <AlertCircle className="mx-auto h-9 w-9 text-[#A83D42]" aria-hidden="true" />
        <h1 className="mt-4 font-serif text-3xl text-[#171717]">Something went wrong</h1>
        <p className="mt-2 text-xs leading-relaxed text-[#77736F]">
          An unexpected issue occurred while loading this page. Your account and orders remain safe.
        </p>
        {error.digest && (
          <p className="mt-3 font-mono text-[10.5px] text-[#77736F]">Ref: {error.digest}</p>
        )}
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={reset}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#171717] px-5 py-2.5 text-xs font-medium text-[#F8F6F2] hover:bg-[#A83D42]"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Try Again</span>
          </button>
          <Link
            href="/"
            className="rounded-full border border-[#E8E3DC] px-5 py-2.5 text-xs font-medium text-[#171717] hover:bg-[#F8F6F2]"
          >
            Return Home
          </Link>
        </div>
      </div>
    </div>
  );
}
