export default function DashboardLoading() {
  return (
    <div className="min-h-[78vh] bg-[#F8F6F2] py-10">
      <div className="mx-auto max-w-6xl space-y-6 px-4 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E8E3DC] pb-6">
          <div className="space-y-2">
            <div className="h-3 w-32 animate-pulse rounded-full bg-[#E8E3DC]" />
            <div className="h-10 w-56 animate-pulse rounded-xl bg-[#E8E3DC]" />
            <div className="h-3 w-44 animate-pulse rounded bg-[#E8E3DC]/70" />
          </div>
          <div className="h-9 w-28 animate-pulse rounded-full bg-[#E8E3DC]" />
        </div>

        <div className="flex gap-2">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-9 w-24 animate-pulse rounded-full bg-[#E8E3DC]/80" />
          ))}
        </div>

        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-24 animate-pulse rounded-2xl border border-[#E8E3DC] bg-white" />
          ))}
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className="h-52 animate-pulse rounded-2xl border border-[#E8E3DC] bg-white" />
          <div className="h-52 animate-pulse rounded-2xl border border-[#E8E3DC] bg-white" />
        </div>
      </div>
    </div>
  );
}
