import { NextResponse } from 'next/server';
import { DEV_PRODUCTS } from '@/lib/data/dev-fixtures';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { buildPublicStorageUrl } from '@/lib/supabase/storage';
import { sanitizeWishlistSlugs } from '@/lib/wishlist/storage';
import type { ProductSummary } from '@/types/domain';

export const dynamic = 'force-dynamic';

/**
 * Public read-only rehydration endpoint for browser-local wishlist slugs.
 * Strictly returns published catalog fields only (zero PII, zero mutations, max 50 items).
 */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const raw = url.searchParams.get('slugs') ?? '';
  const slugs = sanitizeWishlistSlugs(raw.split(',').filter(Boolean));
  if (slugs.length === 0) {
    return NextResponse.json({ products: [] });
  }

  if (!isSupabaseConfigured()) {
    const set = new Set(slugs);
    const products: ProductSummary[] = DEV_PRODUCTS.filter((p) => set.has(p.slug.toLowerCase()));
    return NextResponse.json({ products }, { headers: { 'Cache-Control': 'no-store' } });
  }

  try {
    const supabase = await createServerSupabaseClient();
    const { data, error } = await supabase
      .from('products')
      .select(
        'id, sku, slug, name, price_bdt, stock_qty, min_stock_threshold, condition_grade, test_status, test_notes, known_defects, warranty_days, return_eligible, compatibility_uncertain, short_description, is_featured, created_at, product_categories(name, slug), brands(name, slug), product_images(id, storage_path, alt_text, is_primary)'
      )
      .eq('status', 'published')
      .in('slug', slugs)
      .limit(50);

    if (error) {
      return NextResponse.json({ error: 'Unable to load saved items.' }, { status: 503 });
    }

    const orderMap = new Map(slugs.map((s, idx) => [s, idx]));
    const products: ProductSummary[] = (data ?? [])
      .map((row) => {
        const cat = Array.isArray(row.product_categories)
          ? row.product_categories[0]
          : row.product_categories;
        const brand = Array.isArray(row.brands) ? row.brands[0] : row.brands;
        const images = (row.product_images ?? []) as {
          id: string;
          storage_path: string;
          alt_text: string;
          is_primary: boolean;
        }[];
        const primaryImg = images.find((img) => img.is_primary) ?? images[0];
        return {
          id: String(row.id),
          sku: String(row.sku),
          slug: String(row.slug),
          name: String(row.name),
          categoryName: cat?.name ?? 'Spare Parts',
          categorySlug: cat?.slug ?? 'parts',
          brandName: brand?.name ?? null,
          brandSlug: brand?.slug ?? null,
          priceBdt: Number(row.price_bdt),
          stockQty: Number(row.stock_qty ?? 0),
          minStockThreshold:
            row.min_stock_threshold !== null && row.min_stock_threshold !== undefined
              ? Number(row.min_stock_threshold)
              : undefined,
          conditionGrade: row.condition_grade as ProductSummary['conditionGrade'],
          testStatus: row.test_status as ProductSummary['testStatus'],
          testNotes: String(row.test_notes ?? ''),
          knownDefects: String(row.known_defects ?? ''),
          warrantyDays: Number(row.warranty_days ?? 0),
          returnEligible: Boolean(row.return_eligible),
          compatibilityUncertain: Boolean(row.compatibility_uncertain),
          shortDescription: String(row.short_description ?? ''),
          isFeatured: Boolean(row.is_featured),
          primaryImageUrl: primaryImg
            ? buildPublicStorageUrl('product-images', primaryImg.storage_path)
            : null,
          createdAt: row.created_at ? String(row.created_at) : undefined,
        };
      })
      .sort(
        (a, b) =>
          (orderMap.get(a.slug.toLowerCase()) ?? 999) -
          (orderMap.get(b.slug.toLowerCase()) ?? 999)
      );

    return NextResponse.json({ products }, { headers: { 'Cache-Control': 'no-store' } });
  } catch {
    return NextResponse.json({ error: 'Unable to load saved items.' }, { status: 503 });
  }
}
