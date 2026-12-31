export default function Loading() {
  return (
    <div className="min-h-[75vh] bg-[#F8F6F2] py-12" aria-busy="true" aria-live="polite">
      <div className="mx-auto max-w-6xl animate-pulse px-4 sm:px-6 lg:px-8">
        <div className="h-10 w-64 rounded-2xl bg-[#E8E3DC]" />
        <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12">
          <div className="h-96 rounded-3xl bg-white/80 lg:col-span-7" />
          <div className="h-80 rounded-3xl bg-white/80 lg:col-span-5" />
        </div>
      </div>
    </div>
  );
}
