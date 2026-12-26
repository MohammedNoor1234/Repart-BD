import { z } from 'zod';

export const bdPhoneRegex = /^(?:\+?88)?01[3-9]\d{8}$/;

export const buybackSubmissionSchema = z.object({
  categoryId: z.string().uuid('Please select a valid device category.'),
  brandName: z.string().trim().min(2, 'Brand is required.').max(60),
  modelName: z.string().trim().min(2, 'Model is required.').max(100),
  approximateAge: z.string().trim().max(40).optional(),
  conditionSummary: z.string().trim().min(5, 'Describe overall physical condition.').max(240),
  faultDescription: z.string().trim().min(10, 'Describe faults or damage clearly.').max(1500),
  powersOn: z.boolean(),
  missingParts: z.string().trim().max(300).optional(),
  expectedPriceBdt: z.number().min(0, 'Expected price cannot be negative.').max(500000).nullable(),
  pickupPreference: z.enum(['pickup', 'dropoff', 'courier']),
  contactName: z.string().trim().min(2, 'Contact name is required.').max(80),
  contactPhone: z
    .string()
    .trim()
    .regex(bdPhoneRegex, 'Enter a valid Bangladeshi mobile number (e.g., 017XXXXXXXX).'),
  contactEmail: z.string().trim().email('Enter a valid email address.').optional().or(z.literal('')),
  collectionAddress: z.string().trim().min(8, 'Provide a complete collection or return address.').max(300),
  ownershipConfirmed: z.literal(true, {
    errorMap: () => ({ message: 'You must confirm legal ownership of the device.' }),
  }),
  policyAccepted: z.literal(true, {
    errorMap: () => ({ message: 'You must accept the inspection and return-shipping policy.' }),
  }),
  dataWipeAcknowledged: z.boolean(),
});

export const partRequestSchema = z.object({
  partName: z.string().trim().min(3, 'Part name is required.').max(120),
  categoryName: z.string().trim().min(2, 'Category is required.').max(80),
  brandModel: z.string().trim().min(2, 'Brand/model is required.').max(120),
  specification: z.string().trim().max(400).optional(),
  quantity: z.number().int().min(1).max(500),
  maxBudgetBdt: z.number().min(0).max(500000).nullable().optional(),
  notes: z.string().trim().max(800).optional(),
  contactName: z.string().trim().min(2).max(80),
  contactPhone: z.string().trim().regex(bdPhoneRegex, 'Valid Bangladeshi mobile number required.'),
  contactEmail: z.string().trim().email().optional().or(z.literal('')),
});

export const contactMessageSchema = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().email(),
  phone: z.string().trim().regex(bdPhoneRegex, 'Valid Bangladeshi mobile number required.').optional().or(z.literal('')),
  subject: z.string().trim().min(3).max(140),
  message: z.string().trim().min(10).max(2000),
});

export function generateReferenceCode(prefix: 'RPB' | 'ORD', date = new Date()): string {
  const yy = String(date.getFullYear()).slice(-2);
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  const random = Math.random().toString(36).substring(2, 6).toUpperCase();
  return `${prefix}-${yy}${mm}${dd}-${random}`;
}
