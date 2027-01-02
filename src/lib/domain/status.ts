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
  processing: ['ready_for_delivery', 'shipped', 'cancelled'],
  ready_for_delivery: ['shipped', 'cancelled'],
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

export const SHIPMENT_STATUS_VALUES = [
  'pending',
  'packed',
  'dispatched',
  'in_transit',
  'out_for_delivery',
  'delivered',
  'returned',
  'failed',
] as const;

export type ShipmentStatus = (typeof SHIPMENT_STATUS_VALUES)[number];

export const SHIPMENT_STATUS_LABELS: Record<ShipmentStatus, string> = {
  pending: 'Pending Dispatch',
  packed: 'Packed / Ready for Dispatch',
  dispatched: 'Dispatched to Courier',
  in_transit: 'In Transit',
  out_for_delivery: 'Out for Delivery',
  delivered: 'Delivered',
  failed: 'Delivery Failed',
  returned: 'Returned to Hub',
};

const SHIPMENT_TRANSITIONS: Record<ShipmentStatus, readonly ShipmentStatus[]> = {
  pending: ['pending', 'packed', 'dispatched', 'failed'],
  packed: ['packed', 'dispatched', 'in_transit', 'failed'],
  dispatched: ['dispatched', 'in_transit', 'out_for_delivery', 'delivered', 'failed', 'returned'],
  in_transit: ['in_transit', 'out_for_delivery', 'delivered', 'failed', 'returned'],
  out_for_delivery: ['out_for_delivery', 'delivered', 'failed', 'returned'],
  delivered: ['delivered', 'returned'],
  failed: ['failed', 'dispatched', 'in_transit', 'out_for_delivery', 'returned'],
  returned: ['returned'],
};

export function canTransitionShipmentStatus(from: string, to: string): boolean {
  // Gracefully allow legacy values (e.g. 'preparing') to move forward to valid shipment statuses.
  if (!(from in SHIPMENT_TRANSITIONS)) {
    return (SHIPMENT_STATUS_VALUES as readonly string[]).includes(to);
  }
  return (SHIPMENT_TRANSITIONS[from as ShipmentStatus] as readonly string[]).includes(to);
}

export function getShipmentStageSteps(
  status: string
): { key: string; label: string; state: 'done' | 'current' | 'upcoming' | 'stopped' }[] {
  const steps = [
    { key: 'pending', label: 'Confirmed' },
    { key: 'packed', label: 'Ready' },
    { key: 'dispatched', label: 'Dispatched' },
    { key: 'in_transit', label: 'In Transit' },
    { key: 'out_for_delivery', label: 'Out for Delivery' },
    { key: 'delivered', label: 'Delivered' },
  ];
  if (status === 'failed' || status === 'returned') {
    return [
      ...steps.slice(0, 3).map((s) => ({ ...s, state: 'done' as const })),
      {
        key: status,
        label: status === 'returned' ? 'Returned' : 'Delivery Failed',
        state: 'stopped' as const,
      },
    ];
  }
  const rankMap: Record<string, number> = {
    pending: 0,
    packed: 1,
    dispatched: 2,
    in_transit: 3,
    out_for_delivery: 4,
    delivered: 6,
  };
  const rank = rankMap[status] ?? 0;
  return steps.map((s, idx) => ({
    ...s,
    state: idx < rank ? 'done' : idx === rank ? 'current' : 'upcoming',
  }));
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
