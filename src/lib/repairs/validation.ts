import { z } from 'zod';
import type { GuidanceTone } from '@/lib/domain/customer-guidance';
import { bdPhoneRegex } from '@/lib/domain/validation';

/**
 * Full repair lifecycle combining existing 0009 statuses verbatim
 * with additive customer-facing statuses from migration 0012 draft.
 */
export const REPAIR_STATUSES = [
  'submitted',
  'under_review',
  'accepted',
  'rejected',
  'scheduled',
  'assigned_technician',
  'intake',
  'diagnosing',
  'awaiting_parts',
  'awaiting_customer_approval',
  'assigned_partner',
  'in_repair',
  'qa_testing',
  'ready',
  'completed',
  'cancelled',
] as const;

export type RepairStatus = (typeof REPAIR_STATUSES)[number];

/** Statuses guaranteed to exist in migration 0009 (before 0012 is applied). */
export const LEGACY_0009_REPAIR_STATUSES: ReadonlySet<string> = new Set([
  'intake',
  'diagnosing',
  'awaiting_parts',
  'assigned_partner',
  'in_repair',
  'qa_testing',
  'ready',
  'completed',
  'cancelled',
]);

export const REPAIR_STATUS_LABELS: Record<RepairStatus, string> = {
  submitted: 'Submitted',
  under_review: 'Under Review',
  accepted: 'Accepted',
  rejected: 'Rejected',
  scheduled: 'Scheduled',
  assigned_technician: 'Assigned to Technician',
  intake: 'Intake Received',
  diagnosing: 'Diagnosing',
  awaiting_parts: 'Awaiting Parts',
  awaiting_customer_approval: 'Awaiting Customer Approval',
  assigned_partner: 'Assigned to Partner',
  in_repair: 'In Progress',
  qa_testing: 'QA Testing',
  ready: 'Ready for Pickup / Dispatch',
  completed: 'Completed',
  cancelled: 'Cancelled',
};

/**
 * Status color convention matching RePart BD standard:
 * Pending/Review = Amber, Rejected/Cancelled = Red,
 * Accepted/Assigned/In Progress = Blue, Ready/Completed = Sage Green.
 */
export function getRepairStatusTone(status: string): GuidanceTone {
  switch (status) {
    case 'completed':
    case 'ready':
      return 'positive';
    case 'accepted':
    case 'scheduled':
    case 'assigned_technician':
    case 'assigned_partner':
    case 'in_repair':
    case 'qa_testing':
      return 'accepted';
    case 'rejected':
    case 'cancelled':
      return 'danger';
    case 'submitted':
    case 'under_review':
    case 'intake':
    case 'diagnosing':
    case 'awaiting_parts':
    case 'awaiting_customer_approval':
    default:
      return 'pending';
  }
}

export const REPAIR_DEVICE_CATEGORIES = [
  'Smartphone',
  'Laptop',
  'Desktop',
  'Tablet',
  'Monitor / Display',
  'TV',
  'Home Appliance',
  'Other Electronics',
] as const;

export const REPAIR_SERVICE_METHODS = [
  {
    value: 'dropoff',
    label: 'Dhaka Hub Drop-off (Mirpur-10)',
    description: 'Bring the device to our Mirpur-10 hub during operating hours. Staff confirms drop-off timing.',
  },
  {
    value: 'pickup',
    label: 'Pickup Request (Confirmed by Staff)',
    description: 'Request courier/pickup coordination. Availability and any charge are confirmed manually before dispatch.',
  },
  {
    value: 'courier',
    label: 'Courier Dispatch',
    description: 'Send your device carefully packed via courier once staff accepts your booking reference.',
  },
] as const;

export type RepairServiceMethod = (typeof REPAIR_SERVICE_METHODS)[number]['value'];

export const REPAIR_SERVICE_METHOD_LABELS: Record<RepairServiceMethod, string> = {
  dropoff: 'Dhaka Hub Drop-off',
  pickup: 'Pickup Request',
  courier: 'Courier Dispatch',
};

/** Safe customer-facing columns — diagnosis_notes is strictly excluded. */
export const CUSTOMER_REPAIR_COLUMNS_0009 =
  'id, reference_code, user_id, device_summary, issue_description, estimated_cost_bdt, final_cost_bdt, status, customer_notes, created_at, updated_at';

export const CUSTOMER_REPAIR_COLUMNS_0012 =
  'id, reference_code, user_id, device_category, brand_name, model_name, device_summary, issue_description, contact_name, contact_phone, contact_whatsapp, service_method, preferred_date, estimated_cost_bdt, final_cost_bdt, status, customer_notes, work_performed, parts_used, created_at, updated_at';

export const CUSTOMER_CANCELLABLE_REPAIR_STATUSES: ReadonlySet<string> = new Set([
  'submitted',
  'under_review',
  'intake',
]);

export const TERMINAL_REPAIR_STATUSES: ReadonlySet<string> = new Set([
  'completed',
  'cancelled',
  'rejected',
]);

/** Statuses a technician may transition their OWN assigned booking into. */
export const TECHNICIAN_ALLOWED_TARGET_STATUSES: ReadonlySet<RepairStatus> = new Set([
  'diagnosing',
  'awaiting_parts',
  'awaiting_customer_approval',
  'in_repair',
  'qa_testing',
  'ready',
  'completed',
]);

const ALLOWED_REPAIR_TRANSITIONS: Record<RepairStatus, readonly RepairStatus[]> = {
  submitted: ['submitted', 'under_review', 'accepted', 'rejected', 'intake', 'cancelled'],
  under_review: ['under_review', 'accepted', 'rejected', 'scheduled', 'intake', 'cancelled'],
  accepted: [
    'accepted',
    'scheduled',
    'assigned_technician',
    'assigned_partner',
    'intake',
    'diagnosing',
    'cancelled',
  ],
  rejected: ['rejected'],
  scheduled: [
    'scheduled',
    'assigned_technician',
    'assigned_partner',
    'intake',
    'diagnosing',
    'cancelled',
  ],
  assigned_technician: [
    'assigned_technician',
    'intake',
    'diagnosing',
    'awaiting_parts',
    'awaiting_customer_approval',
    'in_repair',
    'assigned_partner',
    'cancelled',
  ],
  intake: [
    'intake',
    'assigned_technician',
    'assigned_partner',
    'diagnosing',
    'awaiting_parts',
    'awaiting_customer_approval',
    'in_repair',
    'cancelled',
  ],
  diagnosing: [
    'diagnosing',
    'awaiting_parts',
    'awaiting_customer_approval',
    'assigned_partner',
    'in_repair',
    'qa_testing',
    'ready',
    'cancelled',
  ],
  awaiting_parts: [
    'awaiting_parts',
    'awaiting_customer_approval',
    'in_repair',
    'assigned_partner',
    'qa_testing',
    'cancelled',
  ],
  awaiting_customer_approval: [
    'awaiting_customer_approval',
    'in_repair',
    'awaiting_parts',
    'cancelled',
  ],
  assigned_partner: [
    'assigned_partner',
    'diagnosing',
    'awaiting_parts',
    'in_repair',
    'qa_testing',
    'ready',
    'completed',
    'cancelled',
  ],
  in_repair: [
    'in_repair',
    'awaiting_parts',
    'awaiting_customer_approval',
    'qa_testing',
    'ready',
    'completed',
    'cancelled',
  ],
  qa_testing: ['qa_testing', 'in_repair', 'ready', 'completed', 'cancelled'],
  ready: ['ready', 'completed', 'cancelled'],
  completed: ['completed'],
  cancelled: ['cancelled'],
};

export function getPermittedNextRepairStatuses(
  fromStatus: string,
  role: 'admin' | 'technician'
): RepairStatus[] {
  const from = fromStatus as RepairStatus;
  const candidates = ALLOWED_REPAIR_TRANSITIONS[from] ?? [];
  if (role === 'admin') return [...candidates];
  return candidates.filter((s) => s === from || TECHNICIAN_ALLOWED_TARGET_STATUSES.has(s));
}

export function canTransitionRepairStatus(
  fromStatus: string,
  toStatus: string,
  role: 'admin' | 'technician'
): { allowed: boolean; reason?: string } {
  if (!REPAIR_STATUSES.includes(toStatus as RepairStatus)) {
    return { allowed: false, reason: `Unknown repair status "${toStatus}".` };
  }
  const from = fromStatus as RepairStatus;
  const to = toStatus as RepairStatus;

  if (from === to) {
    return { allowed: true };
  }

  if (TERMINAL_REPAIR_STATUSES.has(from)) {
    return {
      allowed: false,
      reason: `Bookings in "${REPAIR_STATUS_LABELS[from] ?? from}" status cannot be reopened.`,
    };
  }

  const allowedList = ALLOWED_REPAIR_TRANSITIONS[from] ?? [];
  if (!allowedList.includes(to)) {
    return {
      allowed: false,
      reason: `Invalid status transition: ${REPAIR_STATUS_LABELS[from] ?? from} → ${REPAIR_STATUS_LABELS[to] ?? to}.`,
    };
  }

  if (role === 'technician' && !TECHNICIAN_ALLOWED_TARGET_STATUSES.has(to)) {
    return {
      allowed: false,
      reason: `Only administrators can set status to "${REPAIR_STATUS_LABELS[to] ?? to}".`,
    };
  }

  return { allowed: true };
}

export const REPAIR_PHOTO_MAX_BYTES = 5 * 1024 * 1024;
export const REPAIR_PHOTO_MAX_COUNT = 4;
export const REPAIR_PHOTO_ALLOWED_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
] as const;

export function validateRepairPhotoMeta(file: {
  name: string;
  type: string;
  size: number;
}): { valid: boolean; error?: string } {
  if (
    !REPAIR_PHOTO_ALLOWED_MIME_TYPES.includes(
      file.type as (typeof REPAIR_PHOTO_ALLOWED_MIME_TYPES)[number]
    )
  ) {
    return { valid: false, error: `"${file.name}" must be a JPEG, PNG, or WebP image.` };
  }
  if (file.size <= 0) {
    return { valid: false, error: `"${file.name}" is empty.` };
  }
  if (file.size > REPAIR_PHOTO_MAX_BYTES) {
    return { valid: false, error: `"${file.name}" exceeds the 5 MB photo limit.` };
  }
  return { valid: true };
}

export const submitRepairBookingSchema = z.object({
  deviceCategory: z.enum(REPAIR_DEVICE_CATEGORIES),
  brandName: z.string().trim().min(2, 'Enter the device brand.').max(60),
  modelName: z.string().trim().min(1, 'Enter the device model.').max(100),
  deviceDetails: z.string().trim().max(200).optional().or(z.literal('')),
  issueDescription: z
    .string()
    .trim()
    .min(10, 'Describe the issue clearly (at least 10 characters).')
    .max(1500),
  contactName: z.string().trim().min(2, 'Contact name is required.').max(80),
  contactPhone: z
    .string()
    .trim()
    .regex(
      bdPhoneRegex,
      'Enter a valid Bangladeshi mobile number (11 digits starting with 013–019).'
    ),
  contactWhatsapp: z
    .string()
    .trim()
    .regex(
      bdPhoneRegex,
      'Enter a valid Bangladeshi WhatsApp number (013–019) or leave blank.'
    )
    .optional()
    .or(z.literal('')),
  serviceMethod: z.enum(['dropoff', 'pickup', 'courier']),
  preferredDate: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Use a valid date (YYYY-MM-DD).')
    .optional()
    .or(z.literal('')),
  customerNotes: z.string().trim().max(800).optional().or(z.literal('')),
  submissionToken: z.string().uuid().optional().or(z.literal('')),
});

export const customerCancelRepairSchema = z.object({
  repairId: z.string().uuid('Invalid repair booking ID.'),
  reason: z.string().trim().min(3, 'Enter a brief cancellation reason.').max(400),
});

export const adminUpdateRepairSchema = z.object({
  repairId: z.string().uuid(),
  status: z.enum(REPAIR_STATUSES),
  assignedTechnicianId: z.string().uuid().optional().or(z.literal('')),
  partnerApplicationId: z.string().uuid().optional().or(z.literal('')),
  estimatedCostBdt: z.number().finite().min(0).max(500_000).nullable().optional(),
  finalCostBdt: z.number().finite().min(0).max(500_000).nullable().optional(),
  diagnosisNotes: z.string().trim().max(2000).optional().or(z.literal('')),
  customerNotes: z.string().trim().max(1500).optional().or(z.literal('')),
  workPerformed: z.string().trim().max(1500).optional().or(z.literal('')),
  partsUsed: z.string().trim().max(1000).optional().or(z.literal('')),
  historyNote: z.string().trim().max(500).optional().or(z.literal('')),
});

/**
 * Strictly excludes assignment, partner, and pricing fields so technicians
 * cannot escalate privileges or alter estimates via forged form fields.
 */
export const technicianUpdateRepairSchema = z.object({
  repairId: z.string().uuid(),
  status: z.enum(REPAIR_STATUSES),
  diagnosisNotes: z.string().trim().max(2000).optional().or(z.literal('')),
  customerNotes: z.string().trim().max(1500).optional().or(z.literal('')),
  workPerformed: z.string().trim().max(1500).optional().or(z.literal('')),
  partsUsed: z.string().trim().max(1000).optional().or(z.literal('')),
  historyNote: z.string().trim().max(500).optional().or(z.literal('')),
});

export function isMissingRepairTableError(err: { code?: string; message?: string } | null): boolean {
  if (!err) return false;
  return (
    err.code === '42P01' ||
    err.code === 'PGRST205' ||
    /relation.*repair_jobs.*does not exist/i.test(err.message ?? '')
  );
}

export function isMissing0012RepairSchemaError(
  err: { code?: string; message?: string } | null
): boolean {
  if (!err) return false;
  const msg = err.message ?? '';
  return (
    err.code === '42703' ||
    err.code === '42P01' ||
    err.code === 'PGRST204' ||
    err.code === 'PGRST205' ||
    err.code === 'PGRST202' ||
    /device_category|contact_whatsapp|service_method|preferred_date|work_performed|parts_used|repair_status_history|repair_photos|submit_repair_booking/i.test(
      msg
    )
  );
}

/**
 * Encodes structured booking details cleanly inside `issue_description` when running
 * against the existing 0009 schema (prior to applying migration 0012 draft).
 */
export function formatLegacyRepairIssue(input: {
  deviceCategory: string;
  brandName: string;
  modelName: string;
  serviceMethod: RepairServiceMethod;
  preferredDate?: string;
  contactWhatsapp?: string;
  issueDescription: string;
}): string {
  const lines = [
    `[Booking Meta] Category: ${input.deviceCategory} | Brand: ${input.brandName} | Model: ${input.modelName} | Method: ${REPAIR_SERVICE_METHOD_LABELS[input.serviceMethod]}`,
  ];
  if (input.preferredDate) {
    lines.push(`Preferred Date: ${input.preferredDate}`);
  }
  if (input.contactWhatsapp) {
    lines.push(`WhatsApp: ${input.contactWhatsapp}`);
  }
  return `${lines.join(' | ')}\n\n${input.issueDescription.trim()}`;
}

export function parseLegacyRepairIssue(raw: string): {
  category: string | null;
  brand: string | null;
  model: string | null;
  serviceMethod: RepairServiceMethod | null;
  preferredDate: string | null;
  whatsapp: string | null;
  cleanIssue: string;
} {
  if (!raw.startsWith('[Booking Meta] ')) {
    return {
      category: null,
      brand: null,
      model: null,
      serviceMethod: null,
      preferredDate: null,
      whatsapp: null,
      cleanIssue: raw,
    };
  }
  const splitIdx = raw.indexOf('\n\n');
  const header = splitIdx >= 0 ? raw.slice(0, splitIdx) : raw;
  const cleanIssue = splitIdx >= 0 ? raw.slice(splitIdx + 2).trim() : '';

  const pick = (label: string) => {
    const m = header.match(new RegExp(`${label}:\\s*([^|]+)`));
    return m ? m[1].trim() : null;
  };

  const methodLabel = pick('Method');
  let serviceMethod: RepairServiceMethod | null = null;
  if (methodLabel?.toLowerCase().includes('pickup')) serviceMethod = 'pickup';
  else if (methodLabel?.toLowerCase().includes('courier')) serviceMethod = 'courier';
  else if (methodLabel?.toLowerCase().includes('drop')) serviceMethod = 'dropoff';

  return {
    category: pick('Category'),
    brand: pick('Brand'),
    model: pick('Model'),
    serviceMethod,
    preferredDate: pick('Preferred Date'),
    whatsapp: pick('WhatsApp'),
    cleanIssue: cleanIssue || raw,
  };
}
