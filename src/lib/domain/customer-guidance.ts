import type { BuybackStatus, OrderStatus } from '@/types/domain';

export type GuidanceTone = 'neutral' | 'pending' | 'action' | 'accepted' | 'positive' | 'danger';
export type ProgressStepState = 'done' | 'current' | 'upcoming' | 'stopped';

export interface NextStepGuidance {
  headline: string;
  actionHint: string;
  tone: GuidanceTone;
}

export interface ProgressStep {
  key: string;
  label: string;
  state: ProgressStepState;
}

export function getToneBadgeClasses(tone: GuidanceTone): string {
  switch (tone) {
    case 'positive':
      return 'border-[#849B83]/45 bg-[#849B83]/15 text-[#2F4430]';
    case 'accepted':
      return 'border-blue-300 bg-blue-50 text-blue-900';
    case 'pending':
    case 'action':
      return 'border-amber-300 bg-amber-50 text-amber-900';
    case 'danger':
      return 'border-red-300 bg-red-50 text-red-900';
    default:
      return 'border-[#E8E3DC] bg-[#F8F6F2] text-[#242323]';
  }
}

export function getBuybackBadgeTone(status: BuybackStatus): GuidanceTone {
  if (status === 'paid' || status === 'recovered') {
    return 'positive';
  }
  if (status === 'offer_accepted' || status === 'payment_processing') {
    return 'accepted';
  }
  if (
    status === 'submitted' ||
    status === 'under_review' ||
    status === 'initial_quoted' ||
    status === 'final_offered' ||
    status === 'awaiting_shipment' ||
    status === 'in_transit_to_hub' ||
    status === 'received' ||
    status === 'inspecting' ||
    status === 'return_in_progress'
  ) {
    return status === 'initial_quoted' || status === 'final_offered' || status === 'awaiting_shipment'
      ? 'action'
      : 'pending';
  }
  if (status === 'offer_rejected' || status === 'cancelled') {
    return 'danger';
  }
  return 'neutral';
}

export function getOrderBadgeTone(status: OrderStatus | string): GuidanceTone {
  if (status === 'delivered' || status === 'refunded') {
    return 'positive';
  }
  if (
    status === 'confirmed' ||
    status === 'processing' ||
    status === 'ready_for_delivery' ||
    status === 'shipped'
  ) {
    return 'accepted';
  }
  if (status === 'cancelled') {
    return 'danger';
  }
  if (
    status === 'return_requested' ||
    status === 'refund_pending' ||
    status === 'pending_confirmation'
  ) {
    return 'pending';
  }
  return 'neutral';
}

export function getBuybackNextStep(status: BuybackStatus): NextStepGuidance {
  switch (status) {
    case 'submitted':
      return {
        headline: 'Request logged — awaiting team review',
        actionHint:
          'No action needed yet. Our Dhaka intake team will review your photos and fault notes before sending a preliminary estimate.',
        tone: 'neutral',
      };
    case 'under_review':
      return {
        headline: 'Under manual hardware review',
        actionHint:
          'Staff are assessing your reported condition and category. Watch your Notifications tab or check back here for your initial estimate.',
        tone: 'neutral',
      };
    case 'initial_quoted':
      return {
        headline: 'Initial estimate ready',
        actionHint:
          'Preliminary estimates are subject to physical bench inspection. Follow the hub drop-off or courier instructions shared by our team.',
        tone: 'action',
      };
    case 'awaiting_shipment':
      return {
        headline: 'Awaiting drop-off or courier dispatch',
        actionHint:
          'Please wipe personal data, remove SIM/SD cards, and send your device to the Dhaka hub without sharing any unlock PINs or passwords.',
        tone: 'action',
      };
    case 'in_transit_to_hub':
      return {
        headline: 'Device is on the way to our Dhaka hub',
        actionHint:
          'Once delivered, staff will log the hub receipt before beginning technical bench inspection.',
        tone: 'neutral',
      };
    case 'received':
      return {
        headline: 'Received at Dhaka Recovery Hub',
        actionHint:
          'Your device is checked in and queued for physical inspection. No action is needed from you right now.',
        tone: 'neutral',
      };
    case 'inspecting':
      return {
        headline: 'Technical inspection in progress',
        actionHint:
          'Technicians are verifying hardware state and testing usable modules. You will receive a final offer with clear explanations once finished.',
        tone: 'neutral',
      };
    case 'final_offered':
      return {
        headline: 'Action required — review your final offer',
        actionHint:
          'Compare the post-inspection amount, explanation, and return-shipping terms below, then explicitly accept or reject the offer.',
        tone: 'action',
      };
    case 'offer_accepted':
      return {
        headline: 'Offer accepted — payout queued',
        actionHint:
          'Thank you for confirming. Our team will process manual payout verification and update your request once paid.',
        tone: 'positive',
      };
    case 'payment_processing':
      return {
        headline: 'Payout verification in progress',
        actionHint:
          'Staff are completing manual payment verification. You will see confirmation here and in your notifications once marked Paid.',
        tone: 'neutral',
      };
    case 'paid':
      return {
        headline: 'Payout completed',
        actionHint:
          'Payment has been verified. Because this purchase is complete, usable modules may now enter our recovery workflow.',
        tone: 'positive',
      };
    case 'recovered':
      return {
        headline: 'Components recovered responsibly',
        actionHint:
          'This completed buyback has entered component recovery. Reusable parts are linked back to this reference for traceability.',
        tone: 'positive',
      };
    case 'offer_rejected':
      return {
        headline: 'Offer declined — device protected from harvesting',
        actionHint:
          'Because you rejected the final offer, your device will NOT enter inventory. Staff will coordinate return shipping under disclosed terms.',
        tone: 'danger',
      };
    case 'return_in_progress':
      return {
        headline: 'Device return in progress',
        actionHint:
          'Your device is being prepared or dispatched back to you under the return-shipping responsibility listed on your quotation.',
        tone: 'neutral',
      };
    case 'returned':
      return {
        headline: 'Returned to customer',
        actionHint:
          'Your device has been logged as returned. This request will be marked closed once all follow-ups are complete.',
        tone: 'neutral',
      };
    case 'closed':
      return {
        headline: 'Request closed',
        actionHint:
          'All workflow steps for this RPB reference are complete. Your history and quotations remain archived below.',
        tone: 'neutral',
      };
    case 'cancelled':
      return {
        headline: 'Request cancelled',
        actionHint:
          'This buyback submission was cancelled and will not proceed to inspection or recovery. You can submit a new request anytime.',
        tone: 'danger',
      };
  }
}

const BUYBACK_MILESTONES = [
  { key: 'submitted', label: 'Submitted' },
  { key: 'estimate', label: 'Estimate' },
  { key: 'received', label: 'Hub Receipt' },
  { key: 'inspecting', label: 'Inspection' },
  { key: 'final_offer', label: 'Final Offer' },
  { key: 'complete', label: 'Complete' },
] as const;

export function getBuybackStageSteps(status: BuybackStatus): ProgressStep[] {
  const rankMap: Record<BuybackStatus, number> = {
    submitted: 0,
    under_review: 0,
    initial_quoted: 1,
    awaiting_shipment: 1,
    in_transit_to_hub: 2,
    received: 2,
    inspecting: 3,
    final_offered: 4,
    offer_accepted: 5,
    payment_processing: 5,
    paid: 6,
    recovered: 6,
    closed: 6,
    offer_rejected: 4,
    return_in_progress: 5,
    returned: 6,
    cancelled: 0,
  };

  const isStoppedBranch =
    status === 'cancelled' ||
    status === 'offer_rejected' ||
    status === 'return_in_progress' ||
    status === 'returned';

  const currentIdx = rankMap[status];

  return BUYBACK_MILESTONES.map((m, i) => {
    if (status === 'cancelled') {
      return { key: m.key, label: m.label, state: i === 0 ? 'stopped' : 'upcoming' };
    }
    if (status === 'offer_rejected' && i === 4) {
      return { key: m.key, label: 'Declined', state: 'stopped' };
    }
    if (i < currentIdx) {
      return { key: m.key, label: m.label, state: 'done' };
    }
    if (i === currentIdx && currentIdx < BUYBACK_MILESTONES.length) {
      const label =
        status === 'return_in_progress' && i === 5
          ? 'Returning'
          : isStoppedBranch && i === 4
            ? 'Declined'
            : m.label;
      return { key: m.key, label, state: isStoppedBranch ? 'stopped' : 'current' };
    }
    if (currentIdx >= BUYBACK_MILESTONES.length && i === BUYBACK_MILESTONES.length - 1) {
      return {
        key: m.key,
        label: status === 'returned' ? 'Returned' : m.label,
        state: 'done',
      };
    }
    return { key: m.key, label: m.label, state: 'upcoming' };
  });
}

export function getOrderNextStep(
  status: OrderStatus,
  paymentStatus?: string | null
): NextStepGuidance {
  const unpaidNote =
    paymentStatus && paymentStatus !== 'paid'
      ? ' Payment remains unverified until confirmed by staff or collected upon delivery.'
      : '';

  switch (status) {
    case 'pending_confirmation':
      return {
        headline: 'Order placed — awaiting staff confirmation',
        actionHint: `Our team is reviewing stock and delivery details. You may still cancel while pending confirmation to release reserved stock.${unpaidNote}`,
        tone: 'action',
      };
    case 'confirmed':
      return {
        headline: 'Order confirmed',
        actionHint: `Stock is allocated for your order and queued for packing at our Dhaka hub.${unpaidNote}`,
        tone: 'positive',
      };
    case 'processing':
      return {
        headline: 'Packing for courier dispatch',
        actionHint: `Your spare parts are being packaged with ESD/fragile protection before handover to our manual courier.${unpaidNote}`,
        tone: 'neutral',
      };
    case 'ready_for_delivery':
      return {
        headline: 'Packed and ready for courier handover',
        actionHint: `Your order has passed packing checks at our Dhaka hub and is queued for courier pickup.${unpaidNote}`,
        tone: 'accepted',
      };
    case 'shipped':
      return {
        headline: 'Dispatched with courier',
        actionHint: `Use the courier name and tracking number in the Delivery card to follow shipment progress.${unpaidNote}`,
        tone: 'neutral',
      };
    case 'delivered':
      return {
        headline: 'Delivered',
        actionHint:
          paymentStatus === 'paid'
            ? 'If a part arrives faulty or mismatched within its warranty window, submit a refund claim below.'
            : 'Once payment is verified as Paid, any eligible warranty or return claims can be submitted below.',
        tone: 'positive',
      };
    case 'cancelled':
      return {
        headline: 'Order cancelled',
        actionHint:
          'This order has been cancelled and reserved inventory has been returned safely to stock.',
        tone: 'danger',
      };
    case 'return_requested':
      return {
        headline: 'Return request under review',
        actionHint:
          'Our team is reviewing your return request and shipping-responsibility eligibility. Updates will appear in your timeline.',
        tone: 'action',
      };
    case 'returned':
      return {
        headline: 'Item received back at hub',
        actionHint:
          'Returned parts have arrived and await final refund processing if applicable.',
        tone: 'neutral',
      };
    case 'refund_pending':
      return {
        headline: 'Refund processing',
        actionHint:
          'An approved refund is queued for manual payout verification. Never treat a refund as paid until marked Refunded.',
        tone: 'action',
      };
    case 'refunded':
      return {
        headline: 'Refund completed',
        actionHint: 'Refund settlement has been recorded by an administrator.',
        tone: 'positive',
      };
  }
}

const ORDER_MILESTONES = [
  { key: 'pending_confirmation', label: 'Placed' },
  { key: 'confirmed', label: 'Confirmed' },
  { key: 'processing', label: 'Processing' },
  { key: 'ready_for_delivery', label: 'Ready' },
  { key: 'shipped', label: 'Shipped' },
  { key: 'delivered', label: 'Delivered' },
] as const;

export function getOrderStageSteps(status: OrderStatus): ProgressStep[] {
  if (status === 'cancelled') {
    return ORDER_MILESTONES.map((m, i) => ({
      key: m.key,
      label: i === 0 ? 'Cancelled' : m.label,
      state: i === 0 ? 'stopped' : 'upcoming',
    }));
  }

  const returnStatuses = new Set<OrderStatus>([
    'return_requested',
    'returned',
    'refund_pending',
    'refunded',
  ]);
  if (returnStatuses.has(status)) {
    const labelMap: Record<string, string> = {
      return_requested: 'Return Review',
      returned: 'Returned',
      refund_pending: 'Refund Pending',
      refunded: 'Refunded',
    };
    return [
      ...ORDER_MILESTONES.map((m) => ({
        key: m.key,
        label: m.label,
        state: 'done' as const,
      })),
      {
        key: 'resolution',
        label: labelMap[status] ?? 'Return',
        state: status === 'refunded' ? ('done' as const) : ('current' as const),
      },
    ];
  }

  const rankMap: Record<string, number> = {
    pending_confirmation: 0,
    confirmed: 1,
    processing: 2,
    ready_for_delivery: 3,
    shipped: 4,
    delivered: 6,
  };
  const currentIdx = rankMap[status] ?? 0;

  return ORDER_MILESTONES.map((m, i) => {
    if (i < currentIdx) return { key: m.key, label: m.label, state: 'done' };
    if (i === currentIdx) return { key: m.key, label: m.label, state: 'current' };
    return { key: m.key, label: m.label, state: 'upcoming' };
  });
}
