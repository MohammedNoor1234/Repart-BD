import { isSupabaseConfigured } from '@/lib/supabase/config';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import type { ConditionGrade, ProductDetail } from '@/types/domain';

export interface MarketComparableItem {
  id: string;
  name: string;
  slug: string;
  brandName: string | null;
  conditionGrade: ConditionGrade;
  priceBdt: number;
  stockQty: number;
  updatedAt: string;
}

export interface GradeAverageRow {
  grade: ConditionGrade;
  count: number;
  averageBdt: number;
  minBdt: number;
  maxBdt: number;
}

export interface ProductMarketValueSummary {
  sufficientData: boolean;
  scopeLabel: string;
  currentPriceBdt: number;
  comparableCount: number;
  minPriceBdt: number | null;
  maxPriceBdt: number | null;
  medianPriceBdt: number | null;
  pricePosition: 'below_median' | 'at_median' | 'above_median' | 'insufficient';
  gradeBreakdown: GradeAverageRow[];
  brandComparison: { brandName: string; count: number; averageBdt: number }[];
  comparables: MarketComparableItem[];
  lastUpdatedAt: string | null;
}

function computeMedian(sortedValues: number[]): number {
  const mid = Math.floor(sortedValues.length / 2);
  if (sortedValues.length % 2 === 1) {
    return sortedValues[mid];
  }
  return Math.round((sortedValues[mid - 1] + sortedValues[mid]) / 2);
}

/**
 * Pure statistical summary over real comparable marketplace listings.
 * Never fabricates prices or market ranges when fewer than 2 comparables exist.
 */
export function computeMarketValueSummary(params: {
  currentPriceBdt: number;
  scopeLabel: string;
  comparables: MarketComparableItem[];
}): ProductMarketValueSummary {
  const valid = params.comparables.filter(
    (item) => Number.isFinite(item.priceBdt) && item.priceBdt > 0
  );

  if (valid.length < 2) {
    return {
      sufficientData: false,
      scopeLabel: params.scopeLabel,
      currentPriceBdt: params.currentPriceBdt,
      comparableCount: valid.length,
      minPriceBdt: null,
      maxPriceBdt: null,
      medianPriceBdt: null,
      pricePosition: 'insufficient',
      gradeBreakdown: [],
      brandComparison: [],
      comparables: valid,
      lastUpdatedAt: valid[0]?.updatedAt ?? null,
    };
  }

  const prices = valid.map((item) => item.priceBdt).sort((a, b) => a - b);
  const minPriceBdt = prices[0];
  const maxPriceBdt = prices[prices.length - 1];
  const medianPriceBdt = computeMedian(prices);

  const pricePosition: ProductMarketValueSummary['pricePosition'] =
    params.currentPriceBdt < medianPriceBdt
      ? 'below_median'
      : params.currentPriceBdt > medianPriceBdt
        ? 'above_median'
        : 'at_median';

  const gradeGroups = new Map<ConditionGrade, number[]>();
  const brandGroups = new Map<string, number[]>();
  let latestMs = 0;
  let lastUpdatedAt: string | null = null;

  for (const item of valid) {
    const gList = gradeGroups.get(item.conditionGrade) ?? [];
    gList.push(item.priceBdt);
    gradeGroups.set(item.conditionGrade, gList);

    if (item.brandName) {
      const bList = brandGroups.get(item.brandName) ?? [];
      bList.push(item.priceBdt);
      brandGroups.set(item.brandName, bList);
    }

    const ms = Date.parse(item.updatedAt);
    if (Number.isFinite(ms) && ms >= latestMs) {
      latestMs = ms;
      lastUpdatedAt = item.updatedAt;
    }
  }

  const gradeOrder: ConditionGrade[] = ['A', 'B', 'C', 'D', 'E'];
  const gradeBreakdown: GradeAverageRow[] = gradeOrder
    .filter((grade) => gradeGroups.has(grade))
    .map((grade) => {
      const vals = (gradeGroups.get(grade) ?? []).sort((a, b) => a - b);
      const avg = Math.round(vals.reduce((sum, n) => sum + n, 0) / vals.length);
      return {
        grade,
        count: vals.length,
        averageBdt: avg,
        minBdt: vals[0],
        maxBdt: vals[vals.length - 1],
      };
    });

  const brandComparison = Array.from(brandGroups.entries())
    .map(([brandName, vals]) => ({
      brandName,
      count: vals.length,
      averageBdt: Math.round(vals.reduce((sum, n) => sum + n, 0) / vals.length),
    }))
    .sort((a, b) => b.count - a.count || a.brandName.localeCompare(b.brandName))
    .slice(0, 5);

  return {
    sufficientData: true,
    scopeLabel: params.scopeLabel,
    currentPriceBdt: params.currentPriceBdt,
    comparableCount: valid.length,
    minPriceBdt,
    maxPriceBdt,
    medianPriceBdt,
    pricePosition,
    gradeBreakdown,
    brandComparison,
    comparables: [...valid].sort((a, b) => a.priceBdt - b.priceBdt).slice(0, 6),
    lastUpdatedAt,
  };
}

/**
 * Loads live published products in the same category to compute transparent
 * marketplace comparison statistics. Returns honest insufficient-data state when
 * fewer than 2 live comparable listings exist in Supabase.
 */
export async function getProductMarketValue(
  product: ProductDetail
): Promise<ProductMarketValueSummary> {
  const scopeLabel = product.brandName
    ? `${product.categoryName} listings (including ${product.brandName})`
    : `${product.categoryName} listings`;

  if (!isSupabaseConfigured()) {
    return computeMarketValueSummary({
      currentPriceBdt: product.priceBdt,
      scopeLabel,
      comparables: [],
    });
  }

  try {
    const supabase = await createServerSupabaseClient();
    const { data: catRow } = await supabase
      .from('product_categories')
      .select('id')
      .eq('slug', product.categorySlug)
      .maybeSingle();

    if (!catRow?.id) {
      return computeMarketValueSummary({
        currentPriceBdt: product.priceBdt,
        scopeLabel,
        comparables: [],
      });
    }

    const { data: rows, error } = await supabase
      .from('products')
      .select(
        'id, name, slug, price_bdt, stock_qty, condition_grade, updated_at, brands ( name )'
      )
      .eq('status', 'published')
      .eq('category_id', catRow.id)
      .neq('id', product.id)
      .order('updated_at', { ascending: false })
      .limit(40);

    if (error || !Array.isArray(rows)) {
      return computeMarketValueSummary({
        currentPriceBdt: product.priceBdt,
        scopeLabel,
        comparables: [],
      });
    }

    const comparables: MarketComparableItem[] = rows.map((row) => {
      const brand = Array.isArray(row.brands) ? row.brands[0] : row.brands;
      return {
        id: String(row.id),
        name: String(row.name ?? 'Part'),
        slug: String(row.slug ?? ''),
        brandName: brand?.name ? String(brand.name) : null,
        conditionGrade: row.condition_grade as ConditionGrade,
        priceBdt: Number(row.price_bdt ?? 0),
        stockQty: Number(row.stock_qty ?? 0),
        updatedAt: String(row.updated_at ?? new Date().toISOString()),
      };
    });

    return computeMarketValueSummary({
      currentPriceBdt: product.priceBdt,
      scopeLabel,
      comparables,
    });
  } catch {
    return computeMarketValueSummary({
      currentPriceBdt: product.priceBdt,
      scopeLabel,
      comparables: [],
    });
  }
}
