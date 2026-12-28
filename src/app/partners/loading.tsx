export default function PartnersLoading() {
  return (
    <div className="min-h-screen bg-[#F8F6F2]">
      <div className="repart-grid-bg border-b border-[#E8E3DC] bg-white">
        <div className="mx-auto max-w-6xl space-y-3 px-4 py-14 sm:px-6 lg:px-8">
          <div className="h-3 w-40 animate-pulse rounded-full bg-[#E8E3DC]" />
          <div className="h-12 w-96 max-w-full animate-pulse rounded-xl bg-[#E8E3DC]" />
          <div className="h-4 w-80 max-w-full animate-pulse rounded bg-[#E8E3DC]/70" />
        </div>
      </div>

      <div className="mx-auto max-w-6xl space-y-8 px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-32 animate-pulse rounded-2xl border border-[#E8E3DC] bg-white" />
          ))}
        </div>
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          <div className="h-80 animate-pulse rounded-3xl border border-[#E8E3DC] bg-white lg:col-span-5" />
          <div className="h-96 animate-pulse rounded-3xl border border-[#E8E3DC] bg-white lg:col-span-7" />
        </div>
      </div>
    </div>
  );
}
