import { z } from 'zod';
import { bdPhoneRegex } from '@/lib/domain/validation';

export const BUYBACK_IMAGE_MAX_BYTES = 5 * 1024 * 1024; // 5 MB (matches buyback-photos bucket limit)
export const BUYBACK_IMAGE_MAX_COUNT = 5;
export const BUYBACK_ALLOWED_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;

export const INSPECTION_EVIDENCE_MAX_BYTES = 8 * 1024 * 1024; // 8 MB (matches inspection-evidence bucket limit)
export const INSPECTION_EVIDENCE_MAX_COUNT = 10;
export const INSPECTION_EVIDENCE_ALLOWED_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/pdf',
] as const;

export const CUSTOMER_CANCELLABLE_BUYBACK_STATUSES: ReadonlySet<string> = new Set([
  'submitted',
  'under_review',
  'initial_quoted',
  'awaiting_shipment',
  'in_transit_to_hub',
]);

export function validateInspectionEvidenceMeta(file: {
  name: string;
  type: string;
  size: number;
}): { valid: boolean; error?: string } {
  if (
    !INSPECTION_EVIDENCE_ALLOWED_MIME_TYPES.includes(
      file.type as (typeof INSPECTION_EVIDENCE_ALLOWED_MIME_TYPES)[number]
    )
  ) {
    return {
      valid: false,
      error: `"${file.name}" must be a JPEG, PNG, WebP image, or PDF document.`,
    };
  }
  if (file.size <= 0) {
    return { valid: false, error: `"${file.name}" is empty.` };
  }
  if (file.size > INSPECTION_EVIDENCE_MAX_BYTES) {
    return {
      valid: false,
      error: `"${file.name}" exceeds the 8 MB inspection evidence limit.`,
    };
  }
  return { valid: true };
}

export const cancelBuybackSchema = z.object({
  buybackRequestId: z.string().uuid('Invalid buyback request identifier.'),
  reason: z
    .string()
    .trim()
    .min(3, 'Please provide a brief cancellation reason (at least 3 characters).')
    .max(400, 'Reason must be under 400 characters.'),
});

export function validateBuybackImageMeta(file: { name: string; type: string; size: number }): {
  valid: boolean;
  error?: string;
} {
  if (!BUYBACK_ALLOWED_MIME_TYPES.includes(file.type as (typeof BUYBACK_ALLOWED_MIME_TYPES)[number])) {
    return {
      valid: false,
      error: `"${file.name}" must be a JPEG, PNG, or WebP image.`,
    };
  }
  if (file.size <= 0) {
    return { valid: false, error: `"${file.name}" is empty.` };
  }
  if (file.size > BUYBACK_IMAGE_MAX_BYTES) {
    return {
      valid: false,
      error: `"${file.name}" exceeds the 5 MB upload limit.`,
    };
  }
  return { valid: true };
}

export const submitBuybackSchema = z.object({
  categoryId: z.string().uuid('Please select a valid device category.'),
  brandId: z.string().uuid().optional().or(z.literal('')),
  brandName: z.string().trim().min(2, 'Brand name is required.').max(60),
  modelName: z.string().trim().min(2, 'Device model is required.').max(100),
  approximateAge: z.string().trim().max(40).optional().or(z.literal('')),
  conditionSummary: z.string().trim().min(5, 'Describe overall physical condition.').max(240),
  faultDescription: z.string().trim().min(10, 'Describe faults or damage clearly (min 10 characters).').max(1500),
  powersOn: z.boolean(),
  accessoriesIncluded: z.string().trim().max(240).optional().or(z.literal('')),
  missingParts: z.string().trim().max(300).optional().or(z.literal('')),
  expectedPriceBdt: z
    .number()
    .finite()
    .min(0, 'Expected price cannot be negative.')
    .max(500000, 'Expected price seems unusually high.')
    .nullable(),
  pickupPreference: z.enum(['pickup', 'dropoff', 'courier']),
  contactName: z.string().trim().min(2, 'Contact name is required.').max(80),
  contactPhone: z
    .string()
    .trim()
    .regex(bdPhoneRegex, 'Enter a valid Bangladeshi mobile number (11 digits starting with 013–019).'),
  contactEmail: z.string().trim().email('Enter a valid email address.').optional().or(z.literal('')),
  collectionAddress: z.string().trim().min(8, 'Provide a complete collection or return address.').max(300),
  ownershipConfirmed: z.literal(true, {
    errorMap: () => ({ message: 'You must confirm lawful ownership of the device.' }),
  }),
  policyAccepted: z.literal(true, {
    errorMap: () => ({ message: 'You must accept the inspection and return-shipping policy.' }),
  }),
  dataWipeAcknowledged: z.literal(true, {
    errorMap: () => ({ message: 'Please acknowledge the data-wipe and personal-data warning.' }),
  }),
});

export const deviceReceiptSchema = z.object({
  buybackRequestId: z.string().uuid(),
  receiptMethod: z.enum(['pickup', 'dropoff', 'courier']),
  courierOrCollector: z.string().trim().max(100).optional().or(z.literal('')),
  trackingReference: z.string().trim().max(100).optional().or(z.literal('')),
  packageCondition: z.string().trim().min(2).max(120),
  notes: z.string().trim().max(1000).optional().or(z.literal('')),
});

export const deviceInspectionSchema = z.object({
  buybackRequestId: z.string().uuid(),
  receivedCondition: z.string().trim().min(3, 'Received condition is required.').max(200),
  physicalDamage: z.string().trim().max(1000).optional().or(z.literal('')),
  powerStatus: z.string().trim().min(2, 'Power status is required.').max(120),
  functionalTestResults: z.string().trim().max(1500).optional().or(z.literal('')),
  missingComponents: z.string().trim().max(600).optional().or(z.literal('')),
  restrictedDeviceIdentifier: z.string().trim().max(120).optional().or(z.literal('')),
  ownershipVerified: z.boolean(),
  ownershipVerificationNotes: z.string().trim().max(500).optional().or(z.literal('')),
  batterySafetyOk: z.boolean(),
  estimatedSalvageNotes: z.string().trim().max(1000).optional().or(z.literal('')),
  inspectionNotes: z.string().trim().max(1500).optional().or(z.literal('')),
});

export const createQuotationSchema = z.object({
  buybackRequestId: z.string().uuid(),
  stage: z.enum(['initial', 'final']),
  offeredAmountBdt: z.number().finite().min(0, 'Amount cannot be negative.').max(500000),
  quotationNotes: z.string().trim().max(1200).optional().or(z.literal('')),
  changeExplanation: z.string().trim().max(1000).optional().or(z.literal('')),
  inspectionSummary: z.string().trim().max(1500).optional().or(z.literal('')),
  shippingResponsibility: z.enum(['business', 'customer', 'shared']),
  validDays: z.number().int().min(1).max(30).default(7),
});

export const quotationDecisionSchema = z.object({
  quotationId: z.string().uuid(),
  buybackRequestId: z.string().uuid(),
  decision: z.enum(['accepted', 'rejected']),
  rejectionReason: z.string().trim().max(600).optional().or(z.literal('')),
});

export const updateBuybackStatusSchema = z.object({
  buybackRequestId: z.string().uuid(),
  toStatus: z.enum([
    'submitted',
    'under_review',
    'initial_quoted',
    'awaiting_shipment',
    'in_transit_to_hub',
    'received',
    'inspecting',
    'final_offered',
    'offer_accepted',
    'offer_rejected',
    'payment_processing',
    'paid',
    'return_in_progress',
    'returned',
    'recovered',
    'closed',
    'cancelled',
  ]),
  note: z.string().trim().max(600).optional().or(z.literal('')),
});

export const recoveryRecordSchema = z.object({
  buybackRequestId: z.string().uuid(),
  acquisitionCostBdt: z.number().finite().min(0).max(500000),
  recoveryLaborCostBdt: z.number().finite().min(0).max(500000),
  notes: z.string().trim().max(1000).optional().or(z.literal('')),
});

export const recoveredComponentSchema = z.object({
  recoveryRecordId: z.string().uuid(),
  buybackRequestId: z.string().uuid(),
  componentName: z.string().trim().min(2).max(120),
  categoryId: z.string().uuid().optional().or(z.literal('')),
  quantity: z.number().int().min(1).max(500),
  conditionGrade: z.enum(['A', 'B', 'C', 'D', 'E']),
  testStatus: z.enum([
    'tested_working',
    'partially_tested',
    'untested',
    'failed_donor',
    'recycling_only',
  ]),
  testNotes: z.string().trim().max(1000).optional().or(z.literal('')),
  allocatedCostBdt: z.number().finite().min(0).max(500000),
});

export const CUSTOMER_EDITABLE_BUYBACK_STATUSES = new Set([
  'submitted',
  'under_review',
]);

export const updateCustomerBuybackSchema = z.object({
  buybackRequestId: z.string().uuid('Invalid buyback request identifier.'),
  conditionSummary: z.string().trim().min(5, 'Describe overall physical condition.').max(240),
  faultDescription: z
    .string()
    .trim()
    .min(10, 'Describe faults or damage clearly (min 10 characters).')
    .max(1500),
  missingParts: z.string().trim().max(300).optional().or(z.literal('')),
  expectedPriceBdt: z
    .number()
    .finite()
    .min(0, 'Expected price cannot be negative.')
    .max(500000, 'Expected price seems unusually high.')
    .nullable(),
  pickupPreference: z.enum(['pickup', 'dropoff', 'courier']),
  contactName: z.string().trim().min(2, 'Contact name is required.').max(80),
  contactPhone: z
    .string()
    .trim()
    .regex(bdPhoneRegex, 'Enter a valid Bangladeshi mobile number (11 digits starting with 013–019).'),
  contactEmail: z.string().trim().email('Enter a valid email address.').optional().or(z.literal('')),
  collectionAddress: z
    .string()
    .trim()
    .min(8, 'Provide a complete collection or return address.')
    .max(300),
});
