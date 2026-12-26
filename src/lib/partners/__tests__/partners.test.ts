import { describe, expect, it } from 'vitest';
import {
  submitPartnerApplicationSchema,
  updatePartnerApplicationSchema,
} from '../validation';

describe('Partner Applications Validation', () => {
  it('accepts a complete valid partnership application', () => {
    const res = submitPartnerApplicationSchema.safeParse({
      businessName: 'Mirpur Fix Lab',
      contactPerson: 'Sajid Karim',
      phone: '01712345678',
      email: 'lab@example.com',
      location: 'Shop 12, Mirpur-10, Dhaka',
      businessType: 'Micro-Soldering Lab',
      repairCategories: ['Laptop & Notebook Repair'],
      estimatedMonthlyDemand: '20 parts / month',
      additionalInfo: 'Interested in donor boards and OEM displays.',
      contactConsent: true,
    });
    expect(res.success).toBe(true);
  });

  it('requires consent, valid BD phone, and at least one repair category', () => {
    const base = {
      businessName: 'Fix Lab',
      contactPerson: 'Sajid Karim',
      phone: '01712345678',
      location: 'Mirpur-10, Dhaka',
      repairCategories: ['Laptop & Notebook Repair'],
      contactConsent: true,
    };

    expect(submitPartnerApplicationSchema.safeParse({ ...base, contactConsent: false }).success).toBe(false);
    expect(submitPartnerApplicationSchema.safeParse({ ...base, phone: '12345' }).success).toBe(false);
    expect(submitPartnerApplicationSchema.safeParse({ ...base, repairCategories: [] }).success).toBe(false);
  });

  it('validates admin partner review decisions', () => {
    expect(
      updatePartnerApplicationSchema.safeParse({
        applicationId: '11111111-1111-4111-8111-111111111111',
        status: 'approved',
        adminNotes: 'Verified shop address via phone.',
      }).success
    ).toBe(true);

    expect(
      updatePartnerApplicationSchema.safeParse({
        applicationId: 'not-a-uuid',
        status: 'approved',
      }).success
    ).toBe(false);
  });
});
