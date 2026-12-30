import { describe, expect, it } from 'vitest';
import manifest from '@/app/manifest';
import { rankRelatedProducts } from '@/lib/catalog/recommendations';
import {
  parseStoredWishlistSlugs,
  sanitizeWishlistSlugs,
  toggleWishlistSlug,
} from '@/lib/wishlist/storage';
import type { ProductSummary } from '@/types/domain';

function makeProduct(overrides: Partial<ProductSummary> & { id: string }): ProductSummary {
  return {
    sku: `SKU-${overrides.id}`,
    slug: `slug-${overrides.id}`,
    name: `Part ${overrides.id}`,
    categoryName: 'RAM',
    categorySlug: 'laptop-ram',
    brandName: 'Dell',
    brandSlug: 'dell',
    priceBdt: 1000,
    stockQty: 2,
    conditionGrade: 'A',
    testStatus: 'tested_working',
    testNotes: '',
    knownDefects: '',
    warrantyDays: 7,
    returnEligible: true,
    compatibilityUncertain: false,
    shortDescription: 'Test part',
    isFeatured: false,
    primaryImageUrl: null,
    ...overrides,
  };
}

describe('Batch 9 — Related & compatible recommendations', () => {
  it('ranks explicit compatibility first, then same category, then same brand without self/drafts/duplicates', () => {
    const current = {
      id: 'curr',
      categorySlug: 'laptop-ram',
      brandSlug: 'dell',
      brandName: 'Dell',
      compatibility: [{ brandName: 'Dell', modelName: 'Latitude 5420' }],
    };

    const ranked = rankRelatedProducts(
      current,
      [
        { product: makeProduct({ id: 'curr' }), status: 'published', compatibilityKeys: ['dell::latitude 5420'] },
        { product: makeProduct({ id: 'draft1' }), status: 'draft', compatibilityKeys: ['dell::latitude 5420'] },
        {
          product: makeProduct({ id: 'brand1', categorySlug: 'cooling', brandSlug: 'dell', brandName: 'Dell' }),
          status: 'published',
          compatibilityKeys: [],
        },
        {
          product: makeProduct({ id: 'cat1', categorySlug: 'laptop-ram', brandSlug: 'hp', brandName: 'HP' }),
          status: 'published',
          compatibilityKeys: [],
        },
        {
          product: makeProduct({ id: 'compat1', categorySlug: 'displays', brandSlug: 'lg', brandName: 'LG' }),
          status: 'published',
          compatibilityKeys: ['dell::latitude 5420'],
        },
        {
          product: makeProduct({ id: 'compat1', categorySlug: 'displays', brandSlug: 'lg', brandName: 'LG' }),
          status: 'published',
          compatibilityKeys: ['dell::latitude 5420'],
        },
        {
          product: makeProduct({ id: 'unrel', categorySlug: 'audio', brandSlug: 'sony', brandName: 'Sony' }),
          status: 'published',
          compatibilityKeys: ['sony::xm4'],
        },
      ],
      4
    );

    expect(ranked.map((r) => [r.product.id, r.reasonLabel])).toEqual([
      ['compat1', 'Compatible model'],
      ['cat1', 'Same category'],
      ['brand1', 'Same brand'],
    ]);
  });

  it('never claims compatibility when current product has no compatibility records', () => {
    const ranked = rankRelatedProducts(
      { id: 'c1', categorySlug: 'ram', brandSlug: 'hp', compatibility: [] },
      [
        {
          product: makeProduct({ id: 'p2', categorySlug: 'ram', brandSlug: 'hp' }),
          status: 'published',
          compatibilityKeys: ['hp::elitebook 840'],
        },
      ]
    );
    expect(ranked[0]).toMatchObject({ reason: 'same_category', reasonLabel: 'Same category' });
  });
});

describe('Batch 9 — Browser-local wishlist storage', () => {
  it('parses, deduplicates, toggles, and safely rejects malformed localStorage data', () => {
    expect(parseStoredWishlistSlugs('{bad-json')).toEqual([]);
    expect(parseStoredWishlistSlugs('123')).toEqual([]);
    expect(
      sanitizeWishlistSlugs(['Dell-RAM', 'dell-ram', '../bad/path', { slug: 'hp-ssd' }, ''])
    ).toEqual(['dell-ram', 'hp-ssd']);

    const added = toggleWishlistSlug([], 'Samsung-RAM-8GB');
    expect(added).toEqual(['samsung-ram-8gb']);
    const removed = toggleWishlistSlug(added, 'samsung-ram-8gb');
    expect(removed).toEqual([]);
  });
});

describe('Batch 9 — PWA manifest metadata', () => {
  it('declares valid RePart BD manifest pointing solely to existing icon.svg', () => {
    const m = manifest();
    expect(m.name).toBe('RePart BD');
    expect(m.short_name).toBe('RePart BD');
    expect(m.start_url).toBe('/');
    expect(m.display).toBe('standalone');
    expect(m.theme_color).toBe('#171717');
    expect(m.background_color).toBe('#F8F6F2');
    expect(m.icons).toEqual([{ src: '/icon.svg', sizes: 'any', type: 'image/svg+xml' }]);
  });
});
