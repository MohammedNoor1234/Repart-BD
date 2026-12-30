import { describe, expect, it } from 'vitest';
import {
  CATEGORY_TAXONOMY,
  filterProductsByTaxonomy,
  findCategoryTaxonomy,
  findSubcategoryTaxonomy,
} from '../taxonomy';
import { applyCategoryProductFilters } from '@/components/marketplace/CategoryCatalogShell';
import {
  filterActiveAnnouncements,
  normalizeAnnouncementsSetting,
} from '@/lib/cms/announcements';
import {
  createThreadSchema,
  isMissingMessagingTableError,
  replyMessageSchema,
} from '@/lib/messages/validation';
import type { ProductSummary } from '@/types/domain';

const SAMPLE_PRODUCTS: ProductSummary[] = [
  {
    id: 'p1',
    sku: 'RAM-001',
    slug: 'ddr4-8gb-samsung',
    name: 'Samsung 8GB DDR4 SO-DIMM RAM',
    categoryName: 'Memory (RAM)',
    categorySlug: 'memory-ram',
    brandName: 'Samsung',
    brandSlug: 'samsung',
    priceBdt: 1800,
    stockQty: 4,
    conditionGrade: 'B',
    testStatus: 'tested_working',
    testNotes: '',
    knownDefects: '',
    warrantyDays: 30,
    returnEligible: true,
    compatibilityUncertain: false,
    shortDescription: 'Pulled laptop DDR4 memory module',
    isFeatured: true,
    primaryImageUrl: null,
    createdAt: '2026-12-20T00:00:00Z',
  },
  {
    id: 'p2',
    sku: 'PHN-001',
    slug: 'iphone-12-oled-display',
    name: 'iPhone 12 OLED Display Assembly',
    categoryName: 'Mobile Phone Parts',
    categorySlug: 'mobile-phone-parts',
    brandName: 'Apple',
    brandSlug: 'apple',
    priceBdt: 8500,
    stockQty: 0,
    conditionGrade: 'A',
    testStatus: 'tested_working',
    testNotes: '',
    knownDefects: '',
    warrantyDays: 14,
    returnEligible: true,
    compatibilityUncertain: false,
    shortDescription: 'Original pulled smartphone screen',
    isFeatured: false,
    primaryImageUrl: null,
    createdAt: '2026-12-25T00:00:00Z',
  },
  {
    id: 'p3',
    sku: 'RTR-001',
    slug: 'tplink-router-board',
    name: 'TP-Link Dual-Band Wi-Fi Router',
    categoryName: 'Networking',
    categorySlug: 'networking',
    brandName: 'TP-Link',
    brandSlug: 'tp-link',
    priceBdt: 1200,
    stockQty: 2,
    conditionGrade: 'C',
    testStatus: 'partially_tested',
    testNotes: '',
    knownDefects: '',
    warrantyDays: 7,
    returnEligible: true,
    compatibilityUncertain: false,
    shortDescription: 'Recovered wireless networking router',
    isFeatured: false,
    primaryImageUrl: null,
    createdAt: '2026-12-28T00:00:00Z',
  },
];

describe('Batch 4 — Categories taxonomy & filtering', () => {
  it('defines all five requested main categories and resolves shareable slugs', () => {
    expect(CATEGORY_TAXONOMY.map((c) => c.slug)).toEqual([
      'mobile-phone-parts',
      'laptop-desktop',
      'tv-monitor',
      'home-appliance',
      'other-electronics',
    ]);
    expect(findCategoryTaxonomy('laptop-desktop')?.subcategories.length).toBe(8);
    expect(findSubcategoryTaxonomy('mobile-phone-parts', 'charging-ports')?.subcategory.name).toBe(
      'Charging Ports'
    );
    expect(findSubcategoryTaxonomy('mobile-phone-parts', 'nonexistent')).toBeNull();
  });

  it('matches real products to categories/subcategories and returns empty arrays honestly', () => {
    const laptop = findCategoryTaxonomy('laptop-desktop')!;
    const ramSub = laptop.subcategories.find((s) => s.slug === 'ram')!;
    const hddSub = laptop.subcategories.find((s) => s.slug === 'hdd')!;

    expect(filterProductsByTaxonomy(SAMPLE_PRODUCTS, laptop, ramSub).map((p) => p.sku)).toEqual([
      'RAM-001',
    ]);
    expect(filterProductsByTaxonomy(SAMPLE_PRODUCTS, laptop, hddSub)).toEqual([]);

    const mobile = findCategoryTaxonomy('mobile-phone-parts')!;
    const displays = mobile.subcategories.find((s) => s.slug === 'displays')!;
    expect(filterProductsByTaxonomy(SAMPLE_PRODUCTS, mobile, displays).map((p) => p.sku)).toEqual([
      'PHN-001',
    ]);
  });

  it('filters by brand, min/max price, in-stock flag, and sorts accurately', () => {
    const inStockLow = applyCategoryProductFilters(SAMPLE_PRODUCTS, {
      inStock: '1',
      minPrice: '1000',
      maxPrice: '2000',
      sort: 'price_asc',
    });
    expect(inStockLow.map((p) => p.sku)).toEqual(['RTR-001', 'RAM-001']);

    const byBrand = applyCategoryProductFilters(SAMPLE_PRODUCTS, { brand: 'samsung' });
    expect(byBrand.map((p) => p.sku)).toEqual(['RAM-001']);

    const desc = applyCategoryProductFilters(SAMPLE_PRODUCTS, { sort: 'price_desc' });
    expect(desc.map((p) => p.sku)).toEqual(['PHN-001', 'RAM-001', 'RTR-001']);
  });
});

describe('Batch 4 — Announcements visibility rules', () => {
  it('shows only published announcements within their active date window', () => {
    const now = Date.parse('2026-12-30T12:00:00Z');
    const items = normalizeAnnouncementsSetting({
      items: [
        { id: 'a1', title: 'Active', content: 'Open now', type: 'info', isPublished: true },
        { id: 'a2', title: 'Draft', content: 'Hidden draft', type: 'promo', isPublished: false },
        {
          id: 'a3',
          title: 'Future',
          content: 'Starts later',
          type: 'info',
          isPublished: true,
          startsAt: '2027-01-10T00:00:00Z',
        },
        {
          id: 'a4',
          title: 'Expired',
          content: 'Already ended',
          type: 'warning',
          isPublished: true,
          endsAt: '2026-12-01T00:00:00Z',
        },
      ],
    });

    const active = filterActiveAnnouncements(items, now);
    expect(active.map((a) => a.id)).toEqual(['a1']);
  });
});

describe('Batch 4 — Messaging validation & graceful migration detection', () => {
  it('validates thread creation and reply schemas cleanly', () => {
    expect(
      createThreadSchema.safeParse({
        entityType: 'order',
        entityId: '11111111-1111-4111-8111-111111111111',
        subject: 'Question on order',
        body: 'When will this ship?',
      }).success
    ).toBe(true);

    expect(
      createThreadSchema.safeParse({
        entityType: 'order',
        entityId: 'not-a-uuid',
        subject: 'Hi',
        body: '?',
      }).success
    ).toBe(false);

    expect(
      replyMessageSchema.safeParse({
        threadId: '11111111-1111-4111-8111-111111111111',
        body: 'Thanks for confirming.',
      }).success
    ).toBe(true);
  });

  it('detects missing messaging table errors for migration 0011 graceful fallback', () => {
    expect(
      isMissingMessagingTableError({ code: 'PGRST205', message: 'table not found' })
    ).toBe(true);
    expect(
      isMissingMessagingTableError({
        code: '42P01',
        message: 'relation "public.conversation_threads" does not exist',
      })
    ).toBe(true);
    expect(isMissingMessagingTableError({ code: '23505', message: 'duplicate key' })).toBe(false);
  });
});
