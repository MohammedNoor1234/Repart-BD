import type { Metadata } from 'next';
import Link from 'next/link';
import { ShieldAlert, ArrowLeft } from 'lucide-react';

export const metadata: Metadata = {
  title: 'Access Denied',
  robots: { index: false, follow: false },
};

interface UnauthorizedPageProps {
  searchParams: Promise<{ reason?: string }>;
}

export default async function UnauthorizedPage({ searchParams }: UnauthorizedPageProps) {
  const { reason } = await searchParams;
  const isSuspended = reason === 'suspended';

  return (
    <div className="flex min-h-[72vh] items-center justify-center bg-[#F8F6F2] px-4 py-14">
      <div className="w-full max-w-md rounded-3xl border border-[#A83D42]/25 bg-white p-8 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#A83D42]/10 text-[#A83D42]">
          <ShieldAlert className="h-6 w-6" aria-hidden="true" />
        </div>
        <span className="mt-4 block font-mono text-[10.5px] uppercase tracking-[0.12em] text-[#A83D42]">
          {isSuspended ? 'Account Restricted' : '403 · Access Denied'}
        </span>
        <h1 className="mt-2 font-serif text-3xl text-[#171717]">
          {isSuspended ? 'Account suspended' : 'Authorized staff only'}
        </h1>
        <p className="mt-2.5 text-xs leading-relaxed text-[#77736F]">
          {isSuspended
            ? 'Your account is currently suspended. Contact RePart BD support for assistance.'
            : 'This area requires server-verified administrator or technician privileges from the database user_roles table.'}
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2.5">
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-1.5 rounded-full bg-[#171717] px-5 py-2.5 text-xs font-medium text-[#F8F6F2] hover:bg-[#A83D42]"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Go to Dashboard</span>
          </Link>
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
