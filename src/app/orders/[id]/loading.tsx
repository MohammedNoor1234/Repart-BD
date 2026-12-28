export default function OrderDetailLoading() {
  return (
    <div className="min-h-[80vh] bg-[#F8F6F2] py-10">
      <div className="mx-auto max-w-4xl space-y-6 px-4 sm:px-6 lg:px-8">
        <div className="h-4 w-36 animate-pulse rounded bg-[#E8E3DC]" />
        <div className="h-64 animate-pulse rounded-3xl border border-[#E8E3DC] bg-white" />
        <div className="h-48 animate-pulse rounded-3xl border border-[#E8E3DC] bg-white" />
        <div className="h-40 animate-pulse rounded-3xl border border-[#E8E3DC] bg-white" />
      </div>
    </div>
  );
}
