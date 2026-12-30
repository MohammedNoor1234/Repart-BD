import { describe, expect, it } from 'vitest';
import {
  changePasswordSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
} from '../auth-validation';
import { isBuybackInvoiceEligible, isOrderInvoiceEligible } from '../invoices';
import {
  CUSTOMER_EDITABLE_BUYBACK_STATUSES,
  updateCustomerBuybackSchema,
} from '@/lib/buyback/validation';

describe('Batch 3 — password recovery & change-password validation', () => {
  it('validates forgot-password email format', () => {
    expect(forgotPasswordSchema.safeParse({ email: 'user@example.com' }).success).toBe(true);
    expect(forgotPasswordSchema.safeParse({ email: 'not-an-email' }).success).toBe(false);
  });

  it('enforces length and confirmation match on password reset', () => {
    expect(
      resetPasswordSchema.safeParse({
        password: 'NewStrongPassword1',
        confirmPassword: 'NewStrongPassword1',
      }).success
    ).toBe(true);
    expect(
      resetPasswordSchema.safeParse({
        password: 'short',
        confirmPassword: 'short',
      }).success
    ).toBe(false);
    expect(
      resetPasswordSchema.safeParse({
        password: 'NewStrongPassword1',
        confirmPassword: 'DifferentPassword1',
      }).success
    ).toBe(false);
  });

  it('requires current password and rejects reusing the same password on change', () => {
    expect(
      changePasswordSchema.safeParse({
        currentPassword: 'OldPassword123',
        newPassword: 'OldPassword123',
        confirmNewPassword: 'OldPassword123',
      }).success
    ).toBe(false);

    expect(
      changePasswordSchema.safeParse({
        currentPassword: 'OldPassword123',
        newPassword: 'BrandNewPassword456',
        confirmNewPassword: 'BrandNewPassword456',
      }).success
    ).toBe(true);
  });
});

describe('Batch 3 — buyback customer edit eligibility & validation', () => {
  it('permits editing only submitted and under_review requests', () => {
    expect(CUSTOMER_EDITABLE_BUYBACK_STATUSES.has('submitted')).toBe(true);
    expect(CUSTOMER_EDITABLE_BUYBACK_STATUSES.has('under_review')).toBe(true);
    expect(CUSTOMER_EDITABLE_BUYBACK_STATUSES.has('received')).toBe(false);
    expect(CUSTOMER_EDITABLE_BUYBACK_STATUSES.has('final_offered')).toBe(false);
    expect(CUSTOMER_EDITABLE_BUYBACK_STATUSES.has('paid')).toBe(false);
    expect(CUSTOMER_EDITABLE_BUYBACK_STATUSES.has('recovered')).toBe(false);
  });

  it('accepts 013-019 Bangladeshi mobile numbers and rejects invalid formats', () => {
    const base = {
      buybackRequestId: '11111111-1111-4111-8111-111111111111',
      conditionSummary: 'Minor scratches on bezel',
      faultDescription: 'Screen flickers after boot for ten minutes',
      expectedPriceBdt: 5500,
      pickupPreference: 'pickup' as const,
      contactName: 'Tariq Hasan',
      contactEmail: 'tariq@example.com',
      collectionAddress: 'House 10, Road 4, Mirpur-10, Dhaka',
    };

    expect(
      updateCustomerBuybackSchema.safeParse({ ...base, contactPhone: '01412345678' }).success
    ).toBe(true);
    expect(
      updateCustomerBuybackSchema.safeParse({ ...base, contactPhone: '01698765432' }).success
    ).toBe(true);
    expect(
      updateCustomerBuybackSchema.safeParse({ ...base, contactPhone: '01112345678' }).success
    ).toBe(false);
  });
});

describe('Batch 3 — order and buyback invoice eligibility', () => {
  it('allows order invoices for confirmed non-cancelled orders only', () => {
    expect(isOrderInvoiceEligible('pending_confirmation')).toBe(false);
    expect(isOrderInvoiceEligible('cancelled')).toBe(false);
    expect(isOrderInvoiceEligible('confirmed')).toBe(true);
    expect(isOrderInvoiceEligible('delivered')).toBe(true);
    expect(isOrderInvoiceEligible('refunded')).toBe(true);
  });

  it('restricts buyback receipts strictly to completed purchases backed by an accepted offer', () => {
    expect(isBuybackInvoiceEligible('submitted', false)).toBe(false);
    expect(isBuybackInvoiceEligible('initial_quoted', false)).toBe(false);
    expect(isBuybackInvoiceEligible('final_offered', false)).toBe(false);
    expect(isBuybackInvoiceEligible('offer_accepted', true)).toBe(false);
    expect(isBuybackInvoiceEligible('offer_rejected', false)).toBe(false);
    expect(isBuybackInvoiceEligible('cancelled', false)).toBe(false);
    expect(isBuybackInvoiceEligible('paid', false)).toBe(false);
    expect(isBuybackInvoiceEligible('paid', true)).toBe(true);
    expect(isBuybackInvoiceEligible('recovered', true)).toBe(true);
    expect(isBuybackInvoiceEligible('closed', true)).toBe(true);
  });
});
