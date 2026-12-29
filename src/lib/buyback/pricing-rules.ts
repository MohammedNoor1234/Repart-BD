import { z } from 'zod';
import type { ConditionGrade } from '@/types/domain';

export interface BuybackPricingRules {
  version: string;
  categoryBaseBdt: Record<string, number>;
  gradeMultipliers: Record<ConditionGrade, number>;
  noPowerMultiplier: number;
  screenFaultDeductionPct: number;
  batteryFaultDeductionPct: number;
  motherboardFaultDeductionPct: number;
  waterDamageDeductionPct: number;
  missingPartsDeductionPct: number;
  spreadPct: number;
  minOfferBdt: number;
}

export const DEFAULT_BUYBACK_PRICING_RULES: BuybackPricingRules = {
  version: '2026.1',
  categoryBaseBdt: {
    smartphone: 12000,
    laptop: 22000,
    tablet: 10000,
    desktop: 18000,
    monitor: 7500,
    gpu: 20000,
    motherboard: 6500,
    other: 5000,
  },
  gradeMultipliers: {
    A: 1.0,
    B: 0.78,
    C: 0.56,
    D: 0.36,
    E: 0.18,
  },
  noPowerMultiplier: 0.55,
  screenFaultDeductionPct: 22,
  batteryFaultDeductionPct: 12,
  motherboardFaultDeductionPct: 30,
  waterDamageDeductionPct: 35,
  missingPartsDeductionPct: 15,
  spreadPct: 12,
  minOfferBdt: 300,
};

export const buybackPricingRulesSchema = z.object({
  noPowerMultiplier: z.number().finite().min(0.1).max(1),
  screenFaultDeductionPct: z.number().finite().min(0).max(80),
  batteryFaultDeductionPct: z.number().finite().min(0).max(80),
  motherboardFaultDeductionPct: z.number().finite().min(0).max(80),
  waterDamageDeductionPct: z.number().finite().min(0).max(80),
  missingPartsDeductionPct: z.number().finite().min(0).max(80),
  spreadPct: z.number().finite().min(0).max(35),
  minOfferBdt: z.number().finite().min(0).max(50000),
  gradeA: z.number().finite().min(0.1).max(1.5),
  gradeB: z.number().finite().min(0.1).max(1.5),
  gradeC: z.number().finite().min(0.05).max(1.2),
  gradeD: z.number().finite().min(0.05).max(1.0),
  gradeE: z.number().finite().min(0.02).max(0.8),
  smartphoneBaseBdt: z.number().finite().min(500).max(300000),
  laptopBaseBdt: z.number().finite().min(500).max(500000),
  tabletBaseBdt: z.number().finite().min(500).max(300000),
  desktopBaseBdt: z.number().finite().min(500).max(500000),
  monitorBaseBdt: z.number().finite().min(500).max(200000),
  gpuBaseBdt: z.number().finite().min(500).max(400000),
  motherboardBaseBdt: z.number().finite().min(300).max(200000),
  otherBaseBdt: z.number().finite().min(300).max(200000),
});

export interface ValuationAdjustment {
  label: string;
  impactBdt: number;
  note: string;
}

export interface BuybackValuationBreakdown {
  baseKey: string;
  baseBdt: number;
  grade: ConditionGrade;
  conditionScore: number; // 0–100
  adjustments: ValuationAdjustment[];
  recommendedOfferBdt: number;
  estimatedMinBdt: number;
  estimatedMaxBdt: number;
  ruleVersion: string;
}

export function normalizePricingRules(raw: Record<string, unknown> | null): BuybackPricingRules {
  if (!raw) return DEFAULT_BUYBACK_PRICING_RULES;
  const cat = (raw.categoryBaseBdt ?? raw.category_base_bdt) as Record<string, unknown> | undefined;
  const gm = (raw.gradeMultipliers ?? raw.grade_multipliers) as Record<string, unknown> | undefined;

  const num = (val: unknown, fallback: number) => {
    const parsed = Number(val);
    return Number.isFinite(parsed) ? parsed : fallback;
  };

  return {
    version: String(raw.version ?? DEFAULT_BUYBACK_PRICING_RULES.version),
    categoryBaseBdt: {
      smartphone: num(cat?.smartphone, DEFAULT_BUYBACK_PRICING_RULES.categoryBaseBdt.smartphone),
      laptop: num(cat?.laptop, DEFAULT_BUYBACK_PRICING_RULES.categoryBaseBdt.laptop),
      tablet: num(cat?.tablet, DEFAULT_BUYBACK_PRICING_RULES.categoryBaseBdt.tablet),
      desktop: num(cat?.desktop, DEFAULT_BUYBACK_PRICING_RULES.categoryBaseBdt.desktop),
      monitor: num(cat?.monitor, DEFAULT_BUYBACK_PRICING_RULES.categoryBaseBdt.monitor),
      gpu: num(cat?.gpu, DEFAULT_BUYBACK_PRICING_RULES.categoryBaseBdt.gpu),
      motherboard: num(cat?.motherboard, DEFAULT_BUYBACK_PRICING_RULES.categoryBaseBdt.motherboard),
      other: num(cat?.other, DEFAULT_BUYBACK_PRICING_RULES.categoryBaseBdt.other),
    },
    gradeMultipliers: {
      A: num(gm?.A, DEFAULT_BUYBACK_PRICING_RULES.gradeMultipliers.A),
      B: num(gm?.B, DEFAULT_BUYBACK_PRICING_RULES.gradeMultipliers.B),
      C: num(gm?.C, DEFAULT_BUYBACK_PRICING_RULES.gradeMultipliers.C),
      D: num(gm?.D, DEFAULT_BUYBACK_PRICING_RULES.gradeMultipliers.D),
      E: num(gm?.E, DEFAULT_BUYBACK_PRICING_RULES.gradeMultipliers.E),
    },
    noPowerMultiplier: num(
      raw.noPowerMultiplier ?? raw.no_power_multiplier,
      DEFAULT_BUYBACK_PRICING_RULES.noPowerMultiplier
    ),
    screenFaultDeductionPct: num(
      raw.screenFaultDeductionPct ?? raw.screen_fault_deduction_pct,
      DEFAULT_BUYBACK_PRICING_RULES.screenFaultDeductionPct
    ),
    batteryFaultDeductionPct: num(
      raw.batteryFaultDeductionPct ?? raw.battery_fault_deduction_pct,
      DEFAULT_BUYBACK_PRICING_RULES.batteryFaultDeductionPct
    ),
    motherboardFaultDeductionPct: num(
      raw.motherboardFaultDeductionPct ?? raw.motherboard_fault_deduction_pct,
      DEFAULT_BUYBACK_PRICING_RULES.motherboardFaultDeductionPct
    ),
    waterDamageDeductionPct: num(
      raw.waterDamageDeductionPct ?? raw.water_damage_deduction_pct,
      DEFAULT_BUYBACK_PRICING_RULES.waterDamageDeductionPct
    ),
    missingPartsDeductionPct: num(
      raw.missingPartsDeductionPct ?? raw.missing_parts_deduction_pct,
      DEFAULT_BUYBACK_PRICING_RULES.missingPartsDeductionPct
    ),
    spreadPct: num(raw.spreadPct ?? raw.spread_pct, DEFAULT_BUYBACK_PRICING_RULES.spreadPct),
    minOfferBdt: num(raw.minOfferBdt ?? raw.min_offer_bdt, DEFAULT_BUYBACK_PRICING_RULES.minOfferBdt),
  };
}

function resolveCategoryBaseKey(categoryName: string): string {
  const n = categoryName.toLowerCase();
  if (n.includes('phone') || n.includes('mobile')) return 'smartphone';
  if (n.includes('laptop') || n.includes('notebook') || n.includes('macbook')) return 'laptop';
  if (n.includes('tablet') || n.includes('ipad')) return 'tablet';
  if (n.includes('gpu') || n.includes('graphic')) return 'gpu';
  if (n.includes('motherboard') || n.includes('board')) return 'motherboard';
  if (n.includes('monitor') || n.includes('display') || n.includes('tv')) return 'monitor';
  if (n.includes('desktop') || n.includes('pc')) return 'desktop';
  return 'other';
}

function roundToNearest50(value: number): number {
  return Math.round(value / 50) * 50;
}

/**
 * Pure, transparent valuation and condition-scoring model for buyback intake & bench offers.
 * Always shows every multiplier and deduction explicitly so staff can justify or override offers.
 */
export function calculateBuybackValuation(
  input: {
    categoryName: string;
    grade: ConditionGrade;
    powersOn: boolean;
    faultText?: string;
    missingParts?: string | null;
    batterySafetyOk?: boolean;
    overrideBaseBdt?: number | null;
  },
  rules: BuybackPricingRules = DEFAULT_BUYBACK_PRICING_RULES
): BuybackValuationBreakdown {
  const baseKey = resolveCategoryBaseKey(input.categoryName);
  const rawBase =
    input.overrideBaseBdt && input.overrideBaseBdt > 0
      ? input.overrideBaseBdt
      : (rules.categoryBaseBdt[baseKey] ?? rules.categoryBaseBdt.other ?? 5000);
  const baseBdt = Math.round(rawBase);

  const adjustments: ValuationAdjustment[] = [];
  let running = baseBdt;
  let score = 100;

  const gradeMultiplier = rules.gradeMultipliers[input.grade] ?? 0.56;
  const afterGrade = running * gradeMultiplier;
  adjustments.push({
    label: `Condition Grade ${input.grade} (${Math.round(gradeMultiplier * 100)}%)`,
    impactBdt: Math.round(afterGrade - running),
    note: 'Baseline cosmetic and functional grade multiplier',
  });
  running = afterGrade;
  const gradeScorePenalty: Record<ConditionGrade, number> = {
    A: 0,
    B: 15,
    C: 30,
    D: 48,
    E: 65,
  };
  score -= gradeScorePenalty[input.grade];

  if (!input.powersOn) {
    const afterPower = running * rules.noPowerMultiplier;
    adjustments.push({
      label: `Does not power on (${Math.round(rules.noPowerMultiplier * 100)}%)`,
      impactBdt: Math.round(afterPower - running),
      note: 'Valued conservatively for component recovery / diagnosis risk',
    });
    running = afterPower;
    score -= 22;
  }

  const faultLower = (input.faultText ?? '').toLowerCase();
  const faultChecks: {
    hit: boolean;
    pct: number;
    label: string;
    scoreDrop: number;
    note: string;
  }[] = [
    {
      hit: /screen|display|lcd|oled|crack|glass|dead pixel|touch/.test(faultLower),
      pct: rules.screenFaultDeductionPct,
      label: 'Display / screen fault',
      scoreDrop: 12,
      note: 'Panel replacement or salvage-only display assembly',
    },
    {
      hit: /battery|swollen|drain|charge cycle|won't hold/.test(faultLower) || input.batterySafetyOk === false,
      pct: rules.batteryFaultDeductionPct,
      label: 'Battery wear / safety issue',
      scoreDrop: input.batterySafetyOk === false ? 15 : 8,
      note: 'Replacement cell or safe hazmat handling required',
    },
    {
      hit: /motherboard|logic board|short|dead board|no boot|gpu artifact|ic /.test(faultLower),
      pct: rules.motherboardFaultDeductionPct,
      label: 'Board-level / IC fault',
      scoreDrop: 16,
      note: 'Component-level repair risk or donor-board pricing',
    },
    {
      hit: /water|liquid|spill|corrosion|flood/.test(faultLower),
      pct: rules.waterDamageDeductionPct,
      label: 'Liquid / corrosion exposure',
      scoreDrop: 18,
      note: 'Higher failure rate after ultrasonic inspection',
    },
    {
      hit: Boolean(input.missingParts?.trim()),
      pct: rules.missingPartsDeductionPct,
      label: 'Missing parts / accessories',
      scoreDrop: 8,
      note: input.missingParts?.trim() ?? 'Missing listed hardware items',
    },
  ];

  // Combine deduction percentages safely capped at 75% so salvage value remains positive.
  const hitFaults = faultChecks.filter((f) => f.hit);
  let totalFaultPct = 0;
  for (const fault of hitFaults) {
    const allowedPct = Math.max(0, Math.min(fault.pct, 75 - totalFaultPct));
    totalFaultPct += allowedPct;
    const delta = Math.round(running * (allowedPct / 100));
    if (allowedPct > 0) {
      adjustments.push({
        label: `${fault.label} (-${allowedPct}%)`,
        impactBdt: -delta,
        note: fault.note,
      });
    }
    score -= fault.scoreDrop;
  }

  const afterFaults = running * (1 - totalFaultPct / 100);
  const recommendedOfferBdt = Math.max(rules.minOfferBdt, roundToNearest50(afterFaults));
  const halfSpread = rules.spreadPct / 100;
  const estimatedMinBdt = Math.max(
    rules.minOfferBdt,
    roundToNearest50(recommendedOfferBdt * (1 - halfSpread))
  );
  const estimatedMaxBdt = Math.max(
    recommendedOfferBdt,
    roundToNearest50(recommendedOfferBdt * (1 + halfSpread))
  );

  return {
    baseKey,
    baseBdt,
    grade: input.grade,
    conditionScore: Math.max(5, Math.min(100, Math.round(score))),
    adjustments,
    recommendedOfferBdt,
    estimatedMinBdt,
    estimatedMaxBdt,
    ruleVersion: rules.version,
  };
}
