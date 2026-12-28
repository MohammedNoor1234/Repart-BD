'use client';

import Link from 'next/link';
import { AlertCircle, RotateCw } from 'lucide-react';

export default function PartsError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="flex min-h-[70vh] items-center justify-center bg-[#F8F6F2] px-4 py-16">
      <div
        role="alert"
        className="w-full max-w-lg rounded-3xl border border-[#A83D42]/35 bg-white p-8 text-center"
      >
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#A83D42]/10 text-[#A83D42]">
          <AlertCircle className="h-6 w-6" aria-hidden="true" />
        </div>
        <h1 className="mt-4 font-serif text-3xl text-[#171717]">Could not load spare parts</h1>
        <p className="mt-2 text-sm text-[#77736F]">
          An unexpected error interrupted the marketplace catalog. Try again or return to the homepage.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={() => reset()}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#171717] px-5 py-2.5 text-xs font-medium text-[#F8F6F2] transition-colors hover:bg-[#A83D42]"
          >
            <RotateCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Try Again</span>
          </button>
          <Link
            href="/"
            className="inline-flex items-center rounded-full border border-[#E8E3DC] bg-white px-5 py-2.5 text-xs font-medium text-[#171717]"
          >
            Return Home
          </Link>
        </div>
      </div>
    </div>
  );
}
