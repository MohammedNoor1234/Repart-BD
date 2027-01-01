import type { Metadata } from 'next';
import Link from 'next/link';
import { AlertCircle, ArrowRight, ChevronRight, Layers } from 'lucide-react';
import { getPublishedCatalogSnapshot } from '@/lib/data/repository';
import {
  CATEGORY_TAXONOMY,
  filterProductsByTaxonomy,
} from '@/lib/catalog/taxonomy';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Categories',
  description:
    'Browse all RePart BD spare-part categories and subcategories across Mobile Phone Parts, Laptop & Desktop, TV & Monitor, Home Appliance, and Other Electronics.',
};

export default async function CategoriesIndexPage() {
  const { products, source, loadError } = await getPublishedCatalogSnapshot();
  const isSample = source === 'development_seed';

  return (
    <div className="min-h-screen bg-[#F8F6F2]">
      <div className="repart-grid-bg border-b border-[#E8E3DC] bg-white">
        <div className="mx-auto max-w-[1384px] px-5 py-10 sm:px-7 sm:py-12 lg:px-10">
          <nav aria-label="Breadcrumb" className="mb-4 flex items-center gap-1.5 text-xs text-[#77736F]">
            <Link href="/" className="hover:text-[#171717]">
              Home
            </Link>
            <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="font-medium text-[#171717]">Categories</span>
          </nav>

          <span className="font-mono text-[10.5px] uppercase tracking-[0.12em] text-[#A83D42]">
            Hardware Taxonomy · {isSample ? 'Sample Development Seed' : 'Verified Inventory'}
          </span>
          <h1 className="mt-2 font-serif text-4xl tracking-[-0.025em] text-[#171717] sm:text-5xl">
            Browse by <span className="italic">category</span>
          </h1>
          <p className="mt-2.5 max-w-2xl text-sm text-[#77736F]">
            Explore dedicated category and subcategory pages backed strictly by real published
            inventory. Categories with no stock yet show an honest empty state and sourcing link.
          </p>
        </div>
      </div>

      <div className="mx-auto max-w-[1384px] px-5 py-10 sm:px-7 lg:px-10">
        {loadError && (
          <div
            role="alert"
            className="mb-6 flex items-start gap-2.5 rounded-2xl border border-[#A83D42]/35 bg-[#A83D42]/[0.06] p-4 text-xs text-[#8E2F34]"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{loadError}</span>
          </div>
        )}

        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          {CATEGORY_TAXONOMY.map((cat) => {
            const catCount = loadError ? null : filterProductsByTaxonomy(products, cat).length;

            return (
              <section
                key={cat.slug}
                className="flex flex-col justify-between rounded-3xl border border-[#E8E3DC] bg-white p-6 sm:p-7"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#F8F6F2] text-[#A83D42]">
                        <Layers className="h-4 w-4" aria-hidden="true" />
                      </span>
                      <div>
                        <Link
                          href={`/categories/${cat.slug}`}
                          className="font-serif text-2xl text-[#171717] transition-colors hover:text-[#A83D42]"
                        >
                          {cat.name}
                        </Link>
                        {catCount !== null && (
                          <p className="font-mono text-[10.5px] uppercase tracking-[0.06em] text-[#77736F]">
                            {catCount} listed part{catCount === 1 ? '' : 's'}
                          </p>
                        )}
                      </div>
                    </div>
                    <Link
                      href={`/categories/${cat.slug}`}
                      className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[#E8E3DC] bg-[#F8F6F2] px-3 py-1.5 text-[11px] font-medium text-[#171717] hover:border-[#A83D42] hover:text-[#A83D42]"
                    >
                      <span>View all</span>
                      <ArrowRight className="h-3 w-3" aria-hidden="true" />
                    </Link>
                  </div>

                  <p className="mt-3 text-xs leading-relaxed text-[#77736F]">{cat.description}</p>

                  <div className="mt-5 flex flex-wrap gap-2">
                    {cat.subcategories.map((sub) => {
                      const subCount = loadError
                        ? null
                        : filterProductsByTaxonomy(products, cat, sub).length;
                      return (
                        <Link
                          key={sub.slug}
                          href={`/categories/${cat.slug}/${sub.slug}`}
                          className="inline-flex items-center gap-1.5 rounded-full border border-[#E8E3DC] bg-[#F8F6F2]/75 px-3 py-1.5 text-xs font-medium text-[#242323] transition-colors hover:border-[#A83D42] hover:bg-white hover:text-[#A83D42]"
                        >
                          <span>{sub.name}</span>
                          {subCount !== null && (
                            <span className="font-mono text-[10px] text-[#77736F]">
                              ({subCount})
                            </span>
                          )}
                        </Link>
                      );
                    })}
                  </div>
                </div>
              </section>
            );
          })}
        </div>

        <div className="mt-10 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#E8E3DC] bg-white p-6">
          <div>
            <h2 className="font-serif text-2xl text-[#171717]">Looking for something specific?</h2>
            <p className="mt-1 text-xs text-[#77736F]">
              Search by product name, brand, model, or price across all published spare parts.
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <Link
              href="/parts"
              className="rounded-full bg-[#171717] px-5 py-2 text-xs font-medium text-[#F8F6F2] hover:bg-[#A83D42]"
            >
              Open Full Marketplace
            </Link>
            <Link
              href="/request-part"
              className="rounded-full border border-[#E8E3DC] px-5 py-2 text-xs font-medium text-[#171717] hover:border-[#A83D42]"
            >
              Request a Part
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
