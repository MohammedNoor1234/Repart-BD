import { describe, expect, it } from 'vitest';
import {
  createQuotationSchema,
  quotationDecisionSchema,
  recoveredComponentSchema,
  recoveryRecordSchema,
  submitBuybackSchema,
  validateBuybackImageMeta,
} from '../validation';
import { generateSecureBuybackRef } from '../ref-code';
import { canTransitionBuybackStatus, isEligibleForComponentRecovery } from '@/lib/domain/status';

describe('Buyback Submission & File Validation', () => {
  it('generates cryptographically random RPB reference codes without ambiguous characters', () => {
    const fixedDate = new Date('2026-12-24T00:00:00Z');
    const codes = new Set<string>();
    for (let i = 0; i < 20; i++) {
      const code = generateSecureBuybackRef(fixedDate);
      expect(code).toMatch(/^RPB-261224-[A-HJ-NP-Z2-9]{4}$/);
      codes.add(code);
    }
    expect(codes.size).toBeGreaterThan(15);
  });

  it('accepts valid JPEG/PNG/WebP images within 5 MB and rejects others', () => {
    expect(validateBuybackImageMeta({ name: 'front.jpg', type: 'image/jpeg', size: 1024 }).valid).toBe(true);
    expect(validateBuybackImageMeta({ name: 'back.png', type: 'image/png', size: 2_000_000 }).valid).toBe(true);
    expect(validateBuybackImageMeta({ name: 'side.webp', type: 'image/webp', size: 500_000 }).valid).toBe(true);

    expect(validateBuybackImageMeta({ name: 'doc.pdf', type: 'application/pdf', size: 1000 }).valid).toBe(false);
    expect(validateBuybackImageMeta({ name: 'huge.jpg', type: 'image/jpeg', size: 6 * 1024 * 1024 }).valid).toBe(false);
    expect(validateBuybackImageMeta({ name: 'empty.png', type: 'image/png', size: 0 }).valid).toBe(false);
  });

  it('requires ownership confirmation, policy acceptance, and data-wipe acknowledgement', () => {
    const base = {
      categoryId: '11111111-1111-4111-8111-111111111111',
      brandName: 'Dell',
      modelName: 'Latitude 5400',
      conditionSummary: 'Broken hinge, clean LCD',
      faultDescription: 'Left hinge snapped, screen powers on cleanly.',
      powersOn: true,
      expectedPriceBdt: 9000,
      pickupPreference: 'pickup' as const,
      contactName: 'Rafiq Ahmed',
      contactPhone: '01712345678',
      contactEmail: 'rafiq@example.com',
      collectionAddress: 'House 10, Road 5, Mirpur-10, Dhaka',
      ownershipConfirmed: true,
      policyAccepted: true,
      dataWipeAcknowledged: true,
    };

    expect(submitBuybackSchema.safeParse(base).success).toBe(true);
    expect(submitBuybackSchema.safeParse({ ...base, contactEmail: '' }).success).toBe(false);
    expect(submitBuybackSchema.safeParse({ ...base, ownershipConfirmed: false }).success).toBe(false);
    expect(submitBuybackSchema.safeParse({ ...base, policyAccepted: false }).success).toBe(false);
    expect(submitBuybackSchema.safeParse({ ...base, dataWipeAcknowledged: false }).success).toBe(false);
    expect(submitBuybackSchema.safeParse({ ...base, contactPhone: '01234' }).success).toBe(false);
  });
});

describe('Quotations, Decisions & Recovery Rules', () => {
  it('validates quotations and explicit customer decisions', () => {
    expect(
      createQuotationSchema.safeParse({
        buybackRequestId: '11111111-1111-4111-8111-111111111111',
        stage: 'final',
        offeredAmountBdt: 7500,
        shippingResponsibility: 'business',
        validDays: 7,
      }).success
    ).toBe(true);

    expect(
      createQuotationSchema.safeParse({
        buybackRequestId: '11111111-1111-4111-8111-111111111111',
        stage: 'final',
        offeredAmountBdt: -100,
        shippingResponsibility: 'business',
      }).success
    ).toBe(false);

    expect(
      quotationDecisionSchema.safeParse({
        quotationId: '22222222-2222-4222-8222-222222222222',
        buybackRequestId: '11111111-1111-4111-8111-111111111111',
        decision: 'rejected',
        rejectionReason: 'Price too low',
      }).success
    ).toBe(true);
  });

  it('validates recovery record and component grading separation', () => {
    expect(
      recoveryRecordSchema.safeParse({
        buybackRequestId: '11111111-1111-4111-8111-111111111111',
        acquisitionCostBdt: 7500,
        recoveryLaborCostBdt: 500,
      }).success
    ).toBe(true);

    expect(
      recoveredComponentSchema.safeParse({
        recoveryRecordId: '33333333-3333-4333-8333-333333333333',
        buybackRequestId: '11111111-1111-4111-8111-111111111111',
        componentName: '8GB DDR4 SO-DIMM',
        quantity: 1,
        conditionGrade: 'A',
        testStatus: 'tested_working',
        allocatedCostBdt: 900,
      }).success
    ).toBe(true);
  });

  it('enforces valid state transitions and blocks rejected devices from recovery', () => {
    expect(canTransitionBuybackStatus('submitted', 'under_review')).toBe(true);
    expect(canTransitionBuybackStatus('under_review', 'initial_quoted')).toBe(true);
    expect(canTransitionBuybackStatus('inspecting', 'final_offered')).toBe(true);
    expect(canTransitionBuybackStatus('final_offered', 'offer_rejected')).toBe(true);
    expect(canTransitionBuybackStatus('submitted', 'final_offered')).toBe(false);
    expect(canTransitionBuybackStatus('offer_rejected', 'recovered')).toBe(false);

    expect(isEligibleForComponentRecovery('paid')).toBe(true);
    expect(isEligibleForComponentRecovery('recovered')).toBe(true);
    expect(isEligibleForComponentRecovery('offer_rejected')).toBe(false);
    expect(isEligibleForComponentRecovery('submitted')).toBe(false);
    expect(isEligibleForComponentRecovery('returned')).toBe(false);
  });
});
