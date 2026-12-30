import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import {
  CategoryCatalogShell,
  type CategoryViewQuery,
} from '@/components/marketplace/CategoryCatalogShell';
import { findSubcategoryTaxonomy } from '@/lib/catalog/taxonomy';
import { getPublishedCatalogSnapshot } from '@/lib/data/repository';

export const dynamic = 'force-dynamic';

interface Props {
  params: Promise<{ category: string; subcategory: string }>;
  searchParams: Promise<CategoryViewQuery>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { category, subcategory } = await params;
  const found = findSubcategoryTaxonomy(category, subcategory);
  if (!found) return { title: 'Subcategory Not Found' };
  return {
    title: `${found.subcategory.name} — ${found.category.name}`,
    description: found.subcategory.description,
  };
}

export default async function SubcategoryDetailPage({ params, searchParams }: Props) {
  const { category, subcategory } = await params;
  const found = findSubcategoryTaxonomy(category, subcategory);
  if (!found) notFound();

  const query = await searchParams;
  const snapshot = await getPublishedCatalogSnapshot();

  return (
    <CategoryCatalogShell
      category={found.category}
      subcategory={found.subcategory}
      allProducts={snapshot.products}
      brands={snapshot.brands}
      query={query}
      isSample={snapshot.source === 'development_seed'}
      loadError={snapshot.loadError}
    />
  );
}
