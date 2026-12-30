import { z } from 'zod';
import { bdPhoneRegex } from '@/lib/domain/validation';

export const PARTNER_SERVICE_OPTIONS = [
  'Laptop & Notebook Repair',
  'Smartphone & Tablet Repair',
  'Micro-soldering / Board-level Repair',
  'Monitor & Display Replacement',
  'Desktop PC & PSU Refurbishment',
  'Networking / Router Maintenance',
] as const;

export const PARTNER_STATUS_LABELS = {
  pending: 'Pending Review',
  under_review: 'Under Review',
  approved: 'Approved',
  rejected: 'Rejected',
} as const;

export type PartnerApplicationStatus = keyof typeof PARTNER_STATUS_LABELS;

export const submitPartnerApplicationSchema = z.object({
  businessName: z.string().trim().min(2, 'Business name is required.').max(120),
  contactPerson: z.string().trim().min(2, 'Contact person name is required.').max(80),
  phone: z
    .string()
    .trim()
    .regex(bdPhoneRegex, 'Enter a valid Bangladeshi mobile number (11 digits starting with 013–019).'),
  email: z.string().trim().email('Enter a valid email address.').optional().or(z.literal('')),
  location: z.string().trim().min(5, 'Provide business address or city/area.').max(200),
  businessType: z.string().trim().max(80).optional().or(z.literal('')),
  repairCategories: z
    .array(z.string().trim().min(2).max(80))
    .min(1, 'Select at least one repair or service category.')
    .max(10),
  estimatedMonthlyDemand: z.string().trim().max(120).optional().or(z.literal('')),
  additionalInfo: z.string().trim().max(1200).optional().or(z.literal('')),
  contactConsent: z.literal(true, {
    errorMap: () => ({ message: 'Please confirm consent for RePart BD to contact your business.' }),
  }),
});

export const updatePartnerApplicationSchema = z.object({
  applicationId: z.string().uuid(),
  status: z.enum(['pending', 'under_review', 'approved', 'rejected']),
  adminNotes: z.string().trim().max(1500).optional().or(z.literal('')),
});
