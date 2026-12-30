import { z } from 'zod';
import type { GuidanceTone } from '@/lib/domain/customer-guidance';
import { bdPhoneRegex } from '@/lib/domain/validation';

export const SELLER_BUSINESS_TYPES = [
  { value: 'retail_shop', label: 'Retail Electronics / Parts Shop' },
  { value: 'wholesaler', label: 'Wholesale Parts Supplier' },
  { value: 'refurbisher', label: 'Device Refurbisher' },
  { value: 'individual_technician', label: 'Independent Technician' },
  { value: 'other', label: 'Other Electronics Business' },
] as const;

export const SELLER_STATUS_VALUES = [
  'pending',
  'under_review',
  'approved',
  'rejected',
  'suspended',
] as const;

export type SellerStatus = (typeof SELLER_STATUS_VALUES)[number];

export const SELLER_STATUS_LABELS: Record<SellerStatus, string> = {
  pending: 'Pending Review',
  under_review: 'Under Review',
  approved: 'Approved',
  rejected: 'Rejected',
  suspended: 'Suspended',
};

export function getSellerStatusTone(status: string): GuidanceTone {
  if (status === 'approved') return 'accepted';
  if (status === 'rejected' || status === 'suspended') return 'danger';
  return 'pending';
}

export const PAYOUT_STATUS_LABELS = {
  pending: 'Pending Review',
  approved: 'Approved (Awaiting Settlement)',
  paid: 'Paid (Settled Manually)',
  held: 'Held',
} as const;

export const sellerApplicationSchema = z.object({
  businessName: z.string().trim().min(2, 'Enter your business name.').max(120),
  contactPerson: z.string().trim().min(2, 'Enter the contact person name.').max(80),
  phone: z
    .string()
    .trim()
    .regex(
      bdPhoneRegex,
      'Enter a valid Bangladeshi mobile number (11 digits starting with 013–019).'
    ),
  businessAddress: z.string().trim().min(8, 'Enter your complete business address.').max(260),
  businessType: z.enum([
    'retail_shop',
    'wholesaler',
    'refurbisher',
    'individual_technician',
    'other',
  ]),
});

export const adminUpdateSellerSchema = z.object({
  sellerId: z.string().uuid(),
  status: z.enum(SELLER_STATUS_VALUES),
  commissionRatePct: z.number().finite().min(0).max(50),
  adminNotes: z.string().trim().max(1500).optional().or(z.literal('')),
});

export const sellerSubmitProductSchema = z.object({
  name: z.string().trim().min(3, 'Product name is required.').max(140),
  sku: z
    .string()
    .trim()
    .min(3, 'SKU must be at least 3 characters.')
    .max(40)
    .regex(/^[A-Za-z0-9-]+$/, 'SKU may only contain letters, numbers, and hyphens.'),
  categoryId: z.string().uuid('Select a category.'),
  priceBdt: z.number().finite().min(0).max(1_000_000),
  initialStockQty: z.number().int().min(0).max(10_000),
  conditionGrade: z.enum(['A', 'B', 'C', 'D', 'E']),
  testStatus: z.enum(['tested_working', 'partially_tested', 'untested', 'failed_donor']),
  shortDescription: z.string().trim().min(5, 'Add a short description.').max(300),
});

export const sellerUpdateDraftProductSchema = z.object({
  productId: z.string().uuid('Invalid product reference.'),
  name: z.string().trim().min(3, 'Product name must be at least 3 characters.').max(140),
  priceBdt: z.number().finite().min(0).max(1_000_000),
  stockQty: z.number().int().min(0).max(10_000),
  conditionGrade: z.enum(['A', 'B', 'C', 'D', 'E']),
  testStatus: z.enum(['tested_working', 'partially_tested', 'untested', 'failed_donor']),
  shortDescription: z.string().trim().min(5, 'Add a short description (min 5 characters).').max(300),
});

export const sellerArchiveProductSchema = z.object({
  productId: z.string().uuid('Invalid product reference.'),
});

export const adminReviewSellerProductSchema = z.object({
  productId: z.string().uuid(),
  sellerId: z.string().uuid(),
  approvalStatus: z.enum(['approved', 'rejected']),
  publish: z.boolean().optional(),
});

export const adminRecordPayoutSchema = z.object({
  sellerId: z.string().uuid(),
  orderId: z.string().uuid().optional().or(z.literal('')),
  grossAmountBdt: z.number().finite().positive('Gross amount must be greater than 0.').max(5_000_000),
  commissionRatePct: z.number().finite().min(0).max(50),
  status: z.enum(['pending', 'approved', 'paid', 'held']),
  referenceNote: z.string().trim().max(300).optional().or(z.literal('')),
});

export function isMissingSellerSchemaError(
  err: { code?: string; message?: string } | null
): boolean {
  if (!err) return false;
  return (
    err.code === '42P01' ||
    err.code === '42703' ||
    err.code === 'PGRST205' ||
    err.code === 'PGRST204' ||
    err.code === 'PGRST202' ||
    /seller_applications|seller_payouts|submit_seller_application|seller_id|approval_status/i.test(
      err.message ?? ''
    )
  );
}
