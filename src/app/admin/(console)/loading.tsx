export default function AdminLoading() {
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3 border-b border-[#E8E3DC] pb-4">
        <div className="space-y-2">
          <div className="h-3 w-28 animate-pulse rounded-full bg-[#E8E3DC]" />
          <div className="h-9 w-56 animate-pulse rounded-xl bg-[#E8E3DC]" />
        </div>
        <div className="h-8 w-28 animate-pulse rounded-full bg-[#E8E3DC]" />
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="h-24 animate-pulse rounded-2xl border border-[#E8E3DC] bg-white" />
        ))}
      </div>

      <div className="h-14 animate-pulse rounded-2xl border border-[#E8E3DC] bg-white" />
      <div className="h-64 animate-pulse rounded-2xl border border-[#E8E3DC] bg-white" />
    </div>
  );
}
