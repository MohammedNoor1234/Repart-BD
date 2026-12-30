import { z } from 'zod';
import type { GuidanceTone } from '@/lib/domain/customer-guidance';
import { bdPhoneRegex } from '@/lib/domain/validation';

export type ContactMessageStatus = 'new' | 'read' | 'replied' | 'archived';

export const CONTACT_STATUS_LABELS: Record<ContactMessageStatus, string> = {
  new: 'New',
  read: 'Read',
  replied: 'Replied',
  archived: 'Archived',
};

export const CONTACT_STATUS_VALUES = ['new', 'read', 'replied', 'archived'] as const;

export type PartRequestStatus =
  | 'submitted'
  | 'reviewing'
  | 'sourcing'
  | 'quoted'
  | 'fulfilled'
  | 'unavailable'
  | 'closed';

export const PART_REQUEST_STATUS_LABELS: Record<PartRequestStatus, string> = {
  submitted: 'Submitted',
  reviewing: 'Reviewing',
  sourcing: 'Sourcing',
  quoted: 'Quoted',
  fulfilled: 'Fulfilled',
  unavailable: 'Unavailable',
  closed: 'Closed',
};

export const PART_REQUEST_STATUS_VALUES = [
  'submitted',
  'reviewing',
  'sourcing',
  'quoted',
  'fulfilled',
  'unavailable',
  'closed',
] as const;

export const submitContactMessageSchema = z.object({
  name: z.string().trim().min(2, 'Enter your full name.').max(80),
  email: z.string().trim().email('Enter a valid email address.').max(120),
  phone: z
    .string()
    .trim()
    .regex(bdPhoneRegex, 'Enter a valid Bangladeshi mobile number (11 digits starting with 013–019).')
    .optional()
    .or(z.literal('')),
  subject: z.string().trim().min(4, 'Subject must be at least 4 characters.').max(140),
  message: z.string().trim().min(10, 'Message must be at least 10 characters.').max(2000),
});

export const updateContactMessageSchema = z.object({
  messageId: z.string().uuid('Invalid message identifier.'),
  status: z.enum(CONTACT_STATUS_VALUES),
  adminNotes: z.string().trim().max(1000).optional().or(z.literal('')),
});

export const submitPartRequestSchema = z.object({
  partName: z.string().trim().min(3, 'Enter the part name.').max(120),
  categoryName: z.string().trim().min(2, 'Select or enter a category.').max(80),
  brandModel: z.string().trim().min(2, 'Specify compatible brand and model.').max(120),
  specification: z.string().trim().max(600).optional().or(z.literal('')),
  quantity: z.number().int().min(1, 'Quantity must be at least 1.').max(500),
  maxBudgetBdt: z
    .number()
    .finite()
    .min(0, 'Budget cannot be negative.')
    .max(500_000, 'Budget seems unusually high.')
    .nullable(),
  notes: z.string().trim().max(1000).optional().or(z.literal('')),
  contactName: z.string().trim().min(2, 'Contact name is required.').max(80),
  contactPhone: z
    .string()
    .trim()
    .regex(bdPhoneRegex, 'Enter a valid Bangladeshi mobile number (11 digits starting with 013–019).'),
  contactEmail: z
    .string()
    .trim()
    .email('Enter a valid email address.')
    .max(120)
    .optional()
    .or(z.literal('')),
});

export const updatePartRequestSchema = z.object({
  requestId: z.string().uuid('Invalid part request identifier.'),
  status: z.enum(PART_REQUEST_STATUS_VALUES),
  adminNotes: z.string().trim().max(1000).optional().or(z.literal('')),
});

export function getPartRequestBadgeTone(status: PartRequestStatus): GuidanceTone {
  if (status === 'fulfilled' || status === 'quoted') return 'positive';
  if (status === 'unavailable') return 'danger';
  return 'neutral';
}

export function getContactMessageBadgeTone(status: ContactMessageStatus): GuidanceTone {
  if (status === 'replied') return 'positive';
  if (status === 'new') return 'action';
  return 'neutral';
}
