import { z } from 'zod';

export const faqSchema = z.object({
  category: z.string().trim().min(2, 'Category is required.').max(60),
  question: z.string().trim().min(5, 'Question must be at least 5 characters.').max(240),
  answer: z.string().trim().min(10, 'Answer must be at least 10 characters.').max(2000),
  sortOrder: z.number().int().min(0).max(9999),
  isPublished: z.boolean(),
});

export const updateFaqSchema = faqSchema.extend({
  id: z.string().uuid('Invalid FAQ identifier.'),
});

export const contentPageSchema = z.object({
  slug: z
    .string()
    .trim()
    .min(2)
    .max(80)
    .regex(/^[a-z0-9-]+$/, 'Invalid content page slug.'),
  title: z.string().trim().min(2, 'Title is required.').max(140),
  subtitle: z.string().trim().max(260).optional().or(z.literal('')),
  bodyMarkdown: z.string().trim().min(10, 'Body content is required.').max(20_000),
  seoTitle: z.string().trim().max(140).optional().or(z.literal('')),
  seoDescription: z.string().trim().max(260).optional().or(z.literal('')),
  isPublished: z.boolean(),
});

export const brandSettingsSchema = z.object({
  name: z.string().trim().min(2, 'Brand name is required.').max(80),
  tagline: z.string().trim().min(3, 'Tagline is required.').max(140),
  supportingMessage: z.string().trim().min(10).max(400),
  hubAddress: z.string().trim().min(5, 'Hub address is required.').max(220),
  supportEmail: z.string().trim().email('Enter a valid support email.').max(120),
  supportPhone: z.string().trim().min(6, 'Support phone is required.').max(40),
  operatingHours: z.string().trim().min(4).max(120),
});

export const shippingRulesSchema = z.object({
  dhakaFlatBdt: z.number().finite().min(0, 'Fee cannot be negative.').max(5000),
  outsideDhakaFlatBdt: z.number().finite().min(0, 'Fee cannot be negative.').max(5000),
  freeShippingThresholdBdt: z.number().finite().min(0, 'Threshold cannot be negative.').max(200_000),
  policyNotes: z.string().trim().max(400).optional().or(z.literal('')),
});

const SENSITIVE_AUDIT_KEYS = /password|secret|token|key|imei|serial|restricted|credential|admin_notes|rejection_reason|phone|email|address/i;

/**
 * Redacts potentially sensitive keys before rendering audit_logs JSON to administrators.
 */
export function sanitizeAuditJson(
  input: Record<string, unknown> | null | undefined
): Record<string, unknown> | null {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return null;
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(input)) {
    if (SENSITIVE_AUDIT_KEYS.test(k)) {
      out[k] = '[redacted]';
    } else if (v && typeof v === 'object' && !Array.isArray(v)) {
      out[k] = sanitizeAuditJson(v as Record<string, unknown>);
    } else {
      out[k] = v;
    }
  }
  return out;
}
