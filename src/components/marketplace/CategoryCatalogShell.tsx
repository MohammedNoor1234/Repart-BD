import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
import { FilterSelect } from '@/components/marketplace/FilterSelect';
import { ProductCard } from '@/components/marketplace/ProductCard';
import { SlidingFilterPills } from '@/components/marketplace/SlidingFilterPills';
import {
  CATEGORY_TAXONOMY,
  filterProductsByTaxonomy,
  type CategoryTaxonomyDef,
  type SubcategoryDef,
} from '@/lib/catalog/taxonomy';
import { CONDITION_GRADES, TEST_STATUS_LABELS } from '@/lib/domain/grades';
import type { BrandSummary, ConditionGrade, ProductSummary, TestStatus } from '@/types/domain';

export interface CategoryViewQuery {
  q?: string;
  brand?: string;
  grade?: string;
  testStatus?: string;
  inStock?: string;
  minPrice?: string;
  maxPrice?: string;
  sort?: string;
}

export function applyCategoryProductFilters(
  products: ProductSummary[],
  query: CategoryViewQuery
): ProductSummary[] {
  let items = [...products];

  if (query.q?.trim()) {
    const q = query.q.trim().toLowerCase();
    items = items.filter((p) =>
      [p.name, p.sku, p.brandName ?? '', p.categoryName, p.shortDescription]
        .join(' ')
        .toLowerCase()
        .includes(q)
    );
  }
  if (query.brand?.trim()) {
    const b = query.brand.trim().toLowerCase();
    items = items.filter(
      (p) => (p.brandSlug ?? '').toLowerCase() === b || (p.brandName ?? '').toLowerCase().includes(b)
    );
  }
  if (query.grade) {
    items = items.filter((p) => p.conditionGrade === query.grade);
  }
  if (query.testStatus) {
    items = items.filter((p) => p.testStatus === query.testStatus);
  }
  if (query.inStock === '1') {
    items = items.filter((p) => p.stockQty > 0);
  }
  const minP = query.minPrice ? Number(query.minPrice) : NaN;
  if (Number.isFinite(minP) && minP >= 0) {
    items = items.filter((p) => p.priceBdt >= minP);
  }
  const maxP = query.maxPrice ? Number(query.maxPrice) : NaN;
  if (Number.isFinite(maxP) && maxP >= 0) {
    items = items.filter((p) => p.priceBdt <= maxP);
  }
  if (query.sort === 'price_asc') {
    items.sort((a, b) => a.priceBdt - b.priceBdt);
  } else if (query.sort === 'price_desc') {
    items.sort((a, b) => b.priceBdt - a.priceBdt);
  } else {
    items.sort((a, b) => (b.createdAt ?? '').localeCompare(a.createdAt ?? ''));
  }

  return items;
}

export function CategoryCatalogShell({
  category,
  subcategory,
  allProducts,
  brands,
  query,
  isSample,
  loadError,
}: {
  category: CategoryTaxonomyDef;
  subcategory?: SubcategoryDef;
  allProducts: ProductSummary[];
  brands: BrandSummary[];
  query: CategoryViewQuery;
  isSample: boolean;
  loadError?: string | null;
}) {
  const basePath = subcategory
    ? `/categories/${category.slug}/${subcategory.slug}`
    : `/categories/${category.slug}`;
  const scopedProducts = filterProductsByTaxonomy(allProducts, category, subcategory);
  const filtered = applyCategoryProductFilters(scopedProducts, query);
  const grades = Object.keys(CONDITION_GRADES) as ConditionGrade[];
  const testStatuses = Object.keys(TEST_STATUS_LABELS) as TestStatus[];

  return (
    <div className="min-h-screen bg-[#F8F6F2]">
      <div className="repart-grid-bg border-b border-[#E8E3DC] bg-white">
        <div className="mx-auto max-w-[1384px] px-5 py-10 sm:px-7 sm:py-12 lg:px-10">
          <nav
            aria-label="Breadcrumb"
            className="mb-4 flex flex-wrap items-center gap-1.5 text-xs text-[#77736F]"
          >
            <Link href="/" className="hover:text-[#171717]">
              Home
            </Link>
            <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
            <Link href="/categories" className="hover:text-[#171717]">
              Categories
            </Link>
            <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
            {subcategory ? (
              <>
                <Link href={`/categories/${category.slug}`} className="hover:text-[#171717]">
                  {category.name}
                </Link>
                <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="font-medium text-[#171717]">{subcategory.name}</span>
              </>
            ) : (
              <span className="font-medium text-[#171717]">{category.name}</span>
            )}
          </nav>

          <span className="font-mono text-[10.5px] uppercase tracking-[0.12em] text-[#A83D42]">
            {isSample ? 'Sample Preview' : 'Verified Inventory'} · {category.name}
          </span>
          <h1 className="mt-2 font-serif text-4xl tracking-[-0.025em] text-[#171717] sm:text-5xl">
            {subcategory ? subcategory.name : category.name}
          </h1>
          <p className="mt-2.5 max-w-2xl text-sm text-[#77736F]">
            {subcategory ? subcategory.description : category.description}
          </p>

          {/* Subcategory sliding pill strip */}
          <div className="mt-6">
            <SlidingFilterPills
              ariaLabel={`${category.name} subcategories`}
              layoutId={`cat-sub-pill-${category.slug}`}
              items={[
                {
                  key: 'all',
                  label: `All ${category.name}`,
                  href: `/categories/${category.slug}`,
                  active: !subcategory,
                  tone: 'dark',
                },
                ...category.subcategories.map((sub) => {
                  const count = loadError
                    ? null
                    : filterProductsByTaxonomy(allProducts, category, sub).length;
                  return {
                    key: sub.slug,
                    label: `${sub.name}${count !== null ? ` (${count})` : ''}`,
                    href: `/categories/${category.slug}/${sub.slug}`,
                    active: subcategory?.slug === sub.slug,
                    tone: 'red' as const,
                  };
                }),
              ]}
            />
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-[1384px] px-5 py-8 sm:px-7 lg:px-10">
        {/* Shareable GET filter bar — elevated stacking context so popovers render above cards */}
        <form method="GET" action={basePath} className="glass-panel relative z-30 rounded-3xl p-4 sm:p-5">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6">
            <input
              type="search"
              name="q"
              defaultValue={query.q ?? ''}
              placeholder="Search name, model, SKU..."
              aria-label="Search within category"
              className="rounded-full border border-[#E8E3DC] bg-white px-4 py-2 text-xs text-[#171717] focus:border-[#A83D42] focus:outline-none sm:col-span-2"
            />
            <div>
              <input
                type="search"
                name="brand"
                list="cat-brand-suggestions"
                defaultValue={query.brand ?? ''}
                placeholder="Brand (autocomplete)"
                aria-label="Filter by brand"
                className="w-full rounded-full border border-[#E8E3DC] bg-white px-4 py-2 text-xs text-[#171717] focus:border-[#A83D42] focus:outline-none"
              />
              <datalist id="cat-brand-suggestions">
                {brands.map((b) => (
                  <option key={b.slug} value={b.name} />
                ))}
              </datalist>
            </div>
            <FilterSelect
              name="grade"
              ariaLabel="Filter by grade"
              defaultValue={query.grade ?? ''}
              options={[
                { value: '', label: 'All Grades (A–E)' },
                ...grades.map((g) => ({
                  value: g,
                  label: CONDITION_GRADES[g].shortLabel,
                  description: CONDITION_GRADES[g].title.split('—')[1]?.trim() ?? CONDITION_GRADES[g].title,
                  dotClass:
                    g === 'A'
                      ? 'bg-[#849B83]'
                      : g === 'B'
                        ? 'bg-[#5E8275]'
                        : g === 'C'
                          ? 'bg-amber-500'
                          : g === 'D'
                            ? 'bg-[#A83D42]'
                            : 'bg-[#77736F]',
                })),
              ]}
            />
            <FilterSelect
              name="testStatus"
              ariaLabel="Filter by test status"
              defaultValue={query.testStatus ?? ''}
              options={[
                { value: '', label: 'All Test States' },
                ...testStatuses.map((ts) => ({
                  value: ts,
                  label: TEST_STATUS_LABELS[ts].label,
                  dotClass: TEST_STATUS_LABELS[ts].dotClass,
                })),
              ]}
            />
            <FilterSelect
              name="sort"
              ariaLabel="Sort products"
              defaultValue={query.sort ?? 'newest'}
              options={[
                { value: 'newest', label: 'Newest first' },
                { value: 'price_asc', label: 'Price: Low to High' },
                { value: 'price_desc', label: 'Price: High to Low' },
              ]}
            />
          </div>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-[#E8E3DC]/80 pt-3 text-xs">
            <div className="flex flex-wrap items-center gap-3">
              <label className="inline-flex items-center gap-1.5 text-[#77736F]">
                <span>Min ৳</span>
                <input
                  type="number"
                  name="minPrice"
                  min={0}
                  defaultValue={query.minPrice ?? ''}
                  className="w-24 rounded-full border border-[#E8E3DC] bg-white px-3 py-1 text-xs text-[#171717]"
                />
              </label>
              <label className="inline-flex items-center gap-1.5 text-[#77736F]">
                <span>Max ৳</span>
                <input
                  type="number"
                  name="maxPrice"
                  min={0}
                  defaultValue={query.maxPrice ?? ''}
                  className="w-24 rounded-full border border-[#E8E3DC] bg-white px-3 py-1 text-xs text-[#171717]"
                />
              </label>
              <label className="inline-flex items-center gap-2 font-medium text-[#242323]">
                <input
                  type="checkbox"
                  name="inStock"
                  value="1"
                  defaultChecked={query.inStock === '1'}
                  className="h-4 w-4 accent-[#A83D42]"
                />
                <span>In stock only</span>
              </label>
            </div>
            <div className="flex items-center gap-2">
              <Link
                href={basePath}
                className="rounded-full border border-[#E8E3DC] bg-white px-4 py-1.5 text-xs font-medium text-[#77736F] hover:text-[#171717]"
              >
                Clear
              </Link>
              <button
                type="submit"
                className="rounded-full bg-[#171717] px-5 py-1.5 text-xs font-medium text-[#F8F6F2] hover:bg-[#A83D42]"
              >
                Apply
              </button>
            </div>
          </div>
        </form>

        {/* Cross-category switcher */}
        <div className="mt-5 flex flex-wrap items-center gap-2 text-[11px] text-[#77736F]">
          <span className="font-mono uppercase tracking-[0.06em]">Other categories:</span>
          {CATEGORY_TAXONOMY.filter((c) => c.slug !== category.slug).map((c) => (
            <Link
              key={c.slug}
              href={`/categories/${c.slug}`}
              className="rounded-full border border-[#E8E3DC] bg-white px-2.5 py-0.5 hover:border-[#A83D42] hover:text-[#A83D42]"
            >
              {c.name}
            </Link>
          ))}
        </div>

        <p className="mt-5 font-mono text-[11px] uppercase tracking-[0.06em] text-[#77736F]">
          Showing {filtered.length} real published component{filtered.length === 1 ? '' : 's'}
        </p>

        {loadError ? (
          <div
            role="alert"
            className="mt-5 rounded-3xl border border-[#A83D42]/35 bg-[#A83D42]/[0.05] p-10 text-center text-sm text-[#8E2F34]"
          >
            {loadError}
          </div>
        ) : filtered.length === 0 ? (
          <div className="mt-5 rounded-3xl border border-[#E8E3DC] bg-white p-12 text-center">
            <h2 className="font-serif text-2xl text-[#171717]">
              No matching parts listed in {subcategory ? subcategory.name : category.name} yet
            </h2>
            <p className="mx-auto mt-1.5 max-w-md text-xs text-[#77736F]">
              We only display real verified database inventory. Submit a part request and our Dhaka
              team will source it for you.
            </p>
            <div className="mt-5 flex flex-wrap justify-center gap-2.5">
              <Link
                href={basePath}
                className="rounded-full border border-[#E8E3DC] px-4 py-2 text-xs font-medium text-[#171717]"
              >
                Clear Filters
              </Link>
              <Link
                href="/request-part"
                className="rounded-full bg-[#171717] px-5 py-2 text-xs font-medium text-[#F8F6F2] hover:bg-[#A83D42]"
              >
                Request a Part
              </Link>
            </div>
          </div>
        ) : (
          <div className="relative z-0 mt-5 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map((product) => (
              <ProductCard key={product.id} product={product} isSampleData={isSample} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
