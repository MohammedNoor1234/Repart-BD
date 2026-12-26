import type { Metadata } from 'next';
import Link from 'next/link';
import { Search, SlidersHorizontal } from 'lucide-react';
import { ProductCard } from '@/components/marketplace/ProductCard';
import { getMarketplaceProducts } from '@/lib/data/repository';
import { CONDITION_GRADES, TEST_STATUS_LABELS } from '@/lib/domain/grades';
import type { ConditionGrade, TestStatus } from '@/types/domain';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Spare Parts Marketplace',
  description:
    'Search and filter recovered electronic spare parts in Bangladesh by category, brand, condition grade (A–E), test status, and BDT price.',
};

interface PartsPageProps {
  searchParams: Promise<{
    q?: string;
    category?: string;
    brand?: string;
    grade?: string;
    testStatus?: string;
    inStock?: string;
    sort?: 'newest' | 'price_asc' | 'price_desc';
  }>;
}

export default async function PartsMarketplacePage({ searchParams }: PartsPageProps) {
  const params = await searchParams;

  const { products, categories, brands, source } = await getMarketplaceProducts({
    query: params.q,
    category: params.category,
    brand: params.brand,
    grade: params.grade,
    testStatus: params.testStatus,
    inStockOnly: params.inStock === '1',
    sort: params.sort ?? 'newest',
  });

  const grades = Object.keys(CONDITION_GRADES) as ConditionGrade[];
  const testStatuses = Object.keys(TEST_STATUS_LABELS) as TestStatus[];
  const isSample = source === 'development_seed';

  return (
    <div className="min-h-screen bg-[#F8F6F2]">
      <div className="repart-grid-bg border-b border-[#E8E3DC] bg-white">
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
          <span className="font-mono text-[10.5px] uppercase tracking-[0.12em] text-[#A83D42]">
            Marketplace · {isSample ? 'Sample Development Seed' : 'Live Database'}
          </span>
          <h1 className="mt-2 font-serif text-4xl tracking-[-0.025em] text-[#171717] sm:text-5xl">
            Graded &amp; disclosed <span className="italic">spare parts</span>
          </h1>
          <p className="mt-2.5 max-w-2xl text-sm text-[#77736F]">
            Filter recovered components by category, brand, condition grade, and actual test status. Need an unavailable part?{' '}
            <Link
              href="/request-part"
              className="font-medium text-[#A83D42] underline underline-offset-4 hover:text-[#8E2F34]"
            >
              Submit a part request
            </Link>
            .
          </p>
        </div>
      </div>

      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        {/* Liquid-glass GET Filter Form */}
        <form
          method="GET"
          action="/parts"
          className="glass-panel rounded-3xl p-5"
        >
          <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
            <div className="relative md:col-span-3">
              <Search className="pointer-events-none absolute top-3 left-3.5 h-4 w-4 text-[#77736F]" />
              <input
                type="search"
                name="q"
                defaultValue={params.q ?? ''}
                placeholder="Search part, SKU, or brand..."
                aria-label="Search spare parts"
                className="w-full rounded-full border border-[#E8E3DC] bg-white py-2 pr-4 pl-10 text-sm text-[#171717] placeholder:text-[#77736F]/70 focus:border-[#A83D42] focus:outline-none"
              />
            </div>

            <div className="md:col-span-2">
              <select
                name="category"
                defaultValue={params.category ?? ''}
                aria-label="Filter by category"
                className="w-full rounded-full border border-[#E8E3DC] bg-white px-3.5 py-2 text-xs font-medium text-[#171717] focus:border-[#A83D42] focus:outline-none"
              >
                <option value="">All Categories</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.slug}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-2">
              <select
                name="brand"
                defaultValue={params.brand ?? ''}
                aria-label="Filter by brand"
                className="w-full rounded-full border border-[#E8E3DC] bg-white px-3.5 py-2 text-xs font-medium text-[#171717] focus:border-[#A83D42] focus:outline-none"
              >
                <option value="">All Brands</option>
                {brands.map((b) => (
                  <option key={b.slug} value={b.slug}>
                    {b.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-2">
              <select
                name="grade"
                defaultValue={params.grade ?? ''}
                aria-label="Filter by condition grade"
                className="w-full rounded-full border border-[#E8E3DC] bg-white px-3.5 py-2 text-xs font-medium text-[#171717] focus:border-[#A83D42] focus:outline-none"
              >
                <option value="">All Grades (A–E)</option>
                {grades.map((g) => (
                  <option key={g} value={g}>
                    {CONDITION_GRADES[g].shortLabel}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-2">
              <select
                name="testStatus"
                defaultValue={params.testStatus ?? ''}
                aria-label="Filter by test status"
                className="w-full rounded-full border border-[#E8E3DC] bg-white px-3.5 py-2 text-xs font-medium text-[#171717] focus:border-[#A83D42] focus:outline-none"
              >
                <option value="">All Test States</option>
                {testStatuses.map((ts) => (
                  <option key={ts} value={ts}>
                    {TEST_STATUS_LABELS[ts].label}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-1">
              <select
                name="sort"
                defaultValue={params.sort ?? 'newest'}
                aria-label="Sort products"
                className="w-full rounded-full border border-[#E8E3DC] bg-white px-3 py-2 text-xs font-medium text-[#171717] focus:border-[#A83D42] focus:outline-none"
              >
                <option value="newest">New</option>
                <option value="price_asc">৳ Low</option>
                <option value="price_desc">৳ High</option>
              </select>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#E8E3DC]/80 pt-3">
            <label className="inline-flex items-center gap-2 text-xs font-medium text-[#242323]">
              <input
                type="checkbox"
                name="inStock"
                value="1"
                defaultChecked={params.inStock === '1'}
                className="h-4 w-4 rounded border-[#E8E3DC] accent-[#A83D42]"
              />
              <span>In stock only</span>
            </label>

            <div className="flex items-center gap-2">
              <Link
                href="/parts"
                className="rounded-full border border-[#E8E3DC] bg-white px-4 py-1.5 text-xs font-medium text-[#77736F] transition-colors hover:border-[#171717] hover:text-[#171717]"
              >
                Reset
              </Link>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-full bg-[#171717] px-5 py-1.5 text-xs font-medium text-[#F8F6F2] transition-colors hover:bg-[#A83D42]"
              >
                <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Apply Filters</span>
              </button>
            </div>
          </div>
        </form>

        {/* Results Meta */}
        <div className="mt-6 flex items-center justify-between font-mono text-[11px] uppercase tracking-[0.06em] text-[#77736F]">
          <span>Showing {products.length} matching component(s)</span>
          {isSample && <span>Local Preview Seed</span>}
        </div>

        {products.length === 0 ? (
          <div className="mt-6 rounded-3xl border border-[#E8E3DC] bg-white p-14 text-center">
            <h2 className="font-serif text-2xl text-[#171717]">No matching spare parts found</h2>
            <p className="mt-1.5 text-sm text-[#77736F]">
              Try resetting your filters or send a sourcing request for the exact model you need.
            </p>
            <div className="mt-6 flex justify-center gap-3">
              <Link
                href="/parts"
                className="rounded-full border border-[#E8E3DC] bg-white px-5 py-2 text-xs font-medium text-[#171717]"
              >
                Clear Filters
              </Link>
              <Link
                href="/request-part"
                className="rounded-full bg-[#A83D42] px-5 py-2 text-xs font-medium text-white"
              >
                Request a Part
              </Link>
            </div>
          </div>
        ) : (
          <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {products.map((product) => (
              <ProductCard key={product.id} product={product} isSampleData={isSample} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
