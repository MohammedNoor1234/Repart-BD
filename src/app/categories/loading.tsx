export default function Loading() {
  return (
    <div className="min-h-[75vh] bg-[#F8F6F2] py-12" aria-busy="true" aria-live="polite">
      <div className="mx-auto max-w-6xl animate-pulse space-y-6 px-4 sm:px-6 lg:px-8">
        <div className="h-10 w-64 rounded-2xl bg-[#E8E3DC]" />
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          <div className="h-60 rounded-3xl bg-white/80" />
          <div className="h-60 rounded-3xl bg-white/80" />
          <div className="h-60 rounded-3xl bg-white/80" />
          <div className="h-60 rounded-3xl bg-white/80" />
        </div>
      </div>
    </div>
  );
}
