import { z } from 'zod';
import { BD_PHONE_ERROR_MESSAGE, bdPhoneRegex } from '@/lib/domain/validation';
import type { OrderStatus, PaymentMethod, RefundStatus } from '@/types/domain';

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  pending_confirmation: 'Pending Confirmation',
  confirmed: 'Confirmed',
  processing: 'Packing / Processing',
  ready_for_delivery: 'Ready for Delivery',
  shipped: 'Shipped',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
  return_requested: 'Return Requested',
  returned: 'Returned',
  refund_pending: 'Refund Pending',
  refunded: 'Refunded',
};

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  cash_on_delivery: 'Cash on Delivery (COD)',
  manual_bkash: 'bKash (Manual Verification)',
  manual_nagad: 'Nagad (Manual Verification)',
  manual_bank_transfer: 'Bank Transfer (Manual)',
  cash_pickup: 'Cash at Hub Pickup',
};

export const PAYMENT_STATUS_LABELS = {
  pending: 'Pending (Unpaid)',
  processing: 'Verifying',
  paid: 'Paid (Verified)',
  failed: 'Failed',
  cancelled: 'Cancelled',
} as const;

export const REFUND_STATUS_LABELS: Record<RefundStatus, string> = {
  requested: 'Requested',
  under_review: 'Under Review',
  approved: 'Approved',
  rejected: 'Rejected',
  return_in_progress: 'Return in Progress',
  refund_processing: 'Refund Processing',
  refunded: 'Refunded',
  closed: 'Closed',
};

export const REFUND_REASON_OPTIONS = [
  'Dead on Arrival (DOA)',
  'Wrong Part / Compatibility Mismatch',
  'Condition Did Not Match Description',
  'Damaged in Transit',
  'Missing Accessory / Cable',
  'Other',
] as const;

export function canCustomerCancelOrder(status: OrderStatus): boolean {
  return status === 'pending_confirmation';
}

export function canAdminCancelOrder(status: OrderStatus): boolean {
  return ['pending_confirmation', 'confirmed', 'processing', 'ready_for_delivery'].includes(status);
}

const ACTIVE_REFUND_COMMITTED_STATUSES = new Set<string>([
  'requested',
  'under_review',
  'approved',
  'return_in_progress',
  'refund_processing',
  'refunded',
]);

const DECIDED_REFUND_COMMITTED_STATUSES = new Set<string>([
  'approved',
  'return_in_progress',
  'refund_processing',
  'refunded',
]);

export const REFUND_BALANCE_ENFORCED_DECISIONS = new Set<string>([
  'approved',
  'return_in_progress',
  'refund_processing',
  'refunded',
]);

/**
 * Computes remaining refundable BDT balance using integer paisa math,
 * subtracting previous active or completed refund claims from verified paid payments.
 * Database triggers remain the authoritative concurrency guard.
 */
export function calculateRemainingRefundableBdt(
  payments: readonly { amountBdt: number; status: string }[],
  existingRefunds: readonly {
    status: string;
    requestedAmountBdt: number;
    approvedAmountBdt: number | null;
  }[]
): { paidTotalBdt: number; committedRefundsBdt: number; remainingBdt: number } {
  return computeRefundableBalance(payments, existingRefunds, ACTIVE_REFUND_COMMITTED_STATUSES);
}

/**
 * Computes remaining refundable BDT balance for an admin deciding a specific refund.
 * Excludes the refund currently being decided and counts only sibling refunds that are
 * already approved, return_in_progress, refund_processing, or refunded so unreviewed
 * duplicate pending claims do not deadlock a legitimate approval.
 */
export function calculateRemainingBalanceForDecision(
  payments: readonly { amountBdt: number; status: string }[],
  existingRefunds: readonly {
    id: string;
    status: string;
    requestedAmountBdt: number;
    approvedAmountBdt: number | null;
  }[],
  excludeRefundId: string
): { paidTotalBdt: number; committedRefundsBdt: number; remainingBdt: number } {
  const siblingRefunds = existingRefunds.filter((r) => r.id !== excludeRefundId);
  return computeRefundableBalance(payments, siblingRefunds, DECIDED_REFUND_COMMITTED_STATUSES);
}

function computeRefundableBalance(
  payments: readonly { amountBdt: number; status: string }[],
  refunds: readonly {
    status: string;
    requestedAmountBdt: number;
    approvedAmountBdt: number | null;
  }[],
  committedStatuses: ReadonlySet<string>
): { paidTotalBdt: number; committedRefundsBdt: number; remainingBdt: number } {
  const paidPaisa = payments
    .filter((p) => p.status === 'paid')
    .reduce((sum, p) => sum + Math.round(p.amountBdt * 100), 0);

  const committedPaisa = refunds
    .filter((r) => committedStatuses.has(r.status))
    .reduce(
      (sum, r) => sum + Math.round((r.approvedAmountBdt ?? r.requestedAmountBdt) * 100),
      0
    );

  return {
    paidTotalBdt: paidPaisa / 100,
    committedRefundsBdt: committedPaisa / 100,
    remainingBdt: Math.max(0, paidPaisa - committedPaisa) / 100,
  };
}

/**
 * Deduplicates product IDs and rejects invalid quantities before calling create_order_atomic().
 */
export function normalizeCartItemsForOrder(
  items: { productId: string; quantity: number }[]
): { productId: string; quantity: number }[] {
  const map = new Map<string, number>();
  for (const item of items) {
    if (!item.productId || !Number.isInteger(item.quantity) || item.quantity <= 0) {
      throw new Error('Each cart item must have a valid product ID and positive integer quantity.');
    }
    map.set(item.productId, (map.get(item.productId) ?? 0) + item.quantity);
  }
  return Array.from(map.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([productId, quantity]) => ({ productId, quantity }));
}

export const checkoutItemSchema = z.object({
  productId: z.string().uuid('Invalid product ID.'),
  quantity: z.number().int().min(1, 'Quantity must be at least 1.').max(100),
});

export const placeOrderSchema = z
  .object({
    customerName: z.string().trim().min(2, 'Full name is required.').max(80),
    customerPhone: z
      .string()
      .trim()
      .regex(bdPhoneRegex, BD_PHONE_ERROR_MESSAGE),
    customerEmail: z
      .string()
      .trim()
      .min(1, 'Email address is required.')
      .email('Enter a valid email address.'),
    division: z.string().trim().min(2, 'Select a division.').max(40),
    district: z.string().trim().min(2, 'Enter district / city.').max(60),
    area: z.string().trim().min(2, 'Enter area / thana.').max(80),
    streetAddress: z.string().trim().min(5, 'Provide house, road, and street address.').max(220),
    postalCode: z.string().trim().max(16).optional().or(z.literal('')),
    deliveryInstructions: z.string().trim().max(400).optional().or(z.literal('')),
    paymentMethod: z.enum([
      'cash_on_delivery',
      'manual_bkash',
      'manual_nagad',
      'manual_bank_transfer',
      'cash_pickup',
    ]),
    manualReference: z.string().trim().max(80).optional().or(z.literal('')),
    couponCode: z.string().trim().max(32).optional().or(z.literal('')),
    loyaltyPointsToRedeem: z.number().int().min(0).max(50000).optional().default(0),
    submissionToken: z.string().uuid().optional().or(z.literal('')),
    policyAccepted: z.literal(true, {
      errorMap: () => ({
        message: 'Please accept the testing-warranty and return policy before placing your order.',
      }),
    }),
    items: z.array(checkoutItemSchema).min(1, 'Your cart is empty.').max(50),
  })
  .superRefine((data, ctx) => {
    if (
      ['manual_bkash', 'manual_nagad', 'manual_bank_transfer'].includes(data.paymentMethod) &&
      (!data.manualReference || data.manualReference.trim().length < 4)
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['manualReference'],
        message: 'Enter the transaction reference ID (min 4 characters) for manual MFS/bank transfer.',
      });
    }
  });

export const cancelOrderSchema = z.object({
  orderId: z.string().uuid(),
  reason: z.string().trim().min(3, 'Please provide a brief cancellation reason.').max(400),
});

export const updateOrderStatusSchema = z.object({
  orderId: z.string().uuid(),
  toStatus: z.enum([
    'pending_confirmation',
    'confirmed',
    'processing',
    'ready_for_delivery',
    'shipped',
    'delivered',
    'cancelled',
    'return_requested',
    'returned',
    'refund_pending',
    'refunded',
  ]),
  note: z.string().trim().max(500).optional().or(z.literal('')),
});

export const updatePaymentStatusSchema = z.object({
  paymentId: z.string().uuid(),
  orderId: z.string().uuid(),
  status: z.enum(['pending', 'processing', 'paid', 'failed', 'cancelled']),
  manualReference: z.string().trim().max(80).optional().or(z.literal('')),
  notes: z.string().trim().max(500).optional().or(z.literal('')),
});

export const updateShipmentSchema = z.object({
  shipmentId: z.string().uuid(),
  orderId: z.string().uuid(),
  courierName: z.string().trim().max(80).optional().or(z.literal('')),
  trackingNumber: z.string().trim().max(100).optional().or(z.literal('')),
  status: z.enum([
    'pending',
    'packed',
    'dispatched',
    'in_transit',
    'out_for_delivery',
    'delivered',
    'returned',
    'failed',
  ]),
  notes: z.string().trim().max(500).optional().or(z.literal('')),
});

export const requestRefundSchema = z.object({
  orderId: z.string().uuid(),
  reasonCategory: z.string().trim().min(3, 'Select a refund reason.').max(100),
  customerNotes: z.string().trim().min(5, 'Describe the issue clearly.').max(1000),
  requestedAmountBdt: z.number().finite().positive('Requested amount must be greater than zero.').max(1_000_000),
});

export const decideRefundSchema = z.object({
  refundId: z.string().uuid(),
  status: z.enum([
    'under_review',
    'approved',
    'rejected',
    'return_in_progress',
    'refund_processing',
    'refunded',
    'closed',
  ]),
  approvedAmountBdt: z.number().finite().min(0).max(1_000_000).nullable().optional(),
  shippingResponsibility: z.enum(['business', 'customer', 'shared']),
  adminNotes: z.string().trim().max(1000).optional().or(z.literal('')),
});
