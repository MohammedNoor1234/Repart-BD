export default function AdminLoading() {
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3 border-b border-[#E8E3DC] pb-4">
        <div className="space-y-2">
          <div className="h-3 w-28 animate-pulse rounded-full bg-[#E8E3DC]" />
          <div className="h-8 w-52 animate-pulse rounded-lg bg-[#E8E3DC]" />
        </div>
        <div className="h-8 w-28 animate-pulse rounded-lg bg-[#E8E3DC]" />
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="h-20 animate-pulse rounded-xl border border-[#E8E3DC] bg-white" />
        ))}
      </div>

      <div className="h-14 animate-pulse rounded-xl border border-[#E8E3DC] bg-white" />
      <div className="h-64 animate-pulse rounded-xl border border-[#E8E3DC] bg-white" />
    </div>
  );
}
