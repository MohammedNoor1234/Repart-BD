import { z } from 'zod';

export const bdPhoneRegex = /^(?:\+?88)?01[3-9]\d{8}$/;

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
