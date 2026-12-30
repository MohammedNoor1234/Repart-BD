import type { Metadata } from 'next';
import Link from 'next/link';
import { AlertCircle, Search, SlidersHorizontal, X } from 'lucide-react';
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
    minPrice?: string;
    maxPrice?: string;
    sort?: 'newest' | 'price_asc' | 'price_desc';
    page?: string;
  }>;
}

function buildFilterUrl(
  params: Awaited<PartsPageProps['searchParams']>,
  overrides: Partial<Awaited<PartsPageProps['searchParams']>>
): string {
  const merged = { ...params, ...overrides };
  const qs = new URLSearchParams();
  if (merged.q) qs.set('q', merged.q);
  if (merged.category) qs.set('category', merged.category);
  if (merged.brand) qs.set('brand', merged.brand);
  if (merged.grade) qs.set('grade', merged.grade);
  if (merged.testStatus) qs.set('testStatus', merged.testStatus);
  if (merged.inStock === '1') qs.set('inStock', '1');
  if (merged.minPrice) qs.set('minPrice', merged.minPrice);
  if (merged.maxPrice) qs.set('maxPrice', merged.maxPrice);
  if (merged.sort && merged.sort !== 'newest') qs.set('sort', merged.sort);
  if (merged.page && merged.page !== '1') qs.set('page', merged.page);
  const str = qs.toString();
  return str ? `/parts?${str}` : '/parts';
}

export default async function PartsMarketplacePage({ searchParams }: PartsPageProps) {
  const params = await searchParams;
  const parsedMin = params.minPrice ? Number(params.minPrice) : undefined;
  const parsedMax = params.maxPrice ? Number(params.maxPrice) : undefined;
  const requestedPage = Math.max(1, Number.parseInt(params.page ?? '1', 10) || 1);

  const { products, categories, brands, source, loadError, totalCount, page, pageSize } =
    await getMarketplaceProducts({
      query: params.q,
      category: params.category,
      brand: params.brand,
      grade: params.grade,
      testStatus: params.testStatus,
      inStockOnly: params.inStock === '1',
      minPrice: parsedMin !== undefined && Number.isFinite(parsedMin) ? parsedMin : undefined,
      maxPrice: parsedMax !== undefined && Number.isFinite(parsedMax) ? parsedMax : undefined,
      sort: params.sort ?? 'newest',
      page: requestedPage,
      pageSize: 12,
    });
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));

  const grades = Object.keys(CONDITION_GRADES) as ConditionGrade[];
  const testStatuses = Object.keys(TEST_STATUS_LABELS) as TestStatus[];
  const isSample = source === 'development_seed';

  const activeCategoryName =
    categories.find((c) => c.slug === params.category)?.name ?? params.category;
  const activeBrandName = brands.find((b) => b.slug === params.brand)?.name ?? params.brand;

  const activeChips: { label: string; clearHref: string }[] = [];
  if (params.q) {
    activeChips.push({
      label: `Search: "${params.q}"`,
      clearHref: buildFilterUrl(params, { q: undefined }),
    });
  }
  if (params.category) {
    activeChips.push({
      label: `Category: ${activeCategoryName}`,
      clearHref: buildFilterUrl(params, { category: undefined }),
    });
  }
  if (params.brand) {
    activeChips.push({
      label: `Brand: ${activeBrandName}`,
      clearHref: buildFilterUrl(params, { brand: undefined }),
    });
  }
  if (params.grade && params.grade in CONDITION_GRADES) {
    activeChips.push({
      label: CONDITION_GRADES[params.grade as ConditionGrade].shortLabel,
      clearHref: buildFilterUrl(params, { grade: undefined }),
    });
  }
  if (params.testStatus && params.testStatus in TEST_STATUS_LABELS) {
    activeChips.push({
      label: TEST_STATUS_LABELS[params.testStatus as TestStatus].label,
      clearHref: buildFilterUrl(params, { testStatus: undefined }),
    });
  }
  if (params.inStock === '1') {
    activeChips.push({
      label: 'In stock only',
      clearHref: buildFilterUrl(params, { inStock: undefined, page: undefined }),
    });
  }
  if (params.minPrice) {
    activeChips.push({
      label: `Min ৳${params.minPrice}`,
      clearHref: buildFilterUrl(params, { minPrice: undefined, page: undefined }),
    });
  }
  if (params.maxPrice) {
    activeChips.push({
      label: `Max ৳${params.maxPrice}`,
      clearHref: buildFilterUrl(params, { maxPrice: undefined, page: undefined }),
    });
  }

  return (
    <div className="min-h-screen bg-[#F8F6F2]">
      <div className="repart-grid-bg border-b border-[#E8E3DC] bg-white">
        <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 sm:py-12 lg:px-8">
          <span className="font-mono text-[10.5px] uppercase tracking-[0.12em] text-[#A83D42]">
            Marketplace · {isSample ? 'Sample Preview' : 'Verified Inventory'}
          </span>
          <h1 className="mt-2 font-serif text-4xl tracking-[-0.025em] text-[#171717] sm:text-5xl">
            Graded &amp; disclosed <span className="italic">spare parts</span>
          </h1>
          <p className="mt-2.5 max-w-2xl text-sm text-[#77736F]">
            Filter recovered components by category, brand, condition grade, and actual test status—no
            account required to browse. Need an unavailable part?{' '}
            <Link
              href="/request-part"
              className="font-medium text-[#A83D42] underline underline-offset-4 hover:text-[#8E2F34]"
            >
              Part requests
            </Link>
            .
          </p>

          {/* One-click category navigation strip */}
          {categories.length > 0 && (
            <nav
              aria-label="Filter by category"
              className="mt-6 flex flex-wrap items-center gap-2"
            >
              <Link
                href={buildFilterUrl(params, { category: undefined })}
                className={`rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors ${
                  !params.category
                    ? 'border-[#171717] bg-[#171717] text-[#F8F6F2]'
                    : 'border-[#E8E3DC] bg-white text-[#77736F] hover:border-[#171717]/40 hover:text-[#171717]'
                }`}
              >
                All Categories
              </Link>
              {categories.map((cat) => {
                const isActive = params.category === cat.slug;
                return (
                  <Link
                    key={cat.id}
                    href={buildFilterUrl(params, { category: cat.slug })}
                    className={`rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors ${
                      isActive
                        ? 'border-[#A83D42] bg-[#A83D42] text-white'
                        : 'border-[#E8E3DC] bg-white text-[#77736F] hover:border-[#A83D42]/45 hover:text-[#171717]'
                    }`}
                  >
                    {cat.name}
                  </Link>
                );
              })}
            </nav>
          )}
        </div>
      </div>

      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        {/* Liquid-glass GET Filter Form */}
        <form method="GET" action="/parts" className="glass-panel rounded-3xl p-4 sm:p-5">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-12">
            <div className="relative sm:col-span-2 lg:col-span-4">
              <Search className="pointer-events-none absolute top-2.5 left-3.5 h-4 w-4 text-[#77736F]" />
              <input
                type="search"
                name="q"
                list="parts-search-suggestions"
                defaultValue={params.q ?? ''}
                placeholder="Search part name, brand, category, or SKU..."
                aria-label="Search spare parts"
                className="w-full rounded-full border border-[#E8E3DC] bg-white py-2 pr-4 pl-10 text-sm text-[#171717] placeholder:text-[#77736F]/70 focus:border-[#A83D42] focus:outline-none"
              />
              <datalist id="parts-search-suggestions">
                {Array.from(
                  new Set([
                    ...brands.map((b) => b.name),
                    ...categories.map((c) => c.name),
                    ...products.map((p) => p.name),
                  ])
                )
                  .slice(0, 30)
                  .map((suggestion) => (
                    <option key={suggestion} value={suggestion} />
                  ))}
              </datalist>
            </div>

            <div className="lg:col-span-2">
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

            <div className="lg:col-span-2">
              <input
                type="search"
                name="brand"
                list="parts-brand-suggestions"
                defaultValue={params.brand ?? ''}
                placeholder="Brand (autocomplete)"
                aria-label="Filter by brand"
                className="w-full rounded-full border border-[#E8E3DC] bg-white px-3.5 py-2 text-xs font-medium text-[#171717] focus:border-[#A83D42] focus:outline-none"
              />
              <datalist id="parts-brand-suggestions">
                {brands.map((b) => (
                  <option key={b.slug} value={b.name} />
                ))}
              </datalist>
            </div>

            <div className="lg:col-span-2">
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

            <div className="lg:col-span-2">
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
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#E8E3DC]/80 pt-3">
            <div className="flex flex-wrap items-center gap-4">
              <label className="inline-flex items-center gap-1.5 text-xs text-[#77736F]">
                <span>Min ৳</span>
                <input
                  type="number"
                  name="minPrice"
                  min={0}
                  defaultValue={params.minPrice ?? ''}
                  aria-label="Minimum price in BDT"
                  className="w-24 rounded-full border border-[#E8E3DC] bg-white px-3 py-1 text-xs text-[#171717]"
                />
              </label>

              <label className="inline-flex items-center gap-1.5 text-xs text-[#77736F]">
                <span>Max ৳</span>
                <input
                  type="number"
                  name="maxPrice"
                  min={0}
                  defaultValue={params.maxPrice ?? ''}
                  aria-label="Maximum price in BDT"
                  className="w-24 rounded-full border border-[#E8E3DC] bg-white px-3 py-1 text-xs text-[#171717]"
                />
              </label>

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

              <label className="inline-flex items-center gap-2 text-xs text-[#77736F]">
                <span>Sort:</span>
                <select
                  name="sort"
                  defaultValue={params.sort ?? 'newest'}
                  aria-label="Sort products"
                  className="rounded-full border border-[#E8E3DC] bg-white px-3 py-1.5 text-xs font-medium text-[#171717] focus:border-[#A83D42] focus:outline-none"
                >
                  <option value="newest">Newest first</option>
                  <option value="price_asc">Price: Low to High</option>
                  <option value="price_desc">Price: High to Low</option>
                </select>
              </label>
            </div>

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

        {/* Active filter chips */}
        {activeChips.length > 0 && (
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <span className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#77736F]">
              Active:
            </span>
            {activeChips.map((chip) => (
              <Link
                key={chip.label}
                href={chip.clearHref}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#A83D42]/30 bg-white px-3 py-1 text-xs font-medium text-[#171717] transition-colors hover:border-[#A83D42] hover:text-[#A83D42]"
              >
                <span>{chip.label}</span>
                <X className="h-3 w-3" aria-hidden="true" />
              </Link>
            ))}
            <Link
              href="/parts"
              className="ml-1 font-mono text-[10.5px] uppercase tracking-[0.06em] text-[#77736F] hover:text-[#A83D42]"
            >
              Clear all
            </Link>
          </div>
        )}

        {/* Results Meta */}
        {!loadError && (
          <div className="mt-6 flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] uppercase tracking-[0.06em] text-[#77736F]">
            <span>
              Showing {products.length} of {totalCount} matching component
              {totalCount === 1 ? '' : 's'}
              {totalPages > 1 ? ` · Page ${page} of ${totalPages}` : ''}
            </span>
            <Link href="/categories" className="text-[#A83D42] hover:underline">
              Browse category pages →
            </Link>
          </div>
        )}

        {/* Real DB error state vs empty search state */}
        {loadError ? (
          <div
            role="alert"
            className="mt-6 rounded-3xl border border-[#A83D42]/35 bg-[#A83D42]/[0.05] p-10 text-center"
          >
            <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-white text-[#A83D42]">
              <AlertCircle className="h-5 w-5" aria-hidden="true" />
            </div>
            <h2 className="mt-4 font-serif text-2xl text-[#171717]">Catalog temporarily unavailable</h2>
            <p className="mx-auto mt-1.5 max-w-md text-sm text-[#8E2F34]">{loadError}</p>
            <div className="mt-6 flex justify-center gap-3">
              <Link
                href={buildFilterUrl(params, {})}
                className="rounded-full bg-[#171717] px-5 py-2 text-xs font-medium text-[#F8F6F2] transition-colors hover:bg-[#A83D42]"
              >
                Retry
              </Link>
              <Link
                href="/"
                className="rounded-full border border-[#E8E3DC] bg-white px-5 py-2 text-xs font-medium text-[#171717]"
              >
                Return Home
              </Link>
            </div>
          </div>
        ) : products.length === 0 ? (
          <div className="mt-6 rounded-3xl border border-[#E8E3DC] bg-white p-14 text-center">
            <h2 className="font-serif text-2xl text-[#171717]">No matching spare parts found</h2>
            <p className="mt-1.5 text-sm text-[#77736F]">
              Try clearing one or more filters, or broaden your search query.
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <Link
                href="/parts"
                className="rounded-full bg-[#171717] px-5 py-2 text-xs font-medium text-[#F8F6F2] transition-colors hover:bg-[#A83D42]"
              >
                Clear Filters
              </Link>
              <Link
                href="/request-part"
                className="rounded-full border border-[#E8E3DC] bg-white px-5 py-2 text-xs font-medium text-[#171717]"
              >
                Request a Part
              </Link>
            </div>
          </div>
        ) : (
          <>
            <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {products.map((product) => (
                <ProductCard key={product.id} product={product} isSampleData={isSample} />
              ))}
            </div>
            {totalPages > 1 && (
              <nav
                aria-label="Catalog pagination"
                className="mt-8 flex items-center justify-center gap-2 text-xs"
              >
                {page > 1 && (
                  <Link
                    href={buildFilterUrl(params, { page: String(page - 1) })}
                    className="rounded-full border border-[#E8E3DC] bg-white px-4 py-2 font-medium text-[#171717] hover:border-[#A83D42]"
                  >
                    Previous
                  </Link>
                )}
                <span className="px-2 font-mono text-[11px] text-[#77736F]">
                  Page {page} / {totalPages}
                </span>
                {page < totalPages && (
                  <Link
                    href={buildFilterUrl(params, { page: String(page + 1) })}
                    className="rounded-full border border-[#E8E3DC] bg-white px-4 py-2 font-medium text-[#171717] hover:border-[#A83D42]"
                  >
                    Next
                  </Link>
                )}
              </nav>
            )}
          </>
        )}
      </div>
    </div>
  );
}
