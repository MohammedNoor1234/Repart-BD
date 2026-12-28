export default function ProductDetailLoading() {
  return (
    <div className="min-h-screen bg-[#F8F6F2] py-10">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="h-4 w-64 max-w-full animate-pulse rounded bg-[#E8E3DC]" />
        <div className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-12">
          <div className="h-80 animate-pulse rounded-3xl border border-[#E8E3DC] bg-white sm:h-[380px] lg:col-span-5" />
          <div className="space-y-5 rounded-3xl border border-[#E8E3DC] bg-white p-6 sm:p-8 lg:col-span-7">
            <div className="h-3 w-48 animate-pulse rounded bg-[#E8E3DC]" />
            <div className="h-9 w-3/4 animate-pulse rounded-xl bg-[#E8E3DC]" />
            <div className="h-7 w-44 animate-pulse rounded-md bg-[#E8E3DC]/80" />
            <div className="h-14 w-full animate-pulse rounded-xl bg-[#E8E3DC]/60" />
            <div className="h-24 w-full animate-pulse rounded-2xl bg-[#E8E3DC]/60" />
            <div className="h-12 w-full animate-pulse rounded-full bg-[#E8E3DC]/70" />
          </div>
        </div>
      </div>
    </div>
  );
}
