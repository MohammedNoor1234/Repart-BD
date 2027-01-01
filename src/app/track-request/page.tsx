import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowLeft, ArrowRight, Lock, Search } from 'lucide-react';
import { TrackRequestClient } from '@/components/buyback/TrackRequestClient';
import { getServerAuthContext } from '@/lib/auth/session';
import { getBuybackTrackingByRef, getCustomerBuybacks } from '@/lib/buyback/queries';
import { BUYBACK_STATUS_LABELS } from '@/lib/domain/status';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Track Buyback Request',
  description: 'Track your RPB buyback request, review inspection updates, and accept or reject final offers.',
};

interface TrackRequestPageProps {
  searchParams: Promise<{ ref?: string }>;
}

export default async function TrackRequestPage({ searchParams }: TrackRequestPageProps) {
  const { ref } = await searchParams;
  const queryRef = (ref ?? '').trim().toUpperCase();
  const auth = await getServerAuthContext();

  const [tracking, ownRequests] =
    auth.configured && auth.userId
      ? await Promise.all([
          queryRef ? getBuybackTrackingByRef(queryRef, auth.userId) : Promise.resolve(null),
          getCustomerBuybacks(auth.userId),
        ])
      : [null, []];

  return (
    <div className="min-h-[80vh] bg-[#F8F6F2] py-12">
      <div className="mx-auto max-w-[1384px] px-5 sm:px-7 lg:px-10">
        <div className="mb-8">
          {auth.userId && (
            <Link
              href="/dashboard"
              className="mb-4 inline-flex items-center gap-1.5 text-xs font-medium text-[#77736F] transition-colors hover:text-[#171717]"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Back to Dashboard</span>
            </Link>
          )}
          <span className="block font-mono text-[10.5px] uppercase tracking-[0.12em] text-[#A83D42]">
            Buyback Tracking
          </span>
          <h1 className="mt-2 font-serif text-4xl tracking-[-0.02em] text-[#171717] sm:text-5xl">
            Track your <span className="italic">request</span>
          </h1>
          <p className="mt-2 max-w-xl text-sm text-[#77736F]">
            Enter your <code className="font-mono text-[#171717]">RPB-</code> reference code to view real status history, inspection progress, and quotations.
          </p>
        </div>

        {!auth.userId ? (
          <div className="glass-panel rounded-3xl p-8">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#A83D42]/10 text-[#A83D42]">
              <Lock className="h-5 w-5" aria-hidden="true" />
            </div>
            <h2 className="mt-4 font-serif text-2xl text-[#171717]">
              Sign in required to view private request records
            </h2>
            <p className="mt-1.5 max-w-lg text-xs leading-relaxed text-[#77736F]">
              To prevent unauthorized users from guessing an RPB code and viewing your device photos or quotations, tracking is strictly scoped to your authenticated account (or staff).
            </p>
            <Link
              href={
                queryRef
                  ? `/auth/login?next=${encodeURIComponent(`/track-request?ref=${queryRef}`)}`
                  : '/auth/login?next=/track-request'
              }
              className="mt-5 inline-flex items-center gap-2 rounded-full bg-[#171717] px-5 py-2.5 text-xs font-medium text-[#F8F6F2] hover:bg-[#A83D42]"
            >
              <span>Sign In to Track</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        ) : (
          <div className="space-y-6">
            {/* Search form */}
            <form method="GET" action="/track-request" className="glass-panel flex flex-col gap-3 rounded-2xl p-4 sm:flex-row">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute top-3 left-3.5 h-4 w-4 text-[#77736F]" />
                <input
                  type="search"
                  name="ref"
                  defaultValue={queryRef}
                  placeholder="Enter reference code (e.g., RPB-261224-ABCD)"
                  aria-label="Buyback reference code"
                  className="w-full rounded-full border border-[#E8E3DC] bg-white py-2.5 pr-4 pl-10 font-mono text-xs uppercase text-[#171717] placeholder:normal-case placeholder:font-sans focus:border-[#A83D42] focus:outline-none"
                />
              </div>
              <button
                type="submit"
                className="rounded-full bg-[#171717] px-6 py-2.5 text-xs font-medium text-[#F8F6F2] hover:bg-[#A83D42]"
              >
                Lookup Status
              </button>
            </form>

            {/* Quick chips of user's own buybacks */}
            {ownRequests.length > 0 && (
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#77736F]">
                  Your Requests:
                </span>
                {ownRequests.slice(0, 8).map((r) => (
                  <Link
                    key={r.id}
                    href={`/track-request?ref=${encodeURIComponent(r.referenceCode)}`}
                    className={`rounded-full border px-3 py-1 font-mono text-[10.5px] transition-colors ${
                      queryRef === r.referenceCode
                        ? 'border-[#A83D42] bg-[#A83D42] text-white'
                        : 'border-[#E8E3DC] bg-white text-[#171717] hover:border-[#A83D42]'
                    }`}
                  >
                    {r.referenceCode} · {BUYBACK_STATUS_LABELS[r.status] ?? r.status}
                  </Link>
                ))}
              </div>
            )}

            <TrackRequestClient queryRef={queryRef} tracking={tracking} />

            {!queryRef && ownRequests.length === 0 && (
              <div className="rounded-3xl border border-[#E8E3DC] bg-white p-10 text-center">
                <h2 className="font-serif text-2xl text-[#171717]">No buyback submissions yet</h2>
                <p className="mt-1.5 text-xs text-[#77736F]">
                  Once you submit a device on Sell Electronics, it will appear right here for live tracking.
                </p>
                <Link
                  href="/sell-electronics"
                  className="mt-5 inline-flex items-center gap-2 rounded-full bg-[#A83D42] px-5 py-2.5 text-xs font-medium text-white"
                >
                  <span>Sell Your Electronics</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
