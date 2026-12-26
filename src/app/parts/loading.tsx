export default function MarketplaceLoading() {
  return (
    <div className="min-h-screen bg-[#F8F6F2]">
      <div className="border-b border-[#E8E3DC] bg-white">
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
          <div className="h-3 w-32 animate-pulse rounded-full bg-[#E8E3DC]" />
          <div className="mt-3 h-10 w-80 animate-pulse rounded-xl bg-[#E8E3DC]" />
          <div className="mt-3 h-4 w-full max-w-lg animate-pulse rounded-full bg-[#F8F6F2]" />
        </div>
      </div>

      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="h-24 w-full animate-pulse rounded-3xl border border-[#E8E3DC] bg-white/70" />
        <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div
              key={idx}
              className="overflow-hidden rounded-2xl border border-[#E8E3DC] bg-white"
            >
              <div className="h-44 animate-pulse bg-[#F8F6F2]" />
              <div className="space-y-3 p-5">
                <div className="h-3 w-24 animate-pulse rounded bg-[#E8E3DC]" />
                <div className="h-5 w-4/5 animate-pulse rounded bg-[#E8E3DC]" />
                <div className="h-5 w-36 animate-pulse rounded bg-[#F8F6F2]" />
                <div className="h-8 w-full animate-pulse rounded bg-[#F8F6F2]" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
