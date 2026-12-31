export default function Loading() {
  return (
    <div className="min-h-[70vh] bg-[#F8F6F2] py-10" aria-busy="true" aria-live="polite">
      <div className="mx-auto max-w-5xl animate-pulse space-y-6 px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="h-20 rounded-2xl bg-white/80" />
          <div className="h-20 rounded-2xl bg-white/80" />
          <div className="h-20 rounded-2xl bg-white/80" />
          <div className="h-20 rounded-2xl bg-white/80" />
        </div>
        <div className="h-64 rounded-3xl bg-white/80" />
      </div>
    </div>
  );
}
