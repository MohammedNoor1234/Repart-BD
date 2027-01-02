import { z } from 'zod';

/**
 * Strict Bangladesh mobile regex:
 * - Local 11 digits: 013XXXXXXXX–019XXXXXXXX
 * - International 14 chars: +88013XXXXXXXX–+88019XXXXXXXX
 * Rejects letters, symbols, wrong lengths, missing '+', and 010–012 prefixes.
 */
export const bdPhoneRegex = /^(?:\+88)?01[3-9]\d{8}$/;
export const BD_PHONE_PATTERN = '(?:\\+88)?01[3-9][0-9]{8}';
export const BD_PHONE_PLACEHOLDER = '01XXXXXXXXX or +8801XXXXXXXXX';
export const BD_PHONE_ERROR_MESSAGE =
  'Enter a valid Bangladesh mobile number: 01XXXXXXXXX (11 digits) or +8801XXXXXXXXX (14 characters).';

/**
 * Keeps digits only plus an optional single leading '+' without altering country code.
 */
export function sanitizeBdPhoneInput(raw: string): string {
  const trimmed = raw.trimStart();
  const hasPlus = trimmed.startsWith('+');
  const digits = trimmed.replace(/\D/g, '');
  const maxDigits = hasPlus ? 13 : 11;
  return `${hasPlus ? '+' : ''}${digits.slice(0, maxDigits)}`;
}

export const partRequestSchema = z.object({
  partName: z.string().trim().min(3, 'Part name is required.').max(120),
  categoryName: z.string().trim().min(2, 'Category is required.').max(80),
  brandModel: z.string().trim().min(2, 'Brand/model is required.').max(120),
  specification: z.string().trim().max(400).optional(),
  quantity: z.number().int().min(1).max(500),
  maxBudgetBdt: z.number().min(0).max(500000).nullable().optional(),
  notes: z.string().trim().max(800).optional(),
  contactName: z.string().trim().min(2).max(80),
  contactPhone: z.string().trim().regex(bdPhoneRegex, BD_PHONE_ERROR_MESSAGE),
  contactEmail: z
    .string()
    .trim()
    .min(1, 'Email address is required.')
    .email('Enter a valid email address.'),
});

export const contactMessageSchema = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().min(1, 'Email address is required.').email('Enter a valid email address.'),
  phone: z
    .string()
    .trim()
    .regex(bdPhoneRegex, BD_PHONE_ERROR_MESSAGE)
    .optional()
    .or(z.literal('')),
  subject: z.string().trim().min(3).max(140),
  message: z.string().trim().min(10).max(2000),
});
