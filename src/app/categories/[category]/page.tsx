import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import {
  CategoryCatalogShell,
  type CategoryViewQuery,
} from '@/components/marketplace/CategoryCatalogShell';
import { findCategoryTaxonomy } from '@/lib/catalog/taxonomy';
import { getPublishedCatalogSnapshot } from '@/lib/data/repository';

export const dynamic = 'force-dynamic';

interface Props {
  params: Promise<{ category: string }>;
  searchParams: Promise<CategoryViewQuery>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { category: slug } = await params;
  const cat = findCategoryTaxonomy(slug);
  if (!cat) return { title: 'Category Not Found' };
  return {
    title: `${cat.name} | Categories`,
    description: cat.description,
  };
}

export default async function CategoryDetailPage({ params, searchParams }: Props) {
  const { category: slug } = await params;
  const category = findCategoryTaxonomy(slug);
  if (!category) notFound();

  const query = await searchParams;
  const snapshot = await getPublishedCatalogSnapshot();

  return (
    <CategoryCatalogShell
      category={category}
      allProducts={snapshot.products}
      brands={snapshot.brands}
      query={query}
      isSample={snapshot.source === 'development_seed'}
      loadError={snapshot.loadError}
    />
  );
}
