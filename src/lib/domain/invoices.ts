import type { BuybackStatus } from '@/types/domain';

const ELIGIBLE_ORDER_INVOICE_STATUSES = new Set([
  'confirmed',
  'processing',
  'shipped',
  'delivered',
  'return_requested',
  'returned',
  'refund_pending',
  'refunded',
]);

const COMPLETED_BUYBACK_INVOICE_STATUSES = new Set<BuybackStatus>([
  'paid',
  'recovered',
  'closed',
]);

/**
 * Order invoices are issued only once an order is confirmed (never for cancelled orders).
 * Payment status is always displayed honestly as recorded in the payments table.
 */
export function isOrderInvoiceEligible(orderStatus: string): boolean {
  return ELIGIBLE_ORDER_INVOICE_STATUSES.has(orderStatus);
}

/**
 * Buyback purchase receipts/invoices are generated ONLY when a buyback purchase is actually
 * completed (paid / recovered / closed) AND backed by an accepted quotation.
 * A submitted request, initial quote, final offer, or unfulfilled acceptance is NOT a purchase invoice.
 */
export function isBuybackInvoiceEligible(
  status: BuybackStatus,
  hasAcceptedQuotation: boolean
): boolean {
  return hasAcceptedQuotation && COMPLETED_BUYBACK_INVOICE_STATUSES.has(status);
}
