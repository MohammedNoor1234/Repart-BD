export default function TrackRequestLoading() {
  return (
    <div className="min-h-[80vh] bg-[#F8F6F2] py-12">
      <div className="mx-auto max-w-4xl space-y-6 px-4 sm:px-6 lg:px-8">
        <div className="space-y-2">
          <div className="h-3 w-32 animate-pulse rounded-full bg-[#E8E3DC]" />
          <div className="h-10 w-64 animate-pulse rounded-xl bg-[#E8E3DC]" />
          <div className="h-4 w-80 max-w-full animate-pulse rounded bg-[#E8E3DC]/70" />
        </div>
        <div className="h-16 animate-pulse rounded-2xl border border-[#E8E3DC] bg-white" />
        <div className="h-72 animate-pulse rounded-3xl border border-[#E8E3DC] bg-white" />
      </div>
    </div>
  );
}
