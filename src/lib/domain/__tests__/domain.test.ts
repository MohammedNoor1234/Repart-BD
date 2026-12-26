import { describe, expect, it } from 'vitest';
import {
  CONDITION_GRADES,
  isClaimedTestedWorking,
  isValidConditionGrade,
  isValidTestStatus,
} from '../grades';
import {
  calculateDeliveryFeeBdt,
  calculateOrderTotals,
  calculateSubtotalBdt,
  formatBdt,
  validateRefundAmount,
} from '../pricing';
import {
  canTransitionBuybackStatus,
  canTransitionOrderStatus,
  isEligibleForComponentRecovery,
} from '../status';
import { buybackSubmissionSchema, generateReferenceCode } from '../validation';

describe('Pricing & BDT Financial Integrity', () => {
  it('calculates exact subtotal without floating-point drift', () => {
    const subtotal = calculateSubtotalBdt([
      { unitPriceBdt: 1650.25, quantity: 2, availableStock: 5 },
      { unitPriceBdt: 999.5, quantity: 1, availableStock: 3 },
    ]);
    expect(subtotal).toBe(4300);
  });

  it('rejects quantities exceeding available stock', () => {
    expect(() =>
      calculateSubtotalBdt([{ unitPriceBdt: 1200, quantity: 4, availableStock: 2 }])
    ).toThrow(/exceeds available stock/i);
  });

  it('calculates Dhaka vs outside-Dhaka delivery fee and free shipping threshold', () => {
    expect(calculateDeliveryFeeBdt(1650, 'Dhaka')).toBe(70);
    expect(calculateDeliveryFeeBdt(1650, 'Chattogram')).toBe(130);
    expect(calculateDeliveryFeeBdt(5000, 'Sylhet')).toBe(0);
    expect(calculateDeliveryFeeBdt(0, 'Dhaka')).toBe(0);
  });

  it('computes order totals consistently', () => {
    const totals = calculateOrderTotals(
      [{ unitPriceBdt: 1650, quantity: 2, availableStock: 10 }],
      'Dhaka'
    );
    expect(totals).toEqual({
      subtotalBdt: 3300,
      deliveryFeeBdt: 70,
      totalBdt: 3370,
    });
    expect(formatBdt(totals.totalBdt)).toBe('৳3,370');
  });

  it('prevents refund amounts exceeding eligible paid balance', () => {
    expect(validateRefundAmount(1650, 1650).valid).toBe(true);
    expect(validateRefundAmount(1700, 1650).valid).toBe(false);
    expect(validateRefundAmount(0, 1650).valid).toBe(false);
    expect(validateRefundAmount(100, 0).valid).toBe(false);
  });
});

describe('Condition Grades & Test Status Integrity', () => {
  it('validates Grades A-E and separate test statuses', () => {
    expect(isValidConditionGrade('A')).toBe(true);
    expect(isValidConditionGrade('Z')).toBe(false);
    expect(isValidTestStatus('untested')).toBe(true);
    expect(isValidTestStatus('magic')).toBe(false);
    expect(CONDITION_GRADES.E.resaleEligible).toBe(false);
  });

  it('never claims untested or donor items are tested working', () => {
    expect(isClaimedTestedWorking('A', 'tested_working')).toBe(true);
    expect(isClaimedTestedWorking('B', 'tested_working')).toBe(true);
    expect(isClaimedTestedWorking('C', 'untested')).toBe(false);
    expect(isClaimedTestedWorking('D', 'failed_donor')).toBe(false);
  });
});

describe('Buyback & Order State Machines', () => {
  it('enforces valid buyback status transitions and blocks recovery on rejected devices', () => {
    expect(canTransitionBuybackStatus('submitted', 'under_review')).toBe(true);
    expect(canTransitionBuybackStatus('submitted', 'paid')).toBe(false);
    expect(canTransitionBuybackStatus('final_offered', 'offer_rejected')).toBe(true);
    expect(isEligibleForComponentRecovery('paid')).toBe(true);
    expect(isEligibleForComponentRecovery('offer_rejected')).toBe(false);
    expect(isEligibleForComponentRecovery('returned')).toBe(false);
  });

  it('enforces controlled order status transitions', () => {
    expect(canTransitionOrderStatus('pending_confirmation', 'confirmed')).toBe(true);
    expect(canTransitionOrderStatus('shipped', 'cancelled')).toBe(false);
    expect(canTransitionOrderStatus('delivered', 'return_requested')).toBe(true);
  });
});

describe('Input Validation & Reference Codes', () => {
  it('requires ownership confirmation, policy acceptance, and valid BD mobile numbers', () => {
    const invalid = buybackSubmissionSchema.safeParse({
      categoryId: '11111111-1111-4111-8111-111111111111',
      brandName: 'Dell',
      modelName: 'Latitude 5400',
      conditionSummary: 'Cracked hinge',
      faultDescription: 'Display hinge broken on left side, screen works.',
      powersOn: true,
      expectedPriceBdt: 8500,
      pickupPreference: 'pickup',
      contactName: 'Tariq Hasan',
      contactPhone: '12345',
      collectionAddress: 'Mirpur 10, Dhaka',
      ownershipConfirmed: false,
      policyAccepted: true,
      dataWipeAcknowledged: true,
    });
    expect(invalid.success).toBe(false);

    const valid = buybackSubmissionSchema.safeParse({
      categoryId: '11111111-1111-4111-8111-111111111111',
      brandName: 'Dell',
      modelName: 'Latitude 5400',
      conditionSummary: 'Cracked hinge',
      faultDescription: 'Display hinge broken on left side, screen works.',
      powersOn: true,
      expectedPriceBdt: 8500,
      pickupPreference: 'pickup',
      contactName: 'Tariq Hasan',
      contactPhone: '01712345678',
      collectionAddress: 'House 12, Mirpur 10, Dhaka',
      ownershipConfirmed: true,
      policyAccepted: true,
      dataWipeAcknowledged: true,
    });
    expect(valid.success).toBe(true);
  });

  it('generates formatted RPB and ORD reference codes', () => {
    const code = generateReferenceCode('RPB', new Date('2026-12-14T00:00:00Z'));
    expect(code).toMatch(/^RPB-261214-[A-Z0-9]{4}$/);
  });
});
