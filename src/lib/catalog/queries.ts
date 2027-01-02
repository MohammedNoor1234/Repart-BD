import { isSupabaseConfigured } from '@/lib/supabase/config';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { sanitizePostgrestSearch } from '@/lib/supabase/search';
import { buildPublicStorageUrl } from '@/lib/supabase/storage';
import { getAdminServerAuthContext } from '@/lib/auth/session';
import type {
  BuybackStatus,
  ConditionGrade,
  ProductStatus,
  TestStatus,
} from '@/types/domain';
import { isLowStock, type InventoryMovementType } from './validation';

export interface CatalogOptions {
  categories: { id: string; name: string; slug: string }[];
  brands: { id: string; name: string; slug: string }[];
}

export interface AdminProductListItem {
  id: string;
  sku: string;
  slug: string;
  name: string;
  categoryId: string;
  categoryName: string;
  brandId: string | null;
  brandName: string | null;
  priceBdt: number;
  stockQty: number;
  reservedQty: number;
  minStockThreshold: number;
  isLowStock: boolean;
  conditionGrade: ConditionGrade;
  testStatus: TestStatus;
  status: ProductStatus;
  isFeatured: boolean;
  primaryImageUrl: string | null;
  sourceBuybackId: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AdminProductImage {
  id: string;
  storagePath: string;
  url: string;
  altText: string;
  isPrimary: boolean;
  sortOrder: number;
}

export interface AdminProductCompatibility {
  id: string;
  brandName: string;
  modelName: string;
  notes: string;
}

export interface InventoryMovementRow {
  id: string;
  productId: string;
  productSku: string;
  productName: string;
  movementType: InventoryMovementType;
  previousQty: number;
  quantityDelta: number;
  balanceAfter: number;
  unitCostBdt: number | null;
  sourceBuybackId: string | null;
  sourceBuybackRef: string | null;
  referenceId: string | null;
  reason: string;
  performedByName: string;
  createdAt: string;
}

export interface AdminProductDetail {
  id: string;
  sku: string;
  slug: string;
  name: string;
  categoryId: string;
  brandId: string | null;
  priceBdt: number;
  stockQty: number;
  reservedQty: number;
  minStockThreshold: number;
  conditionGrade: ConditionGrade;
  testStatus: TestStatus;
  testNotes: string;
  knownDefects: string;
  warrantyDays: number;
  returnEligible: boolean;
  compatibilityUncertain: boolean;
  shortDescription: string;
  description: string;
  shippingInfo: string;
  modelName?: string;
  productType?: string;
  features?: string;
  additionalNotes?: string;
  status: ProductStatus;
  isFeatured: boolean;
  isRecentDrop?: boolean;
  publishedAt?: string | null;
  sourceBuybackId: string | null;
  sourceBuybackRef: string | null;
  createdAt: string;
  updatedAt: string;
  images: AdminProductImage[];
  compatibility: AdminProductCompatibility[];
  recentMovements: InventoryMovementRow[];
}

export interface RecoverableComponentRow {
  id: string;
  recoveryRecordId: string;
  buybackRequestId: string;
  buybackRef: string;
  buybackStatus: BuybackStatus;
  purchaseVerified: boolean;
  deviceLabel: string;
  componentName: string;
  categoryId: string | null;
  categoryName: string | null;
  quantity: number;
  conditionGrade: ConditionGrade;
  testStatus: TestStatus;
  testNotes: string;
  allocatedCostBdt: number;
  addedToInventory: boolean;
  productId: string | null;
  createdAt: string;
}

async function ensureStaffSession(): Promise<boolean> {
  if (!isSupabaseConfigured()) return false;
  const auth = await getAdminServerAuthContext();
  return Boolean(auth.userId && auth.isStaff);
}

export async function getCatalogOptions(): Promise<CatalogOptions> {
  if (!(await ensureStaffSession())) {
    return { categories: [], brands: [] };
  }
  const supabase = await createServerSupabaseClient();
  const [cats, brands] = await Promise.all([
    supabase
      .from('product_categories')
      .select('id, name, slug')
      .order('sort_order', { ascending: true })
      .order('name', { ascending: true }),
    supabase.from('brands').select('id, name, slug').order('name', { ascending: true }),
  ]);

  return {
    categories: cats.data ?? [],
    brands: brands.data ?? [],
  };
}

export async function getAdminProducts(filters: {
  q?: string;
  categoryId?: string;
  brandId?: string;
  status?: string;
  stock?: string;
  sort?: string;
}): Promise<AdminProductListItem[]> {
  if (!(await ensureStaffSession())) return [];
  const supabase = await createServerSupabaseClient();

  let query = supabase
    .from('products')
    .select(
      'id, sku, slug, name, category_id, brand_id, price_bdt, stock_qty, reserved_qty, min_stock_threshold, condition_grade, test_status, status, is_featured, source_buyback_id, created_at, updated_at, product_categories(name), brands(name), product_images(storage_path, is_primary)'
    )
    .limit(200);

  if (filters.categoryId) query = query.eq('category_id', filters.categoryId);
  if (filters.brandId) query = query.eq('brand_id', filters.brandId);
  if (filters.status && ['draft', 'published', 'archived'].includes(filters.status)) {
    query = query.eq('status', filters.status);
  }
  if (filters.stock === 'out') {
    query = query.eq('stock_qty', 0);
  }
  if (filters.q) {
    const safe = sanitizePostgrestSearch(filters.q);
    if (safe) {
      query = query.or(`name.ilike.%${safe}%,sku.ilike.%${safe}%,slug.ilike.%${safe}%`);
    }
  }

  switch (filters.sort) {
    case 'name':
      query = query.order('name', { ascending: true });
      break;
    case 'price_asc':
      query = query.order('price_bdt', { ascending: true });
      break;
    case 'price_desc':
      query = query.order('price_bdt', { ascending: false });
      break;
    case 'stock_asc':
      query = query.order('stock_qty', { ascending: true });
      break;
    default:
      query = query.order('created_at', { ascending: false });
  }

  const { data } = await query;
  let items: AdminProductListItem[] = (data ?? []).map((r) => {
    const cat = Array.isArray(r.product_categories)
      ? r.product_categories[0]
      : r.product_categories;
    const brand = Array.isArray(r.brands) ? r.brands[0] : r.brands;
    const imgs = (r.product_images ?? []) as { storage_path: string; is_primary: boolean }[];
    const primary = imgs.find((i) => i.is_primary) ?? imgs[0];
    const stockQty = Number(r.stock_qty ?? 0);
    const minStock = Number(r.min_stock_threshold ?? 0);
    return {
      id: r.id,
      sku: r.sku,
      slug: r.slug,
      name: r.name,
      categoryId: r.category_id,
      categoryName: (cat as { name?: string } | null)?.name ?? 'Uncategorized',
      brandId: r.brand_id,
      brandName: (brand as { name?: string } | null)?.name ?? null,
      priceBdt: Number(r.price_bdt),
      stockQty,
      reservedQty: Number(r.reserved_qty ?? 0),
      minStockThreshold: minStock,
      isLowStock: isLowStock(stockQty, minStock),
      conditionGrade: r.condition_grade as ConditionGrade,
      testStatus: r.test_status as TestStatus,
      status: r.status as ProductStatus,
      isFeatured: Boolean(r.is_featured),
      primaryImageUrl: primary ? buildPublicStorageUrl('product-images', primary.storage_path) : null,
      sourceBuybackId: r.source_buyback_id,
      createdAt: r.created_at,
      updatedAt: r.updated_at,
    };
  });

  if (filters.stock === 'low') {
    items = items.filter((p) => p.isLowStock);
  } else if (filters.stock === 'in') {
    items = items.filter((p) => p.stockQty > 0);
  }

  return items;
}

export async function getAdminProductById(id: string): Promise<AdminProductDetail | null> {
  if (!(await ensureStaffSession())) return null;
  const supabase = await createServerSupabaseClient();

  const [prodRes, imgRes, compatRes, movRes] = await Promise.all([
    supabase.from('products').select('*').eq('id', id).maybeSingle(),
    supabase
      .from('product_images')
      .select('id, storage_path, alt_text, is_primary, sort_order')
      .eq('product_id', id)
      .order('is_primary', { ascending: false })
      .order('sort_order', { ascending: true })
      .order('created_at', { ascending: true }),
    supabase
      .from('product_compatibility')
      .select('id, brand_name, model_name, notes')
      .eq('product_id', id)
      .order('brand_name', { ascending: true }),
    supabase
      .from('inventory_movements')
      .select(
        'id, product_id, movement_type, quantity_delta, balance_after, unit_cost_bdt, source_buyback_id, reference_id, reason, performed_by, created_at, profiles(full_name, email), buyback_requests(reference_code)'
      )
      .eq('product_id', id)
      .order('created_at', { ascending: false })
      .limit(20),
  ]);

  if (!prodRes.data) return null;
  const p = prodRes.data;

  let sourceBuybackRef: string | null = null;
  if (p.source_buyback_id) {
    const { data: bb } = await supabase
      .from('buyback_requests')
      .select('reference_code')
      .eq('id', p.source_buyback_id)
      .maybeSingle();
    sourceBuybackRef = bb?.reference_code ?? null;
  }

  return {
    id: p.id,
    sku: p.sku,
    slug: p.slug,
    name: p.name,
    categoryId: p.category_id,
    brandId: p.brand_id,
    priceBdt: Number(p.price_bdt),
    stockQty: Number(p.stock_qty ?? 0),
    reservedQty: Number(p.reserved_qty ?? 0),
    minStockThreshold: Number(p.min_stock_threshold ?? 0),
    conditionGrade: p.condition_grade as ConditionGrade,
    testStatus: p.test_status as TestStatus,
    testNotes: p.test_notes ?? '',
    knownDefects: p.known_defects ?? '',
    warrantyDays: Number(p.warranty_days ?? 0),
    returnEligible: Boolean(p.return_eligible),
    compatibilityUncertain: Boolean(p.compatibility_uncertain),
    shortDescription: p.short_description ?? '',
    description: p.description ?? '',
    shippingInfo: p.shipping_info ?? '',
    modelName: typeof p.model_name === 'string' ? p.model_name : '',
    productType: typeof p.product_type === 'string' ? p.product_type : '',
    features: typeof p.features === 'string' ? p.features : '',
    additionalNotes: typeof p.additional_notes === 'string' ? p.additional_notes : '',
    status: p.status as ProductStatus,
    isFeatured: Boolean(p.is_featured),
    isRecentDrop: Boolean(p.is_recent_drop),
    publishedAt: typeof p.published_at === 'string' ? p.published_at : null,
    sourceBuybackId: p.source_buyback_id,
    sourceBuybackRef,
    createdAt: p.created_at,
    updatedAt: p.updated_at,
    images: (imgRes.data ?? []).map((img) => ({
      id: img.id,
      storagePath: img.storage_path,
      url: buildPublicStorageUrl('product-images', img.storage_path),
      altText: img.alt_text ?? '',
      isPrimary: Boolean(img.is_primary),
      sortOrder: Number(img.sort_order ?? 0),
    })),
    compatibility: (compatRes.data ?? []).map((c) => ({
      id: c.id,
      brandName: c.brand_name,
      modelName: c.model_name,
      notes: c.notes ?? '',
    })),
    recentMovements: (movRes.data ?? []).map((m) =>
      mapMovementRow(m, p.sku, p.name)
    ),
  };
}

function mapMovementRow(
  m: Record<string, unknown>,
  fallbackSku = '',
  fallbackName = ''
): InventoryMovementRow {
  const prodRel = Array.isArray(m.products) ? m.products[0] : m.products;
  const profRel = Array.isArray(m.profiles) ? m.profiles[0] : m.profiles;
  const bbRel = Array.isArray(m.buyback_requests) ? m.buyback_requests[0] : m.buyback_requests;
  const delta = Number(m.quantity_delta ?? 0);
  const balanceAfter = Number(m.balance_after ?? 0);
  const prof = profRel as { full_name?: string; email?: string } | null;

  return {
    id: String(m.id),
    productId: String(m.product_id),
    productSku: (prodRel as { sku?: string } | null)?.sku ?? fallbackSku,
    productName: (prodRel as { name?: string } | null)?.name ?? fallbackName,
    movementType: String(m.movement_type) as InventoryMovementType,
    previousQty: balanceAfter - delta,
    quantityDelta: delta,
    balanceAfter,
    unitCostBdt: m.unit_cost_bdt !== null && m.unit_cost_bdt !== undefined ? Number(m.unit_cost_bdt) : null,
    sourceBuybackId: m.source_buyback_id ? String(m.source_buyback_id) : null,
    sourceBuybackRef: (bbRel as { reference_code?: string } | null)?.reference_code ?? null,
    referenceId: m.reference_id ? String(m.reference_id) : null,
    reason: String(m.reason ?? ''),
    performedByName: prof?.full_name || prof?.email || 'System / Staff',
    createdAt: String(m.created_at),
  };
}

export async function getAdminInventoryOverview(filters: {
  productId?: string;
  movementType?: string;
}): Promise<{
  products: AdminProductListItem[];
  movements: InventoryMovementRow[];
  recoverableComponents: RecoverableComponentRow[];
  options: CatalogOptions;
}> {
  if (!(await ensureStaffSession())) {
    return {
      products: [],
      movements: [],
      recoverableComponents: [],
      options: { categories: [], brands: [] },
    };
  }

  const supabase = await createServerSupabaseClient();

  let movQuery = supabase
    .from('inventory_movements')
    .select(
      'id, product_id, movement_type, quantity_delta, balance_after, unit_cost_bdt, source_buyback_id, reference_id, reason, performed_by, created_at, products(sku, name), profiles(full_name, email), buyback_requests(reference_code)'
    )
    .order('created_at', { ascending: false })
    .limit(100);

  if (filters.productId) {
    movQuery = movQuery.eq('product_id', filters.productId);
  }
  if (filters.movementType) {
    movQuery = movQuery.eq('movement_type', filters.movementType);
  }

  const [products, movRes, compRes, options] = await Promise.all([
    getAdminProducts({ sort: 'stock_asc' }),
    movQuery,
    supabase
      .from('recovered_components')
      .select(
        'id, recovery_record_id, product_id, component_name, category_id, quantity, condition_grade, test_status, test_notes, allocated_cost_bdt, added_to_inventory, created_at, product_categories(name), recovery_records!inner(buyback_request_id, purchase_verified, buyback_requests!inner(reference_code, status, brand_name, model_name))'
      )
      .order('added_to_inventory', { ascending: true })
      .order('created_at', { ascending: false })
      .limit(100),
    getCatalogOptions(),
  ]);

  const recoverableComponents: RecoverableComponentRow[] = (compRes.data ?? []).map((c) => {
    const rec = (
      Array.isArray(c.recovery_records) ? c.recovery_records[0] : c.recovery_records
    ) as {
      buyback_request_id: string;
      purchase_verified: boolean;
      buyback_requests:
        | { reference_code: string; status: string; brand_name: string; model_name: string }
        | { reference_code: string; status: string; brand_name: string; model_name: string }[];
    };
    const bb = Array.isArray(rec.buyback_requests)
      ? rec.buyback_requests[0]
      : rec.buyback_requests;
    const cat = Array.isArray(c.product_categories)
      ? c.product_categories[0]
      : c.product_categories;

    return {
      id: c.id,
      recoveryRecordId: c.recovery_record_id,
      buybackRequestId: rec.buyback_request_id,
      buybackRef: bb.reference_code,
      buybackStatus: bb.status as BuybackStatus,
      purchaseVerified: Boolean(rec.purchase_verified),
      deviceLabel: `${bb.brand_name} ${bb.model_name}`,
      componentName: c.component_name,
      categoryId: c.category_id,
      categoryName: (cat as { name?: string } | null)?.name ?? null,
      quantity: Number(c.quantity),
      conditionGrade: c.condition_grade as ConditionGrade,
      testStatus: c.test_status as TestStatus,
      testNotes: c.test_notes ?? '',
      allocatedCostBdt: Number(c.allocated_cost_bdt ?? 0),
      addedToInventory: Boolean(c.added_to_inventory),
      productId: c.product_id,
      createdAt: c.created_at,
    };
  });

  return {
    products,
    movements: (movRes.data ?? []).map((m) => mapMovementRow(m)),
    recoverableComponents,
    options,
  };
}
