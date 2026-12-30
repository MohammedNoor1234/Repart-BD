import { DEV_PRODUCTS } from '@/lib/data/dev-fixtures';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { buildPublicStorageUrl } from '@/lib/supabase/storage';
import type { ProductDetail, ProductSummary } from '@/types/domain';

export type RecommendationReason =
  | 'compatible_model'
  | 'same_category'
  | 'same_brand';

export interface RecommendedProductItem {
  product: ProductSummary;
  reason: RecommendationReason;
  reasonLabel: string;
}

export interface RecommendationCandidate {
  product: ProductSummary;
  status?: 'draft' | 'published' | 'archived';
  compatibilityKeys: string[];
}

function normalizeModelKey(brandName: string, modelName: string): string {
  return `${brandName.trim().toLowerCase()}::${modelName.trim().toLowerCase()}`;
}

/**
 * Pure recommendation ranker (strictly deterministic, zero invented compatibility claims):
 *   1. Explicitly matching `product_compatibility` brand+model keys.
 *   2. Same category.
 *   3. Same brand.
 * Excludes the current product, unpublished entries, and duplicate IDs.
 */
export function rankRelatedProducts(
  current: {
    id: string;
    categorySlug: string;
    brandSlug?: string | null;
    brandName?: string | null;
    compatibility: { brandName: string; modelName: string }[];
  },
  candidates: RecommendationCandidate[],
  limit = 4
): RecommendedProductItem[] {
  const currentCompatKeys = new Set(
    current.compatibility
      .map((c) => normalizeModelKey(c.brandName, c.modelName))
      .filter((k) => k !== '::')
  );
  const currentBrandKey = (current.brandSlug ?? current.brandName ?? '').trim().toLowerCase();

  const compatible: RecommendedProductItem[] = [];
  const sameCategory: RecommendedProductItem[] = [];
  const sameBrand: RecommendedProductItem[] = [];
  const seen = new Set<string>([current.id]);

  for (const cand of candidates) {
    if (cand.status && cand.status !== 'published') continue;
    const p = cand.product;
    if (!p.id || seen.has(p.id)) continue;

    const hasCompatMatch =
      currentCompatKeys.size > 0 &&
      cand.compatibilityKeys.some((key) => currentCompatKeys.has(key));

    if (hasCompatMatch) {
      seen.add(p.id);
      compatible.push({
        product: p,
        reason: 'compatible_model',
        reasonLabel: 'Compatible model',
      });
      continue;
    }

    if (p.categorySlug === current.categorySlug) {
      seen.add(p.id);
      sameCategory.push({
        product: p,
        reason: 'same_category',
        reasonLabel: 'Same category',
      });
      continue;
    }

    const candBrandKey = (p.brandSlug ?? p.brandName ?? '').trim().toLowerCase();
    if (currentBrandKey && candBrandKey && candBrandKey === currentBrandKey) {
      seen.add(p.id);
      sameBrand.push({
        product: p,
        reason: 'same_brand',
        reasonLabel: 'Same brand',
      });
    }
  }

  return [...compatible, ...sameCategory, ...sameBrand].slice(0, Math.max(0, limit));
}

interface RawCandidateRow {
  id: string;
  sku: string;
  slug: string;
  name: string;
  status?: 'draft' | 'published' | 'archived';
  price_bdt: number | string;
  stock_qty: number;
  min_stock_threshold?: number | null;
  condition_grade: ProductSummary['conditionGrade'];
  test_status: ProductSummary['testStatus'];
  test_notes: string;
  known_defects: string;
  warranty_days: number;
  return_eligible: boolean;
  compatibility_uncertain: boolean;
  short_description: string;
  is_featured: boolean;
  created_at?: string;
  product_categories: { name: string; slug: string } | { name: string; slug: string }[] | null;
  brands: { name: string; slug?: string } | { name: string; slug?: string }[] | null;
  product_images?: { id: string; storage_path: string; alt_text: string; is_primary: boolean }[] | null;
  product_compatibility?: { brand_name: string; model_name: string }[] | null;
}

function mapCandidate(row: RawCandidateRow): RecommendationCandidate {
  const cat = Array.isArray(row.product_categories)
    ? row.product_categories[0]
    : row.product_categories;
  const brand = Array.isArray(row.brands) ? row.brands[0] : row.brands;
  const images = row.product_images ?? [];
  const primaryImg = images.find((img) => img.is_primary) ?? images[0];
  const compat = row.product_compatibility ?? [];

  return {
    status: row.status ?? 'published',
    compatibilityKeys: compat.map((c) => normalizeModelKey(c.brand_name, c.model_name)),
    product: {
      id: row.id,
      sku: row.sku,
      slug: row.slug,
      name: row.name,
      categoryName: cat?.name ?? 'Spare Parts',
      categorySlug: cat?.slug ?? 'parts',
      brandName: brand?.name ?? null,
      brandSlug: brand?.slug ?? null,
      priceBdt: Number(row.price_bdt),
      stockQty: row.stock_qty,
      minStockThreshold:
        row.min_stock_threshold !== null && row.min_stock_threshold !== undefined
          ? Number(row.min_stock_threshold)
          : undefined,
      conditionGrade: row.condition_grade,
      testStatus: row.test_status,
      testNotes: row.test_notes ?? '',
      knownDefects: row.known_defects ?? '',
      warrantyDays: row.warranty_days ?? 0,
      returnEligible: Boolean(row.return_eligible),
      compatibilityUncertain: Boolean(row.compatibility_uncertain),
      shortDescription: row.short_description ?? '',
      isFeatured: Boolean(row.is_featured),
      primaryImageUrl: primaryImg
        ? buildPublicStorageUrl('product-images', primaryImg.storage_path)
        : null,
      createdAt: row.created_at,
    },
  };
}

export async function getRelatedCompatibleProducts(
  current: ProductDetail,
  limit = 4
): Promise<RecommendedProductItem[]> {
  if (!isSupabaseConfigured()) {
    const candidates: RecommendationCandidate[] = DEV_PRODUCTS.map((p) => ({
      product: p,
      status: 'published',
      compatibilityKeys: p.compatibility.map((c) => normalizeModelKey(c.brandName, c.modelName)),
    }));
    return rankRelatedProducts(current, candidates, limit);
  }

  try {
    const supabase = await createServerSupabaseClient();
    const { data, error } = await supabase
      .from('products')
      .select(
        'id, sku, slug, name, status, price_bdt, stock_qty, min_stock_threshold, condition_grade, test_status, test_notes, known_defects, warranty_days, return_eligible, compatibility_uncertain, short_description, is_featured, created_at, product_categories(name, slug), brands(name, slug), product_images(id, storage_path, alt_text, is_primary), product_compatibility(brand_name, model_name)'
      )
      .eq('status', 'published')
      .neq('id', current.id)
      .order('is_featured', { ascending: false })
      .order('created_at', { ascending: false })
      .limit(48);

    if (error || !Array.isArray(data)) return [];
    const candidates = (data as RawCandidateRow[]).map(mapCandidate);
    return rankRelatedProducts(current, candidates, limit);
  } catch {
    return [];
  }
}
