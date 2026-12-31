export default function Loading() {
  return (
    <div className="min-h-[70vh] bg-[#F8F6F2] py-12" aria-busy="true" aria-live="polite">
      <div className="mx-auto max-w-5xl animate-pulse space-y-6 px-4 sm:px-6 lg:px-8">
        <div className="h-4 w-32 rounded-full bg-[#E8E3DC]" />
        <div className="h-10 w-72 rounded-2xl bg-[#E8E3DC]" />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="h-44 rounded-3xl bg-white/80" />
          <div className="h-44 rounded-3xl bg-white/80" />
        </div>
      </div>
    </div>
  );
}
