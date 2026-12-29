import { describe, expect, it } from 'vitest';
import {
  DEFAULT_BUYBACK_PRICING_RULES,
  calculateBuybackValuation,
  normalizePricingRules,
} from '../pricing-rules';

describe('Phase 13 — Buyback valuation & condition scoring', () => {
  it('computes transparent breakdowns and respects grade multipliers and power-on state', () => {
    const workingLaptop = calculateBuybackValuation({
      categoryName: 'Laptops',
      grade: 'B',
      powersOn: true,
      faultText: 'Minor lid scratches only',
    });
    const deadLaptop = calculateBuybackValuation({
      categoryName: 'Laptops',
      grade: 'D',
      powersOn: false,
      faultText: 'Cracked screen and dead motherboard with water damage',
      missingParts: 'Charger and SSD',
      batterySafetyOk: false,
    });

    expect(workingLaptop.baseKey).toBe('laptop');
    expect(workingLaptop.recommendedOfferBdt).toBeGreaterThan(deadLaptop.recommendedOfferBdt);
    expect(workingLaptop.conditionScore).toBeGreaterThan(deadLaptop.conditionScore);
    expect(workingLaptop.estimatedMinBdt).toBeLessThanOrEqual(workingLaptop.recommendedOfferBdt);
    expect(workingLaptop.estimatedMaxBdt).toBeGreaterThanOrEqual(workingLaptop.recommendedOfferBdt);
    expect(deadLaptop.recommendedOfferBdt).toBeGreaterThanOrEqual(
      DEFAULT_BUYBACK_PRICING_RULES.minOfferBdt
    );
    expect(deadLaptop.adjustments.length).toBeGreaterThanOrEqual(4);
  });

  it('normalizes partial site_settings pricing rules safely with defaults', () => {
    const rules = normalizePricingRules({
      version: '2026.9',
      categoryBaseBdt: { smartphone: 15000 },
      noPowerMultiplier: 0.4,
    });
    expect(rules.version).toBe('2026.9');
    expect(rules.categoryBaseBdt.smartphone).toBe(15000);
    expect(rules.categoryBaseBdt.laptop).toBe(DEFAULT_BUYBACK_PRICING_RULES.categoryBaseBdt.laptop);
    expect(rules.noPowerMultiplier).toBe(0.4);
  });
});
