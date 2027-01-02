import { unstable_cache } from 'next/cache';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { createPublicSupabaseClient } from '@/lib/supabase/public';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { sanitizePostgrestSearch } from '@/lib/supabase/search';
import { buildPublicStorageUrl } from '@/lib/supabase/storage';
import type {
  BrandSettings,
  BrandSummary,
  FaqEntry,
  ProductCategory,
  ProductCompatibilityItem,
  ProductDetail,
  ProductImageItem,
  ProductSummary,
} from '@/types/domain';
import {
  DEV_BRANDS,
  DEV_BRAND_SETTINGS,
  DEV_CATEGORIES,
  DEV_FAQS,
  DEV_PRODUCTS,
} from './dev-fixtures';

export interface HomepageDataResult {
  source: 'supabase' | 'development_seed';
  brand: BrandSettings;
  categories: ProductCategory[];
  featuredProducts: ProductSummary[];
  recentProducts: ProductSummary[];
  faqs: FaqEntry[];
}

export interface MarketplaceFilterParams {
  query?: string;
  category?: string;
  brand?: string;
  grade?: string;
  testStatus?: string;
  inStockOnly?: boolean;
  minPrice?: number;
  maxPrice?: number;
  sort?: 'newest' | 'price_asc' | 'price_desc';
  page?: number;
  pageSize?: number;
}

/**
 * Pure brand matcher supporting exact slug/name matches first, then safe partial substring matching
 * (e.g., "del" -> "Dell") while sanitizing PostgREST filter syntax characters.
 */
export function findMatchingBrandIds<T extends { id: string; name: string; slug: string }>(
  brands: T[],
  rawBrandFilter: string
): string[] {
  const safe = sanitizePostgrestSearch(rawBrandFilter, 60).toLowerCase();
  if (!safe) return [];
  const exact = brands.filter(
    (b) => b.slug.toLowerCase() === safe || b.name.toLowerCase() === safe
  );
  if (exact.length > 0) {
    return exact.map((b) => b.id);
  }
  return brands
    .filter((b) => b.name.toLowerCase().includes(safe) || b.slug.toLowerCase().includes(safe))
    .map((b) => b.id);
}

interface ProductRow {
  id: string;
  sku: string;
  slug: string;
  name: string;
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
  description?: string;
  shipping_info?: string;
  is_featured: boolean;
  is_recent_drop?: boolean | null;
  published_at?: string | null;
  model_name?: string | null;
  product_type?: string | null;
  specifications?: Record<string, string> | null;
  features?: string | null;
  additional_notes?: string | null;
  created_at?: string;
  product_categories: { name: string; slug: string } | { name: string; slug: string }[] | null;
  brands: { name: string; slug?: string } | { name: string; slug?: string }[] | null;
  product_images?: { id: string; storage_path: string; alt_text: string; is_primary: boolean }[] | null;
  product_compatibility?: { id: string; brand_name: string; model_name: string; notes: string }[] | null;
}

const PRODUCT_EXTENDED_COLS =
  'id, sku, slug, name, model_name, product_type, price_bdt, stock_qty, min_stock_threshold, condition_grade, test_status, test_notes, known_defects, warranty_days, return_eligible, compatibility_uncertain, short_description, is_featured, is_recent_drop, published_at, created_at';
const PRODUCT_BASE_COLS =
  'id, sku, slug, name, price_bdt, stock_qty, min_stock_threshold, condition_grade, test_status, test_notes, known_defects, warranty_days, return_eligible, compatibility_uncertain, short_description, is_featured, created_at';

function isMissingColumnError(err: { code?: string; message?: string } | null | undefined): boolean {
  if (!err) return false;
  return err.code === '42703' || /column .* does not exist/i.test(err.message ?? '');
}

function normalizeSpecs(raw: unknown): Record<string, string> | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(raw)) {
    if (k.trim() && (typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean')) {
      out[k.trim()] = String(v);
    }
  }
  return Object.keys(out).length > 0 ? out : undefined;
}

function mapProductRow(row: ProductRow): ProductSummary {
  const cat = Array.isArray(row.product_categories)
    ? row.product_categories[0]
    : row.product_categories;
  const brand = Array.isArray(row.brands) ? row.brands[0] : row.brands;
  const images = row.product_images ?? [];
  const primaryImg = images.find((img) => img.is_primary) ?? images[0];

  return {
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
    isRecentDrop: row.is_recent_drop !== undefined ? Boolean(row.is_recent_drop) : undefined,
    publishedAt: row.published_at ?? row.created_at ?? null,
    modelName: row.model_name ?? undefined,
    productType: row.product_type ?? undefined,
    primaryImageUrl: primaryImg ? buildPublicStorageUrl('product-images', primaryImg.storage_path) : null,
    createdAt: row.created_at,
  };
}

/**
 * Supports both snake_case keys (from supabase/seed.sql) and camelCase keys.
 */
function normalizeBrandSettings(raw: Record<string, unknown> | undefined): BrandSettings {
  if (!raw) return DEV_BRAND_SETTINGS;
  const pick = (camel: string, snake: string, fallback: string) => {
    const val = raw[camel] ?? raw[snake];
    return typeof val === 'string' && val.trim().length > 0 ? val : fallback;
  };
  return {
    name: pick('name', 'name', DEV_BRAND_SETTINGS.name),
    tagline: pick('tagline', 'tagline', DEV_BRAND_SETTINGS.tagline),
    supportingMessage: pick('supportingMessage', 'supporting_message', DEV_BRAND_SETTINGS.supportingMessage),
    supportEmail: pick('supportEmail', 'support_email', DEV_BRAND_SETTINGS.supportEmail),
    supportPhone: pick('supportPhone', 'support_phone', DEV_BRAND_SETTINGS.supportPhone),
    hubAddress: pick('hubAddress', 'hub_address', DEV_BRAND_SETTINGS.hubAddress),
    operatingHours: pick('operatingHours', 'operating_hours', DEV_BRAND_SETTINGS.operatingHours),
  };
}

function getDevHomepageData(): HomepageDataResult {
  const recent = [...DEV_PRODUCTS]
    .sort((a, b) => (b.createdAt ?? '').localeCompare(a.createdAt ?? ''))
    .slice(0, 4);

  return {
    source: 'development_seed',
    brand: DEV_BRAND_SETTINGS,
    categories: DEV_CATEGORIES,
    featuredProducts: DEV_PRODUCTS.filter((p) => p.isFeatured).slice(0, 6),
    recentProducts: recent,
    faqs: DEV_FAQS,
  };
}

const fetchBrandSettingsCached = unstable_cache(
  async (): Promise<BrandSettings> => {
    try {
      const supabase = createPublicSupabaseClient();
      const { data, error } = await supabase
        .from('site_settings')
        .select('value')
        .eq('key', 'brand')
        .maybeSingle();

      if (error) {
        console.error('Failed to load site brand settings from Supabase:', error);
        return DEV_BRAND_SETTINGS;
      }

      return normalizeBrandSettings(data?.value as Record<string, unknown> | undefined);
    } catch (err) {
      console.error('Unexpected error loading site brand settings:', err);
      return DEV_BRAND_SETTINGS;
    }
  },
  ['public-brand-settings-v1'],
  { revalidate: 60 }
);

export async function getSiteBrandSettings(): Promise<{
  source: 'supabase' | 'development_seed';
  brand: BrandSettings;
}> {
  if (!isSupabaseConfigured()) {
    return { source: 'development_seed', brand: DEV_BRAND_SETTINGS };
  }

  return {
    source: 'supabase',
    brand: await fetchBrandSettingsCached(),
  };
}

const fetchHomepageDataCached = unstable_cache(
  async (): Promise<HomepageDataResult> => {
    try {
      const supabase = createPublicSupabaseClient();
      const rel =
        'product_categories(name, slug), brands(name, slug), product_images(id, storage_path, alt_text, is_primary)';

      const [categoriesRes, featuredRes, recentRes, faqsRes, brandRes] = await Promise.all([
        supabase
          .from('product_categories')
          .select('id, name, slug, description, sort_order, is_featured')
          .eq('is_active', true)
          .order('sort_order', { ascending: true }),
        supabase
          .from('products')
          .select(`${PRODUCT_EXTENDED_COLS}, ${rel}`)
          .eq('status', 'published')
          .is('deleted_at', null)
          .order('is_featured', { ascending: false })
          .order('created_at', { ascending: false })
          .limit(6),
        supabase
          .from('products')
          .select(`${PRODUCT_EXTENDED_COLS}, ${rel}`)
          .eq('status', 'published')
          .is('deleted_at', null)
          .order('is_recent_drop', { ascending: false })
          .order('published_at', { ascending: false, nullsFirst: false })
          .order('created_at', { ascending: false })
          .limit(6),
        supabase
          .from('faqs')
          .select('id, category, question, answer, sort_order')
          .eq('is_published', true)
          .order('sort_order', { ascending: true }),
        supabase.from('site_settings').select('value').eq('key', 'brand').maybeSingle(),
      ]);

      let featuredData = featuredRes.data as ProductRow[] | null;
      if (isMissingColumnError(featuredRes.error)) {
        const fb = await supabase
          .from('products')
          .select(`${PRODUCT_BASE_COLS}, ${rel}`)
          .eq('status', 'published')
          .order('is_featured', { ascending: false })
          .order('created_at', { ascending: false })
          .limit(6);
        featuredData = fb.data as ProductRow[] | null;
      }

      let recentData = recentRes.data as ProductRow[] | null;
      if (isMissingColumnError(recentRes.error)) {
        const fb = await supabase
          .from('products')
          .select(`${PRODUCT_BASE_COLS}, ${rel}`)
          .eq('status', 'published')
          .order('created_at', { ascending: false })
          .limit(6);
        recentData = fb.data as ProductRow[] | null;
      }

      return {
        source: 'supabase',
        brand: normalizeBrandSettings(brandRes.data?.value as Record<string, unknown> | undefined),
        categories:
          categoriesRes.data?.map((c) => ({
            id: c.id,
            name: c.name,
            slug: c.slug,
            description: c.description,
            sortOrder: c.sort_order,
            isFeatured: c.is_featured,
          })) ?? [],
        featuredProducts: (featuredData ?? []).map(mapProductRow),
        recentProducts: (recentData ?? []).map(mapProductRow),
        faqs:
          faqsRes.data?.map((f) => ({
            id: f.id,
            category: f.category,
            question: f.question,
            answer: f.answer,
            sortOrder: f.sort_order,
          })) ?? [],
      };
    } catch (err) {
      console.error('Failed to load homepage data from Supabase:', err);
      return {
        source: 'supabase',
        brand: DEV_BRAND_SETTINGS,
        categories: [],
        featuredProducts: [],
        recentProducts: [],
        faqs: [],
      };
    }
  },
  ['public-homepage-v2'],
  { revalidate: 60, tags: ['public-homepage'] }
);

export async function getHomepageData(): Promise<HomepageDataResult> {
  if (!isSupabaseConfigured()) {
    return getDevHomepageData();
  }

  return fetchHomepageDataCached();
}

export async function getMarketplaceProducts(filters: MarketplaceFilterParams): Promise<{
  source: 'supabase' | 'development_seed';
  products: ProductSummary[];
  categories: ProductCategory[];
  brands: BrandSummary[];
  totalCount: number;
  page: number;
  pageSize: number;
  loadError?: string | null;
}> {
  const page = Math.max(1, filters.page ?? 1);
  const pageSize = Math.min(48, Math.max(6, filters.pageSize ?? 12));

  if (!isSupabaseConfigured()) {
    let items: ProductSummary[] = [...DEV_PRODUCTS];
    if (filters.query) {
      const q = filters.query.toLowerCase();
      items = items.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.sku.toLowerCase().includes(q) ||
          p.categoryName.toLowerCase().includes(q) ||
          (p.brandName ?? '').toLowerCase().includes(q) ||
          p.shortDescription.toLowerCase().includes(q)
      );
    }
    if (filters.category) {
      items = items.filter((p) => p.categorySlug === filters.category);
    }
    if (filters.brand) {
      const b = filters.brand.toLowerCase();
      items = items.filter(
        (p) =>
          (p.brandSlug ?? '').toLowerCase() === b ||
          (p.brandName ?? '').toLowerCase().includes(b)
      );
    }
    if (filters.grade) {
      items = items.filter((p) => p.conditionGrade === filters.grade);
    }
    if (filters.testStatus) {
      items = items.filter((p) => p.testStatus === filters.testStatus);
    }
    if (filters.inStockOnly) {
      items = items.filter((p) => p.stockQty > 0);
    }
    if (typeof filters.minPrice === 'number' && Number.isFinite(filters.minPrice)) {
      items = items.filter((p) => p.priceBdt >= filters.minPrice!);
    }
    if (typeof filters.maxPrice === 'number' && Number.isFinite(filters.maxPrice)) {
      items = items.filter((p) => p.priceBdt <= filters.maxPrice!);
    }
    if (filters.sort === 'price_asc') {
      items.sort((a, b) => a.priceBdt - b.priceBdt);
    } else if (filters.sort === 'price_desc') {
      items.sort((a, b) => b.priceBdt - a.priceBdt);
    } else {
      items.sort((a, b) => (b.createdAt ?? '').localeCompare(a.createdAt ?? ''));
    }
    const start = (page - 1) * pageSize;
    return {
      source: 'development_seed',
      products: items.slice(start, start + pageSize),
      categories: DEV_CATEGORIES,
      brands: DEV_BRANDS,
      totalCount: items.length,
      page,
      pageSize,
    };
  }

  try {
    const supabase = await createServerSupabaseClient();
    const [categoriesRes, brandsRes] = await Promise.all([
      supabase
        .from('product_categories')
        .select('id, name, slug, description, sort_order, is_featured')
        .eq('is_active', true)
        .order('sort_order', { ascending: true }),
      supabase
        .from('brands')
        .select('id, name, slug')
        .eq('is_active', true)
        .order('name', { ascending: true }),
    ]);

    const categoryRows = categoriesRes.data ?? [];
    const brandRows = brandsRes.data ?? [];

    // Support exact brand slug/name OR safe partial brand autocomplete text (e.g., "del" -> "Dell")
    let matchedBrandIds: string[] | null = null;
    if (filters.brand && sanitizePostgrestSearch(filters.brand, 60)) {
      matchedBrandIds = findMatchingBrandIds(brandRows, filters.brand);
    }

    const brandJoin =
      matchedBrandIds && matchedBrandIds.length > 0
        ? 'brands!inner(name, slug)'
        : 'brands(name, slug)';
    const runMarketplaceQuery = (cols: string, filterDeleted: boolean) => {
      let q = supabase
        .from('products')
        .select(
          `${cols}, product_categories!inner(name, slug), ${brandJoin}, product_images(id, storage_path, alt_text, is_primary)`,
          { count: 'exact' }
        )
        .eq('status', 'published');

      if (filterDeleted) {
        q = q.is('deleted_at', null);
      }
      if (orClause) {
        q = q.or(orClause);
      }
      if (filters.category) {
        q = q.eq('product_categories.slug', filters.category);
      }
      if (matchedBrandIds && matchedBrandIds.length > 0) {
        q = q.in('brand_id', matchedBrandIds);
      }
      if (filters.grade) {
        q = q.eq('condition_grade', filters.grade);
      }
      if (filters.testStatus) {
        q = q.eq('test_status', filters.testStatus);
      }
      if (filters.inStockOnly) {
        q = q.gt('stock_qty', 0);
      }
      if (
        typeof filters.minPrice === 'number' &&
        Number.isFinite(filters.minPrice) &&
        filters.minPrice >= 0
      ) {
        q = q.gte('price_bdt', filters.minPrice);
      }
      if (
        typeof filters.maxPrice === 'number' &&
        Number.isFinite(filters.maxPrice) &&
        filters.maxPrice >= 0
      ) {
        q = q.lte('price_bdt', filters.maxPrice);
      }
      if (filters.sort === 'price_asc') {
        q = q.order('price_bdt', { ascending: true });
      } else if (filters.sort === 'price_desc') {
        q = q.order('price_bdt', { ascending: false });
      } else {
        q = q.order('created_at', { ascending: false });
      }
      return q;
    };

    if (matchedBrandIds !== null && matchedBrandIds.length === 0) {
      return {
        source: 'supabase',
        products: [],
        categories: categoryRows.map((c) => ({
          id: c.id,
          name: c.name,
          slug: c.slug,
          description: c.description,
          sortOrder: c.sort_order,
          isFeatured: c.is_featured,
        })),
        brands: brandRows.map((b) => ({ name: b.name, slug: b.slug })),
        totalCount: 0,
        page,
        pageSize,
      };
    }

    let orClause: string | null = null;
    if (filters.query) {
      const safe = sanitizePostgrestSearch(filters.query, 80);
      if (safe) {
        const lower = safe.toLowerCase();
        const matchingBrandIds = brandRows
          .filter((b) => b.name.toLowerCase().includes(lower) || b.slug.toLowerCase().includes(lower))
          .map((b) => b.id)
          .slice(0, 12);
        const matchingCatIds = categoryRows
          .filter((c) => c.name.toLowerCase().includes(lower) || c.slug.toLowerCase().includes(lower))
          .map((c) => c.id)
          .slice(0, 12);

        const { data: compatRows } = await supabase
          .from('product_compatibility')
          .select('product_id')
          .or(`brand_name.ilike.%${safe}%,model_name.ilike.%${safe}%`)
          .limit(30);
        const compatProductIds = (compatRows ?? [])
          .map((r) => String(r.product_id))
          .filter((id) => /^[0-9a-f-]{36}$/i.test(id));

        const clauses = [
          `name.ilike.%${safe}%`,
          `sku.ilike.%${safe}%`,
          `short_description.ilike.%${safe}%`,
        ];
        if (matchingBrandIds.length > 0) {
          clauses.push(`brand_id.in.(${matchingBrandIds.join(',')})`);
        }
        if (matchingCatIds.length > 0) {
          clauses.push(`category_id.in.(${matchingCatIds.join(',')})`);
        }
        if (compatProductIds.length > 0) {
          clauses.push(`id.in.(${compatProductIds.join(',')})`);
        }
        orClause = clauses.join(',');
      }
    }

    const from = (page - 1) * pageSize;
    const to = from + pageSize - 1;
    let { data, count, error } = await runMarketplaceQuery(PRODUCT_EXTENDED_COLS, true).range(
      from,
      to
    );
    if (isMissingColumnError(error)) {
      const retry = await runMarketplaceQuery(PRODUCT_BASE_COLS, false).range(from, to);
      data = retry.data;
      count = retry.count;
      error = retry.error;
    }
    if (error) {
      throw error;
    }

    const mapped = ((data as ProductRow[] | null) ?? []).map(mapProductRow);

    return {
      source: 'supabase',
      products: mapped,
      categories: categoryRows.map((c) => ({
        id: c.id,
        name: c.name,
        slug: c.slug,
        description: c.description,
        sortOrder: c.sort_order,
        isFeatured: c.is_featured,
      })),
      brands: brandRows.map((b) => ({ name: b.name, slug: b.slug })),
      totalCount: typeof count === 'number' ? count : mapped.length,
      page,
      pageSize,
    };
  } catch (err) {
    console.error('Failed to query marketplace products:', err);
    return {
      source: 'supabase',
      products: [],
      categories: [],
      brands: [],
      totalCount: 0,
      page,
      pageSize,
      loadError: 'Unable to load the live spare-parts catalog right now. Please try again shortly.',
    };
  }
}

/**
 * Loads published products once for /categories & /categories/[...] taxonomy views.
 * Never fabricates products when database has zero matching records.
 */
export async function getPublishedCatalogSnapshot(): Promise<{
  source: 'supabase' | 'development_seed';
  products: ProductSummary[];
  brands: BrandSummary[];
  loadError?: string | null;
}> {
  if (!isSupabaseConfigured()) {
    return {
      source: 'development_seed',
      products: [...DEV_PRODUCTS],
      brands: DEV_BRANDS,
    };
  }

  try {
    const supabase = await createServerSupabaseClient();
    const [productsRes, brandsRes] = await Promise.all([
      supabase
        .from('products')
        .select(
          `${PRODUCT_EXTENDED_COLS}, product_categories!inner(name, slug), brands(name, slug), product_images(id, storage_path, alt_text, is_primary)`
        )
        .eq('status', 'published')
        .is('deleted_at', null)
        .order('created_at', { ascending: false })
        .limit(200),
      supabase
        .from('brands')
        .select('name, slug')
        .eq('is_active', true)
        .order('name', { ascending: true }),
    ]);

    let productRows = productsRes.data as ProductRow[] | null;
    if (isMissingColumnError(productsRes.error)) {
      const fb = await supabase
        .from('products')
        .select(
          `${PRODUCT_BASE_COLS}, product_categories!inner(name, slug), brands(name, slug), product_images(id, storage_path, alt_text, is_primary)`
        )
        .eq('status', 'published')
        .order('created_at', { ascending: false })
        .limit(200);
      if (fb.error) throw fb.error;
      productRows = fb.data as ProductRow[] | null;
    } else if (productsRes.error) {
      throw productsRes.error;
    }

    return {
      source: 'supabase',
      products: (productRows ?? []).map(mapProductRow),
      brands: (brandsRes.data ?? []).map((b) => ({ name: b.name, slug: b.slug })),
    };
  } catch (err) {
    console.error('Failed to load published catalog snapshot:', err);
    return {
      source: 'supabase',
      products: [],
      brands: [],
      loadError: 'Unable to load category inventory right now. Please try again shortly.',
    };
  }
}

export async function getProductBySlug(slug: string): Promise<{
  source: 'supabase' | 'development_seed';
  product: ProductDetail | null;
}> {
  if (!isSupabaseConfigured()) {
    return {
      source: 'development_seed',
      product: DEV_PRODUCTS.find((p) => p.slug === slug) ?? null,
    };
  }

  try {
    const supabase = await createServerSupabaseClient();
    const primaryRes = await supabase
      .from('products')
      .select(
        `${PRODUCT_EXTENDED_COLS}, description, shipping_info, specifications, features, additional_notes, product_categories(name, slug), brands(name, slug), product_images(id, storage_path, alt_text, is_primary), product_compatibility(id, brand_name, model_name, notes)`
      )
      .eq('slug', slug)
      .eq('status', 'published')
      .is('deleted_at', null)
      .maybeSingle();

    let row = primaryRes.data as unknown as ProductRow | null;
    let error = primaryRes.error;

    if (isMissingColumnError(error)) {
      const fb = await supabase
        .from('products')
        .select(
          `${PRODUCT_BASE_COLS}, description, shipping_info, product_categories(name, slug), brands(name, slug), product_images(id, storage_path, alt_text, is_primary), product_compatibility(id, brand_name, model_name, notes)`
        )
        .eq('slug', slug)
        .eq('status', 'published')
        .maybeSingle();
      row = fb.data as unknown as ProductRow | null;
      error = fb.error;
    }

    if (error) {
      throw error;
    }
    if (!row) {
      return { source: 'supabase', product: null };
    }

    const summary = mapProductRow(row);
    const images: ProductImageItem[] = (row.product_images ?? []).map((img) => ({
      id: img.id,
      url: buildPublicStorageUrl('product-images', img.storage_path),
      altText: img.alt_text || summary.name,
      isPrimary: Boolean(img.is_primary),
    }));
    const compatibility: ProductCompatibilityItem[] = (row.product_compatibility ?? []).map((c) => ({
      id: c.id,
      brandName: c.brand_name,
      modelName: c.model_name,
      notes: c.notes ?? '',
    }));

    return {
      source: 'supabase',
      product: {
        ...summary,
        description: row.description ?? summary.shortDescription,
        shippingInfo:
          row.shipping_info ?? 'Standard courier delivery across Bangladesh (2–5 business days).',
        specifications: normalizeSpecs(row.specifications),
        features: row.features ?? undefined,
        additionalNotes: row.additional_notes ?? undefined,
        images,
        compatibility,
      },
    };
  } catch (err) {
    console.error('Failed to query product by slug:', err);
    return {
      source: 'supabase',
      product: null,
    };
  }
}
