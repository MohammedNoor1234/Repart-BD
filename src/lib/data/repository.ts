import { isSupabaseConfigured } from '@/lib/supabase/config';
import { createServerSupabaseClient } from '@/lib/supabase/server';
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
  sort?: 'newest' | 'price_asc' | 'price_desc';
}

interface ProductRow {
  id: string;
  sku: string;
  slug: string;
  name: string;
  price_bdt: number | string;
  stock_qty: number;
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
  created_at?: string;
  product_categories: { name: string; slug: string } | { name: string; slug: string }[] | null;
  brands: { name: string; slug?: string } | { name: string; slug?: string }[] | null;
  product_images?: { id: string; storage_path: string; alt_text: string; is_primary: boolean }[] | null;
  product_compatibility?: { id: string; brand_name: string; model_name: string; notes: string }[] | null;
}

/**
 * Escapes PostgREST filter syntax characters so user search queries cannot alter `.or()` clauses.
 */
function sanitizeSearchTerm(raw: string): string {
  return raw.replace(/[,()%*\\]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80);
}

function buildPublicStorageUrl(bucket: string, storagePath: string): string {
  const baseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!baseUrl) return storagePath;
  if (storagePath.startsWith('http://') || storagePath.startsWith('https://')) {
    return storagePath;
  }
  return `${baseUrl.replace(/\/$/, '')}/storage/v1/object/public/${bucket}/${storagePath}`;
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
    conditionGrade: row.condition_grade,
    testStatus: row.test_status,
    testNotes: row.test_notes ?? '',
    knownDefects: row.known_defects ?? '',
    warrantyDays: row.warranty_days ?? 0,
    returnEligible: Boolean(row.return_eligible),
    compatibilityUncertain: Boolean(row.compatibility_uncertain),
    shortDescription: row.short_description ?? '',
    isFeatured: Boolean(row.is_featured),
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

export async function getSiteBrandSettings(): Promise<{
  source: 'supabase' | 'development_seed';
  brand: BrandSettings;
}> {
  if (!isSupabaseConfigured()) {
    return { source: 'development_seed', brand: DEV_BRAND_SETTINGS };
  }

  try {
    const supabase = await createServerSupabaseClient();
    const { data, error } = await supabase
      .from('site_settings')
      .select('value')
      .eq('key', 'brand')
      .maybeSingle();

    if (error) {
      console.error('Failed to load site brand settings from Supabase:', error);
      return { source: 'supabase', brand: DEV_BRAND_SETTINGS };
    }

    return {
      source: 'supabase',
      brand: normalizeBrandSettings(data?.value as Record<string, unknown> | undefined),
    };
  } catch (err) {
    console.error('Unexpected error loading site brand settings:', err);
    return { source: 'supabase', brand: DEV_BRAND_SETTINGS };
  }
}

export async function getHomepageData(): Promise<HomepageDataResult> {
  if (!isSupabaseConfigured()) {
    return getDevHomepageData();
  }

  try {
    const supabase = await createServerSupabaseClient();

    const [categoriesRes, featuredRes, recentRes, faqsRes, brandRes] = await Promise.all([
      supabase
        .from('product_categories')
        .select('id, name, slug, description, sort_order, is_featured')
        .eq('is_active', true)
        .order('sort_order', { ascending: true }),
      supabase
        .from('products')
        .select(
          'id, sku, slug, name, price_bdt, stock_qty, condition_grade, test_status, test_notes, known_defects, warranty_days, return_eligible, compatibility_uncertain, short_description, is_featured, created_at, product_categories(name, slug), brands(name, slug), product_images(id, storage_path, alt_text, is_primary)'
        )
        .eq('status', 'published')
        .order('is_featured', { ascending: false })
        .order('created_at', { ascending: false })
        .limit(6),
      supabase
        .from('products')
        .select(
          'id, sku, slug, name, price_bdt, stock_qty, condition_grade, test_status, test_notes, known_defects, warranty_days, return_eligible, compatibility_uncertain, short_description, is_featured, created_at, product_categories(name, slug), brands(name, slug), product_images(id, storage_path, alt_text, is_primary)'
        )
        .eq('status', 'published')
        .order('created_at', { ascending: false })
        .limit(4),
      supabase
        .from('faqs')
        .select('id, category, question, answer, sort_order')
        .eq('is_published', true)
        .order('sort_order', { ascending: true }),
      supabase.from('site_settings').select('value').eq('key', 'brand').maybeSingle(),
    ]);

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
      featuredProducts: ((featuredRes.data as ProductRow[] | null) ?? []).map(mapProductRow),
      recentProducts: ((recentRes.data as ProductRow[] | null) ?? []).map(mapProductRow),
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
}

export async function getMarketplaceProducts(filters: MarketplaceFilterParams): Promise<{
  source: 'supabase' | 'development_seed';
  products: ProductSummary[];
  categories: ProductCategory[];
  brands: BrandSummary[];
}> {
  if (!isSupabaseConfigured()) {
    let items: ProductSummary[] = [...DEV_PRODUCTS];
    if (filters.query) {
      const q = filters.query.toLowerCase();
      items = items.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.sku.toLowerCase().includes(q) ||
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
        (p) => (p.brandSlug ?? '').toLowerCase() === b || (p.brandName ?? '').toLowerCase() === b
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
    if (filters.sort === 'price_asc') {
      items.sort((a, b) => a.priceBdt - b.priceBdt);
    } else if (filters.sort === 'price_desc') {
      items.sort((a, b) => b.priceBdt - a.priceBdt);
    } else {
      items.sort((a, b) => (b.createdAt ?? '').localeCompare(a.createdAt ?? ''));
    }
    return {
      source: 'development_seed',
      products: items,
      categories: DEV_CATEGORIES,
      brands: DEV_BRANDS,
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
        .select('name, slug')
        .eq('is_active', true)
        .order('name', { ascending: true }),
    ]);

    const brandJoin = filters.brand ? 'brands!inner(name, slug)' : 'brands(name, slug)';
    let query = supabase
      .from('products')
      .select(
        `id, sku, slug, name, price_bdt, stock_qty, condition_grade, test_status, test_notes, known_defects, warranty_days, return_eligible, compatibility_uncertain, short_description, is_featured, created_at, product_categories!inner(name, slug), ${brandJoin}, product_images(id, storage_path, alt_text, is_primary)`
      )
      .eq('status', 'published');

    if (filters.query) {
      const safe = sanitizeSearchTerm(filters.query);
      if (safe) {
        query = query.or(
          `name.ilike.%${safe}%,sku.ilike.%${safe}%,short_description.ilike.%${safe}%`
        );
      }
    }
    if (filters.category) {
      query = query.eq('product_categories.slug', filters.category);
    }
    if (filters.brand) {
      query = query.eq('brands.slug', filters.brand);
    }
    if (filters.grade) {
      query = query.eq('condition_grade', filters.grade);
    }
    if (filters.testStatus) {
      query = query.eq('test_status', filters.testStatus);
    }
    if (filters.inStockOnly) {
      query = query.gt('stock_qty', 0);
    }
    if (filters.sort === 'price_asc') {
      query = query.order('price_bdt', { ascending: true });
    } else if (filters.sort === 'price_desc') {
      query = query.order('price_bdt', { ascending: false });
    } else {
      query = query.order('created_at', { ascending: false });
    }

    const { data, error } = await query.limit(48);
    if (error) {
      throw error;
    }

    return {
      source: 'supabase',
      products: ((data as ProductRow[] | null) ?? []).map(mapProductRow),
      categories:
        categoriesRes.data?.map((c) => ({
          id: c.id,
          name: c.name,
          slug: c.slug,
          description: c.description,
          sortOrder: c.sort_order,
          isFeatured: c.is_featured,
        })) ?? [],
      brands: brandsRes.data?.map((b) => ({ name: b.name, slug: b.slug })) ?? [],
    };
  } catch (err) {
    console.error('Failed to query marketplace products:', err);
    return {
      source: 'supabase',
      products: [],
      categories: [],
      brands: [],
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
    const { data, error } = await supabase
      .from('products')
      .select(
        'id, sku, slug, name, price_bdt, stock_qty, condition_grade, test_status, test_notes, known_defects, warranty_days, return_eligible, compatibility_uncertain, short_description, description, shipping_info, is_featured, created_at, product_categories(name, slug), brands(name, slug), product_images(id, storage_path, alt_text, is_primary), product_compatibility(id, brand_name, model_name, notes)'
      )
      .eq('slug', slug)
      .eq('status', 'published')
      .maybeSingle();

    if (error) {
      throw error;
    }
    if (!data) {
      return { source: 'supabase', product: null };
    }

    const row = data as ProductRow;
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
