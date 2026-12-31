import { z } from 'zod';

export const DISPUTE_ENTITY_TYPES = [
  'order',
  'buyback_request',
  'repair_job',
  'seller_payout',
] as const;

export const DISPUTE_CATEGORIES = [
  'delivery_issue',
  'payment_mismatch',
  'item_quality',
  'buyback_valuation',
  'repair_quality',
  'seller_settlement',
  'other',
] as const;

export const DISPUTE_STATUSES = ['open', 'investigating', 'resolved', 'dismissed'] as const;
export const DISPUTE_PRIORITIES = ['low', 'medium', 'high', 'urgent'] as const;

export const submitDisputeSchema = z.object({
  entityType: z.enum(DISPUTE_ENTITY_TYPES),
  entityId: z.string().uuid('Invalid reference ID.'),
  category: z.enum(DISPUTE_CATEGORIES),
  summary: z
    .string()
    .trim()
    .min(10, 'Describe the issue in at least 10 characters.')
    .max(1500, 'Summary must be 1,500 characters or fewer.'),
});

export const adminUpdateDisputeSchema = z.object({
  disputeId: z.string().uuid(),
  status: z.enum(DISPUTE_STATUSES),
  priority: z.enum(DISPUTE_PRIORITIES),
  resolutionNote: z.string().trim().max(1500).optional().or(z.literal('')),
  adminNotes: z.string().trim().max(1500).optional().or(z.literal('')),
});

export const DISPUTE_STATUS_LABELS: Record<(typeof DISPUTE_STATUSES)[number], string> = {
  open: 'Open',
  investigating: 'Investigating',
  resolved: 'Resolved',
  dismissed: 'Dismissed',
};

export const DISPUTE_CATEGORY_LABELS: Record<(typeof DISPUTE_CATEGORIES)[number], string> = {
  delivery_issue: 'Delivery Issue',
  payment_mismatch: 'Payment Mismatch',
  item_quality: 'Item Quality',
  buyback_valuation: 'Buyback Valuation',
  repair_quality: 'Repair Quality',
  seller_settlement: 'Seller Settlement',
  other: 'Other',
};
