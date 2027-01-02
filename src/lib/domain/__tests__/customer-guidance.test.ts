import { describe, expect, it } from 'vitest';
import {
  getBuybackBadgeTone,
  getBuybackNextStep,
  getBuybackStageSteps,
  getOrderBadgeTone,
  getOrderNextStep,
  getOrderStageSteps,
  getToneBadgeClasses,
} from '@/lib/domain/customer-guidance';
import type { BuybackStatus, OrderStatus } from '@/types/domain';

const ALL_BUYBACK_STATUSES: BuybackStatus[] = [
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
];

const ALL_ORDER_STATUSES: OrderStatus[] = [
  'pending_confirmation',
  'confirmed',
  'processing',
  'shipped',
  'delivered',
  'cancelled',
  'return_requested',
  'returned',
  'refund_pending',
  'refunded',
];

describe('buyback guidance helpers', () => {
  it('provides non-empty next-step guidance for every BuybackStatus', () => {
    for (const status of ALL_BUYBACK_STATUSES) {
      const g = getBuybackNextStep(status);
      expect(g.headline.length).toBeGreaterThan(5);
      expect(g.actionHint.length).toBeGreaterThan(10);
      expect(['neutral', 'pending', 'action', 'accepted', 'positive', 'danger']).toContain(g.tone);
    }
  });

  it('marks final_offered as action required and offer_rejected as protected from harvesting', () => {
    expect(getBuybackNextStep('final_offered').tone).toBe('action');
    expect(getBuybackNextStep('offer_rejected').actionHint).toContain('NOT enter inventory');
    expect(getBuybackBadgeTone('submitted')).toBe('pending');
    expect(getBuybackBadgeTone('offer_accepted')).toBe('accepted');
    expect(getBuybackBadgeTone('paid')).toBe('positive');
    expect(getBuybackBadgeTone('offer_rejected')).toBe('danger');
    expect(getBuybackBadgeTone('cancelled')).toBe('danger');
  });

  it('builds 6 stage steps accurately across active, rejected, returning, paid, and cancelled flows', () => {
    const inspecting = getBuybackStageSteps('inspecting');
    expect(inspecting).toHaveLength(6);
    expect(inspecting[0].state).toBe('done');
    expect(inspecting[2].state).toBe('done');
    expect(inspecting[3].state).toBe('current');
    expect(inspecting[4].state).toBe('upcoming');

    const rejected = getBuybackStageSteps('offer_rejected');
    expect(rejected[4]).toMatchObject({ label: 'Declined', state: 'stopped' });

    const returning = getBuybackStageSteps('return_in_progress');
    expect(returning[5]).toMatchObject({ label: 'Returning', state: 'stopped' });

    const paid = getBuybackStageSteps('paid');
    expect(paid.every((s) => s.state === 'done')).toBe(true);

    const cancelled = getBuybackStageSteps('cancelled');
    expect(cancelled[0].state).toBe('stopped');
    expect(cancelled[1].state).toBe('upcoming');
  });
});

describe('order guidance helpers', () => {
  it('provides honest guidance for every OrderStatus and highlights unpaid payment status', () => {
    for (const status of ALL_ORDER_STATUSES) {
      const g = getOrderNextStep(status, 'pending');
      expect(g.headline.length).toBeGreaterThan(4);
      expect(g.actionHint.length).toBeGreaterThan(10);
    }

    expect(getOrderNextStep('confirmed', 'pending').actionHint).toContain('unverified');
    expect(getOrderNextStep('confirmed', 'paid').actionHint).not.toContain('unverified');
    expect(getOrderNextStep('cancelled', 'pending').tone).toBe('danger');
    expect(getOrderBadgeTone('delivered')).toBe('positive');
    expect(getOrderBadgeTone('cancelled')).toBe('danger');
  });

  it('builds fulfillment stage steps accurately for normal, cancelled, and return/refund orders', () => {
    const shipped = getOrderStageSteps('shipped');
    expect(shipped).toHaveLength(6);
    expect(shipped[2].state).toBe('done');
    expect(shipped[3].state).toBe('done');
    expect(shipped[4].state).toBe('current');
    expect(shipped[5].state).toBe('upcoming');

    const cancelled = getOrderStageSteps('cancelled');
    expect(cancelled[0]).toMatchObject({ label: 'Cancelled', state: 'stopped' });

    const refundPending = getOrderStageSteps('refund_pending');
    expect(refundPending).toHaveLength(7);
    expect(refundPending[6]).toMatchObject({ label: 'Refund Pending', state: 'current' });

    const refunded = getOrderStageSteps('refunded');
    expect(refunded[6]).toMatchObject({ label: 'Refunded', state: 'done' });
  });

  it('maps tones to valid design-token badge classes', () => {
    expect(getToneBadgeClasses('positive')).toContain('text-[#2F4430]');
    expect(getToneBadgeClasses('accepted')).toContain('text-blue-900');
    expect(getToneBadgeClasses('pending')).toContain('text-amber-900');
    expect(getToneBadgeClasses('action')).toContain('text-amber-900');
    expect(getToneBadgeClasses('danger')).toContain('text-red-900');
    expect(getToneBadgeClasses('neutral')).toContain('text-[#242323]');
  });
});
