import { describe, expect, it } from 'vitest';
import {
  adjustInventorySchema,
  createProductSchema,
  getComponentPromotionEligibility,
  isLowStock,
  promoteRecoveredComponentSchema,
  slugifyProductName,
  validateProductImageMeta,
} from '../validation';

describe('Catalog & Inventory Validation', () => {
  it('generates clean URL slugs', () => {
    expect(slugifyProductName('Samsung 8GB DDR4-3200 SO-DIMM (Pulled)')).toBe(
      'samsung-8gb-ddr4-3200-so-dimm-pulled'
    );
  });

  it('detects low-stock products accurately', () => {
    expect(isLowStock(2, 2)).toBe(true);
    expect(isLowStock(1, 3)).toBe(true);
    expect(isLowStock(0, 3)).toBe(false); // out-of-stock is distinct from low-stock
    expect(isLowStock(5, 3)).toBe(false);
  });

  it('validates product image MIME types and 5 MB limit', () => {
    expect(validateProductImageMeta({ name: 'a.jpg', type: 'image/jpeg', size: 1024 }).valid).toBe(true);
    expect(validateProductImageMeta({ name: 'b.png', type: 'image/png', size: 5000 }).valid).toBe(true);
    expect(validateProductImageMeta({ name: 'c.pdf', type: 'application/pdf', size: 1000 }).valid).toBe(false);
    expect(validateProductImageMeta({ name: 'd.webp', type: 'image/webp', size: 6 * 1024 * 1024 }).valid).toBe(false);
    expect(validateProductImageMeta({ name: 'e.png', type: 'image/png', size: 0 }).valid).toBe(false);
  });

  it('requires valid SKU, slug, category, and non-negative price on product creation', () => {
    const valid = createProductSchema.safeParse({
      sku: 'RPB-RAM-999',
      slug: 'samsung-8gb-ddr4-999',
      name: 'Samsung 8GB DDR4 SO-DIMM',
      categoryId: '11111111-1111-4111-8111-111111111111',
      priceBdt: 1850,
      initialStockQty: 4,
      minStockThreshold: 2,
      conditionGrade: 'A',
      testStatus: 'tested_working',
      warrantyDays: 14,
      returnEligible: true,
      compatibilityUncertain: false,
      shortDescription: 'MemTest86 passed recovered laptop RAM.',
      status: 'published',
      isFeatured: false,
    });
    expect(valid.success).toBe(true);

    const invalid = createProductSchema.safeParse({
      sku: 'bad sku!',
      slug: 'Bad Slug',
      name: 'X',
      categoryId: 'not-uuid',
      priceBdt: -100,
      initialStockQty: 0,
      minStockThreshold: 0,
      conditionGrade: 'A',
      testStatus: 'tested_working',
      warrantyDays: 0,
      returnEligible: true,
      compatibilityUncertain: false,
      shortDescription: 'ok',
      status: 'draft',
      isFeatured: false,
    });
    expect(invalid.success).toBe(false);
  });

  it('enforces reason and positive quantity on inventory adjustments', () => {
    expect(
      adjustInventorySchema.safeParse({
        productId: '11111111-1111-4111-8111-111111111111',
        direction: 'increase',
        quantity: 3,
        movementType: 'manual_adjustment',
        reason: 'Physical shelf recount',
      }).success
    ).toBe(true);

    expect(
      adjustInventorySchema.safeParse({
        productId: '11111111-1111-4111-8111-111111111111',
        direction: 'decrease',
        quantity: 0,
        movementType: 'damaged_writeoff',
        reason: 'no',
      }).success
    ).toBe(false);
  });

  it('blocks unpaid, already-promoted, and recycling_only recovered components', () => {
    expect(
      getComponentPromotionEligibility({
        addedToInventory: true,
        purchaseVerified: true,
        buybackStatus: 'recovered',
        testStatus: 'tested_working',
      }).canPromoteToDraft
    ).toBe(false);

    expect(
      getComponentPromotionEligibility({
        addedToInventory: false,
        purchaseVerified: false,
        buybackStatus: 'offer_rejected',
        testStatus: 'tested_working',
      }).canPromoteToDraft
    ).toBe(false);

    expect(
      getComponentPromotionEligibility({
        addedToInventory: false,
        purchaseVerified: true,
        buybackStatus: 'recovered',
        testStatus: 'recycling_only',
      }).canPromoteToDraft
    ).toBe(false);

    const untested = getComponentPromotionEligibility({
      addedToInventory: false,
      purchaseVerified: true,
      buybackStatus: 'recovered',
      testStatus: 'untested',
    });
    expect(untested.canPromoteToDraft).toBe(true);
    expect(untested.canPublishDirectly).toBe(false);

    const ready = getComponentPromotionEligibility({
      addedToInventory: false,
      purchaseVerified: true,
      buybackStatus: 'paid',
      testStatus: 'tested_working',
    });
    expect(ready.canPromoteToDraft).toBe(true);
    expect(ready.canPublishDirectly).toBe(true);
  });

  it('validates recovered component promotion payloads', () => {
    expect(
      promoteRecoveredComponentSchema.safeParse({
        mode: 'existing_product',
        componentId: '11111111-1111-4111-8111-111111111111',
        targetProductId: '22222222-2222-4222-8222-222222222222',
      }).success
    ).toBe(true);

    expect(
      promoteRecoveredComponentSchema.safeParse({
        mode: 'new_product',
        componentId: '11111111-1111-4111-8111-111111111111',
        sku: 'RPB-REC-001',
        name: 'Dell Latitude 5420 Keyboard',
        categoryId: '33333333-3333-4333-8333-333333333333',
        priceBdt: 1600,
        status: 'draft',
      }).success
    ).toBe(true);
  });
});
