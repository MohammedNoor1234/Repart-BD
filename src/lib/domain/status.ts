import type { BuybackStatus, OrderStatus } from '@/types/domain';

const BUYBACK_TRANSITIONS: Record<BuybackStatus, BuybackStatus[]> = {
  submitted: ['under_review', 'cancelled'],
  under_review: ['initial_quoted', 'cancelled'],
  initial_quoted: ['awaiting_shipment', 'cancelled'],
  awaiting_shipment: ['in_transit_to_hub', 'received', 'cancelled'],
  in_transit_to_hub: ['received', 'cancelled'],
  received: ['inspecting', 'return_in_progress'],
  inspecting: ['final_offered', 'return_in_progress'],
  final_offered: ['offer_accepted', 'offer_rejected'],
  offer_accepted: ['payment_processing', 'paid'],
  payment_processing: ['paid'],
  paid: ['recovered', 'closed'],
  recovered: ['closed'],
  offer_rejected: ['return_in_progress'],
  return_in_progress: ['returned'],
  returned: ['closed'],
  closed: [],
  cancelled: [],
};

const ORDER_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  pending_confirmation: ['confirmed', 'cancelled'],
  confirmed: ['processing', 'cancelled'],
  processing: ['shipped', 'cancelled'],
  shipped: ['delivered', 'return_requested'],
  delivered: ['return_requested'],
  cancelled: [],
  return_requested: ['returned', 'refund_pending', 'delivered'],
  returned: ['refund_pending', 'refunded'],
  refund_pending: ['refunded'],
  refunded: [],
};

export function canTransitionBuybackStatus(from: BuybackStatus, to: BuybackStatus): boolean {
  return BUYBACK_TRANSITIONS[from].includes(to);
}

export function canTransitionOrderStatus(from: OrderStatus, to: OrderStatus): boolean {
  return ORDER_TRANSITIONS[from].includes(to);
}

/**
 * Enforces business rule: a rejected or unpurchased device must NEVER enter spare-parts recovery inventory.
 */
export function isEligibleForComponentRecovery(status: BuybackStatus): boolean {
  return status === 'paid' || status === 'recovered';
}

export const BUYBACK_STATUS_LABELS: Record<BuybackStatus, string> = {
  submitted: 'Submitted',
  under_review: 'Under Review',
  initial_quoted: 'Initial Estimate Ready',
  awaiting_shipment: 'Awaiting Shipment / Drop-off',
  in_transit_to_hub: 'In Transit to Hub',
  received: 'Received at Hub',
  inspecting: 'Inspecting Device',
  final_offered: 'Final Offer Sent',
  offer_accepted: 'Offer Accepted',
  offer_rejected: 'Offer Rejected',
  payment_processing: 'Payment Processing',
  paid: 'Paid',
  return_in_progress: 'Return in Progress',
  returned: 'Returned to Customer',
  recovered: 'Components Recovered',
  closed: 'Closed',
  cancelled: 'Cancelled',
};
