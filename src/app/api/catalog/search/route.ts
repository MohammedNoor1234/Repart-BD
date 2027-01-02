import { NextResponse } from 'next/server';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { createPublicSupabaseClient } from '@/lib/supabase/public';
import { sanitizePostgrestSearch } from '@/lib/supabase/search';
import { buildPublicStorageUrl } from '@/lib/supabase/storage';
import { DEV_PRODUCTS } from '@/lib/data/dev-fixtures';

export const dynamic = 'force-dynamic';

export interface LiveSearchResult {
  id: string;
  sku: string;
  slug: string;
  name: string;
  categoryName: string;
  brandName: string | null;
  modelName: string | null;
  priceBdt: number;
  conditionGrade: string;
  stockQty: number;
  primaryImageUrl: string | null;
}

/**
 * Live database-backed search endpoint for storefront autocomplete.
 * Searches published, non-deleted products by name, brand, model, category, and SKU.
 * Never returns dummy data when Supabase is configured.
 */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const rawQ = String(searchParams.get('q') ?? '').trim();
  const safe = sanitizePostgrestSearch(rawQ, 60);

  if (safe.length < 2) {
    return NextResponse.json(
      { results: [] as LiveSearchResult[], query: safe },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  }

  if (!isSupabaseConfigured()) {
    const lower = safe.toLowerCase();
    const matches = DEV_PRODUCTS.filter((p) =>
      [p.name, p.sku, p.categoryName, p.brandName ?? '', p.shortDescription]
        .join(' ')
        .toLowerCase()
        .includes(lower)
    )
      .slice(0, 8)
      .map<LiveSearchResult>((p) => ({
        id: p.id,
        sku: p.sku,
        slug: p.slug,
        name: p.name,
        categoryName: p.categoryName,
        brandName: p.brandName,
        modelName: p.modelName ?? null,
        priceBdt: p.priceBdt,
        conditionGrade: p.conditionGrade,
        stockQty: p.stockQty,
        primaryImageUrl: p.primaryImageUrl,
      }));
    return NextResponse.json(
      { results: matches, query: safe },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  }

  try {
    const supabase = createPublicSupabaseClient();
    const lower = safe.toLowerCase();

    const [brandsRes, catsRes, compatRes] = await Promise.all([
      supabase.from('brands').select('id, name, slug').eq('is_active', true),
      supabase.from('product_categories').select('id, name, slug').eq('is_active', true),
      supabase
        .from('product_compatibility')
        .select('product_id')
        .or(`brand_name.ilike.%${safe}%,model_name.ilike.%${safe}%`)
        .limit(20),
    ]);

    const brandIds = (brandsRes.data ?? [])
      .filter((b) => b.name.toLowerCase().includes(lower) || b.slug.toLowerCase().includes(lower))
      .map((b) => b.id)
      .slice(0, 10);

    const catIds = (catsRes.data ?? [])
      .filter((c) => c.name.toLowerCase().includes(lower) || c.slug.toLowerCase().includes(lower))
      .map((c) => c.id)
      .slice(0, 10);

    const compatIds = (compatRes.data ?? [])
      .map((r) => String(r.product_id))
      .filter((id) => /^[0-9a-f-]{36}$/i.test(id));

    const clauses = [
      `name.ilike.%${safe}%`,
      `sku.ilike.%${safe}%`,
      `short_description.ilike.%${safe}%`,
    ];
    if (brandIds.length > 0) clauses.push(`brand_id.in.(${brandIds.join(',')})`);
    if (catIds.length > 0) clauses.push(`category_id.in.(${catIds.join(',')})`);
    if (compatIds.length > 0) clauses.push(`id.in.(${compatIds.join(',')})`);

    let query = supabase
      .from('products')
      .select(
        'id, sku, slug, name, price_bdt, stock_qty, condition_grade, short_description, product_categories(name), brands(name), product_images(storage_path, is_primary)'
      )
      .eq('status', 'published')
      .is('deleted_at', null)
      .or(clauses.join(','))
      .limit(12);

    let { data, error } = await query;

    // Graceful fallback if deleted_at column isn't present in an older DB
    if (error && (error.code === '42703' || error.message?.includes('deleted_at'))) {
      query = supabase
        .from('products')
        .select(
          'id, sku, slug, name, price_bdt, stock_qty, condition_grade, short_description, product_categories(name), brands(name), product_images(storage_path, is_primary)'
        )
        .eq('status', 'published')
        .or(clauses.join(','))
        .limit(12);
      const retry = await query;
      data = retry.data;
      error = retry.error;
    }

    if (error) {
      throw error;
    }

    // Prioritize exact/prefix name or SKU matches first
    const mapped: LiveSearchResult[] = (data ?? []).map((r) => {
      const cat = Array.isArray(r.product_categories)
        ? r.product_categories[0]
        : r.product_categories;
      const brand = Array.isArray(r.brands) ? r.brands[0] : r.brands;
      const imgs = (r.product_images ?? []) as { storage_path: string; is_primary: boolean }[];
      const primary = imgs.find((i) => i.is_primary) ?? imgs[0];
      return {
        id: r.id,
        sku: r.sku,
        slug: r.slug,
        name: r.name,
        categoryName: (cat as { name?: string } | null)?.name ?? 'Spare Parts',
        brandName: (brand as { name?: string } | null)?.name ?? null,
        modelName: null,
        priceBdt: Number(r.price_bdt),
        conditionGrade: r.condition_grade,
        stockQty: Number(r.stock_qty ?? 0),
        primaryImageUrl: primary ? buildPublicStorageUrl('product-images', primary.storage_path) : null,
      };
    });

    mapped.sort((a, b) => {
      const score = (x: LiveSearchResult) => {
        const nl = x.name.toLowerCase();
        const sl = x.sku.toLowerCase();
        if (sl === lower || nl === lower) return 0;
        if (sl.startsWith(lower) || nl.startsWith(lower)) return 1;
        if (nl.includes(lower)) return 2;
        return 3;
      };
      return score(a) - score(b);
    });

    return NextResponse.json(
      { results: mapped.slice(0, 8), query: safe },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err) {
    console.error('Live search error:', err);
    return NextResponse.json(
      { results: [], query: safe, error: 'Search temporarily unavailable.' },
      { status: 500, headers: { 'Cache-Control': 'no-store' } }
    );
  }
}
