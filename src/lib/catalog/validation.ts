import { z } from 'zod';
import type { BuybackStatus, ProductStatus, TestStatus } from '@/types/domain';

export const PRODUCT_IMAGE_MAX_BYTES = 5 * 1024 * 1024; // Matches product-images bucket limit
export const PRODUCT_IMAGE_ALLOWED_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
] as const;

export const MOVEMENT_TYPE_LABELS = {
  recovery_in: 'Recovery In',
  manual_adjustment: 'Manual Adjustment',
  order_deduction: 'Order Deduction',
  order_restore: 'Order Restore',
  return_restock: 'Return Restock',
  damaged_writeoff: 'Damaged Write-off',
} as const;

export type InventoryMovementType = keyof typeof MOVEMENT_TYPE_LABELS;

export const ADJUSTABLE_MOVEMENT_TYPES = [
  'manual_adjustment',
  'damaged_writeoff',
  'return_restock',
  'order_restore',
] as const;

export const PRODUCT_STATUS_LABELS: Record<ProductStatus, string> = {
  draft: 'Draft / Inactive',
  published: 'Published / Active',
  archived: 'Archived',
};

export function slugifyProductName(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 90);
}

export function isLowStock(stockQty: number, minStockThreshold: number): boolean {
  return stockQty > 0 && stockQty <= minStockThreshold;
}

export type StockAvailabilityStatus = 'in_stock' | 'low_stock' | 'out_of_stock';

/**
 * Returns honest customer-facing availability without leaking supplier/internal details.
 */
export function getStockAvailability(
  stockQty: number,
  minStockThreshold = 2
): {
  status: StockAvailabilityStatus;
  label: string;
  tone: 'positive' | 'pending' | 'danger';
} {
  if (stockQty <= 0) {
    return { status: 'out_of_stock', label: 'Out of stock', tone: 'danger' };
  }
  if (isLowStock(stockQty, minStockThreshold)) {
    return { status: 'low_stock', label: 'Low stock', tone: 'pending' };
  }
  return { status: 'in_stock', label: 'In stock', tone: 'positive' };
}

export const updateLowStockThresholdSchema = z.object({
  productId: z.string().uuid('Select a valid product.'),
  minStockThreshold: z
    .number()
    .int('Threshold must be a whole number.')
    .min(0, 'Threshold cannot be negative.')
    .max(10_000, 'Threshold is too large.'),
});

export function validateProductImageMeta(file: {
  name: string;
  type: string;
  size: number;
}): { valid: boolean; error?: string } {
  if (
    !PRODUCT_IMAGE_ALLOWED_MIME_TYPES.includes(
      file.type as (typeof PRODUCT_IMAGE_ALLOWED_MIME_TYPES)[number]
    )
  ) {
    return {
      valid: false,
      error: `"${file.name}" must be a JPEG, PNG, or WebP image.`,
    };
  }
  if (file.size <= 0) {
    return { valid: false, error: `"${file.name}" is empty.` };
  }
  if (file.size > PRODUCT_IMAGE_MAX_BYTES) {
    return { valid: false, error: `"${file.name}" exceeds the 5 MB upload limit.` };
  }
  return { valid: true };
}

export function getComponentPromotionEligibility(input: {
  addedToInventory: boolean;
  purchaseVerified: boolean;
  buybackStatus: BuybackStatus;
  testStatus: TestStatus;
}): {
  canPromoteToDraft: boolean;
  canPublishDirectly: boolean;
  reason: string;
} {
  if (input.addedToInventory) {
    return {
      canPromoteToDraft: false,
      canPublishDirectly: false,
      reason: 'Already promoted to inventory.',
    };
  }
  if (!input.purchaseVerified || !['paid', 'recovered'].includes(input.buybackStatus)) {
    return {
      canPromoteToDraft: false,
      canPublishDirectly: false,
      reason: `Blocked: buyback must be paid/recovered and purchase-verified (current: ${input.buybackStatus}).`,
    };
  }
  if (input.testStatus === 'recycling_only') {
    return {
      canPromoteToDraft: false,
      canPublishDirectly: false,
      reason: 'Blocked: recycling-only components cannot enter catalog inventory.',
    };
  }
  if (input.testStatus === 'untested' || input.testStatus === 'failed_donor') {
    return {
      canPromoteToDraft: true,
      canPublishDirectly: false,
      reason: 'Draft staging only: finish testing before publishing as sellable stock.',
    };
  }
  return {
    canPromoteToDraft: true,
    canPublishDirectly: true,
    reason: 'Purchase-verified and tested — ready to add to sellable stock.',
  };
}

const baseProductSchema = z.object({
  sku: z
    .string()
    .trim()
    .min(3, 'SKU must be at least 3 characters.')
    .max(40)
    .regex(/^[A-Za-z0-9-]+$/, 'SKU may only contain letters, numbers, and hyphens.'),
  slug: z
    .string()
    .trim()
    .min(3, 'Slug must be at least 3 characters.')
    .max(100)
    .regex(/^[a-z0-9-]+$/, 'Slug must be lowercase letters, numbers, and hyphens.'),
  name: z.string().trim().min(3, 'Product name is required.').max(140),
  categoryId: z.string().uuid('Please select a product category.'),
  brandId: z.string().uuid().optional().or(z.literal('')),
  priceBdt: z.number().finite().min(0, 'Price cannot be negative.').max(1_000_000),
  minStockThreshold: z.number().int().min(0).max(10_000),
  conditionGrade: z.enum(['A', 'B', 'C', 'D', 'E']),
  testStatus: z.enum([
    'tested_working',
    'partially_tested',
    'untested',
    'failed_donor',
    'recycling_only',
  ]),
  testNotes: z.string().trim().max(1500).optional().or(z.literal('')),
  knownDefects: z.string().trim().max(1500).optional().or(z.literal('')),
  warrantyDays: z.number().int().min(0).max(365),
  returnEligible: z.boolean(),
  compatibilityUncertain: z.boolean(),
  shortDescription: z.string().trim().min(5, 'Short description is required.').max(300),
  description: z.string().trim().max(4000).optional().or(z.literal('')),
  shippingInfo: z.string().trim().max(400).optional().or(z.literal('')),
  modelName: z.string().trim().max(120).optional().or(z.literal('')),
  productType: z.string().trim().max(80).optional().or(z.literal('')),
  features: z.string().trim().max(2000).optional().or(z.literal('')),
  additionalNotes: z.string().trim().max(1500).optional().or(z.literal('')),
  status: z.enum(['draft', 'published', 'archived']),
  isFeatured: z.boolean(),
  isRecentDrop: z.boolean().optional().default(false),
});

export const createProductSchema = baseProductSchema.extend({
  initialStockQty: z.number().int().min(0).max(100_000),
  initialStockReason: z.string().trim().max(250).optional().or(z.literal('')),
});

export const updateProductSchema = baseProductSchema.extend({
  productId: z.string().uuid(),
});

export const toggleProductStatusSchema = z.object({
  productId: z.string().uuid(),
  status: z.enum(['draft', 'published', 'archived']),
});

export const productCompatibilitySchema = z.object({
  productId: z.string().uuid(),
  brandName: z.string().trim().min(1, 'Brand is required.').max(60),
  modelName: z.string().trim().min(1, 'Model is required.').max(120),
  notes: z.string().trim().max(240).optional().or(z.literal('')),
});

export const adjustInventorySchema = z.object({
  productId: z.string().uuid('Select a product.'),
  direction: z.enum(['increase', 'decrease']),
  quantity: z.number().int().min(1, 'Quantity must be at least 1.').max(10_000),
  movementType: z.enum(ADJUSTABLE_MOVEMENT_TYPES),
  reason: z.string().trim().min(3, 'Enter a clear reason (at least 3 characters).').max(300),
  unitCostBdt: z.number().finite().min(0).max(1_000_000).nullable().optional(),
});

export const promoteRecoveredComponentSchema = z.discriminatedUnion('mode', [
  z.object({
    mode: z.literal('existing_product'),
    componentId: z.string().uuid(),
    targetProductId: z.string().uuid('Select a target product.'),
    reason: z.string().trim().max(300).optional().or(z.literal('')),
  }),
  z.object({
    mode: z.literal('new_product'),
    componentId: z.string().uuid(),
    sku: z
      .string()
      .trim()
      .min(3)
      .max(40)
      .regex(/^[A-Za-z0-9-]+$/),
    name: z.string().trim().min(3).max(140),
    categoryId: z.string().uuid('Select a category.'),
    brandId: z.string().uuid().optional().or(z.literal('')),
    priceBdt: z.number().finite().min(0).max(1_000_000),
    minStockThreshold: z.number().int().min(0).max(10_000).default(1),
    warrantyDays: z.number().int().min(0).max(365).default(0),
    status: z.enum(['draft', 'published']),
    shortDescription: z.string().trim().max(300).optional().or(z.literal('')),
    reason: z.string().trim().max(300).optional().or(z.literal('')),
  }),
]);
