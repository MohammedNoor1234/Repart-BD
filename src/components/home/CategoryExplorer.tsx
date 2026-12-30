'use client';

import { useState } from 'react';
import Link from 'next/link';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight } from 'lucide-react';
import { ProductCard } from '@/components/marketplace/ProductCard';
import { EDITORIAL_EASE } from '@/components/motion/MotionPrimitives';
import type { ProductCategory, ProductSummary } from '@/types/domain';

interface CategoryExplorerProps {
  categories: ProductCategory[];
  products: ProductSummary[];
  dataSource: 'supabase' | 'development_seed';
}

export function CategoryExplorer({
  categories,
  products,
  dataSource,
}: CategoryExplorerProps) {
  const [activeSlug, setActiveSlug] = useState<string>('all');

  const visibleProducts =
    activeSlug === 'all'
      ? products.slice(0, 6)
      : products.filter((p) => p.categorySlug === activeSlug).slice(0, 6);

  const activeCategory = categories.find((c) => c.slug === activeSlug);

  return (
    <div>
      {/* Liquid-glass interactive category tabs */}
      <div className="glass-pill isolate inline-flex max-w-full flex-wrap items-center gap-1 rounded-2xl p-1.5 sm:rounded-full">
        <button
          type="button"
          onClick={() => setActiveSlug('all')}
          className={`relative rounded-full px-4 py-1.5 text-xs font-medium transition-colors ${
            activeSlug === 'all' ? 'text-[#F8F6F2]' : 'text-[#77736F] hover:text-[#171717]'
          }`}
        >
          {activeSlug === 'all' && (
            <motion.span
              layoutId="category-explorer-pill"
              transition={{ duration: 0.28, ease: EDITORIAL_EASE }}
              className="absolute inset-0 z-0 rounded-full bg-[#171717]"
            />
          )}
          <span className="relative z-10">All Categories</span>
        </button>

        {categories.map((cat) => {
          const isActive = activeSlug === cat.slug;
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => setActiveSlug(cat.slug)}
              className={`relative rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors ${
                isActive ? 'text-[#F8F6F2]' : 'text-[#77736F] hover:text-[#171717]'
              }`}
            >
              {isActive && (
                <motion.span
                  layoutId="category-explorer-pill"
                  transition={{ duration: 0.28, ease: EDITORIAL_EASE }}
                  className="absolute inset-0 z-0 rounded-full bg-[#A83D42]"
                />
              )}
              <span className="relative z-10">{cat.name}</span>
            </button>
          );
        })}
      </div>

      {/* Selected category description */}
      <div className="mt-5 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <p className="text-sm text-[#77736F]">
          {activeCategory
            ? activeCategory.description
            : 'Filter across recovered memory, storage drives, displays, power adapters, cooling units, and technician donor boards.'}
        </p>
        <div className="flex shrink-0 flex-wrap items-center gap-4">
          <Link
            href="/categories"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#171717] hover:text-[#A83D42]"
          >
            <span>All category pages</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
          <Link
            href={
              activeSlug === 'all'
                ? '/parts'
                : `/parts?category=${encodeURIComponent(activeSlug)}`
            }
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#A83D42] hover:text-[#8E2F34]"
          >
            <span>
              {activeCategory ? `Open ${activeCategory.name}` : 'Open full catalog'}
            </span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>
      </div>

      {/* Animated grid */}
      <AnimatePresence mode="wait">
        <motion.div
          key={activeSlug}
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.26, ease: EDITORIAL_EASE }}
          className="mt-7"
        >
          {visibleProducts.length === 0 ? (
            <div className="rounded-2xl border border-[#E8E3DC] bg-white p-10 text-center">
              <p className="font-serif text-xl text-[#171717]">
                No items listed in this category yet
              </p>
              <p className="mt-1.5 text-xs text-[#77736F]">
                Submit a sourcing request and our recovery lab will notify you when matching stock arrives.
              </p>
              <Link
                href="/request-part"
                className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-[#171717] px-4 py-2 text-xs font-medium text-[#F8F6F2]"
              >
                Request a Part
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {visibleProducts.map((product) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  isSampleData={dataSource === 'development_seed'}
                />
              ))}
            </div>
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
