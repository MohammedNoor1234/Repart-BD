'use client';

import { useMemo, useState } from 'react';
import { Calculator } from 'lucide-react';
import {
  calculateBuybackValuation,
  type BuybackPricingRules,
} from '@/lib/buyback/pricing-rules';
import { formatBdt } from '@/lib/domain/pricing';
import type { ConditionGrade } from '@/types/domain';

interface Props {
  categoryName: string;
  powersOn: boolean;
  faultDescription: string;
  missingParts: string | null;
  batterySafetyOk: boolean;
  pricingRules: BuybackPricingRules;
  onApplyOffer?: (amountBdt: number, summaryNote: string) => void;
}

export function BuybackValuationCalculator({
  categoryName,
  powersOn,
  faultDescription,
  missingParts,
  batterySafetyOk,
  pricingRules,
  onApplyOffer,
}: Props) {
  const [grade, setGrade] = useState<ConditionGrade>(powersOn ? 'C' : 'D');
  const [powerOverride, setPowerOverride] = useState<boolean>(powersOn);
  const [baseOverride, setBaseOverride] = useState<string>('');

  const valuation = useMemo(
    () =>
      calculateBuybackValuation(
        {
          categoryName,
          grade,
          powersOn: powerOverride,
          faultText: faultDescription,
          missingParts,
          batterySafetyOk,
          overrideBaseBdt: baseOverride ? Number(baseOverride) : null,
        },
        pricingRules
      ),
    [categoryName, grade, powerOverride, faultDescription, missingParts, batterySafetyOk, baseOverride, pricingRules]
  );

  const summaryText = `Valuation v${valuation.ruleVersion}: Grade ${valuation.grade} (Score ${valuation.conditionScore}/100), Base ${formatBdt(valuation.baseBdt)}, Range ${formatBdt(valuation.estimatedMinBdt)}–${formatBdt(valuation.estimatedMaxBdt)}`;

  return (
    <div className="space-y-3 rounded-lg border border-[#E8E3DC] bg-white p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="flex items-center gap-1.5 text-xs font-semibold text-[#171717]">
          <Calculator className="h-3.5 w-3.5 text-[#A83D42]" aria-hidden="true" />
          <span>Transparent Valuation Calculator</span>
        </h3>
        <span className="font-mono text-[10px] text-[#77736F]">
          Rule v{valuation.ruleVersion} · Score{' '}
          <strong className="text-[#171717]">{valuation.conditionScore}/100</strong>
        </span>
      </div>

      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
        <label className="text-[11px] text-[#77736F]">
          Condition Grade
          <select
            value={grade}
            onChange={(e) => setGrade(e.target.value as ConditionGrade)}
            className="mt-1 w-full rounded-lg border border-[#E8E3DC] bg-white px-2.5 py-1.5 text-xs text-[#171717]"
          >
            {(['A', 'B', 'C', 'D', 'E'] as const).map((g) => (
              <option key={g} value={g}>
                Grade {g} ({Math.round(pricingRules.gradeMultipliers[g] * 100)}%)
              </option>
            ))}
          </select>
        </label>
        <label className="text-[11px] text-[#77736F]">
          Power-On State
          <select
            value={powerOverride ? 'yes' : 'no'}
            onChange={(e) => setPowerOverride(e.target.value === 'yes')}
            className="mt-1 w-full rounded-lg border border-[#E8E3DC] bg-white px-2.5 py-1.5 text-xs text-[#171717]"
          >
            <option value="yes">Powers On</option>
            <option value="no">Does Not Power On</option>
          </select>
        </label>
        <label className="text-[11px] text-[#77736F]">
          Custom Base BDT (optional)
          <input
            type="number"
            min={500}
            step={100}
            value={baseOverride}
            onChange={(e) => setBaseOverride(e.target.value)}
            placeholder={`${valuation.baseBdt}`}
            className="mt-1 w-full rounded-lg border border-[#E8E3DC] bg-white px-2.5 py-1.5 font-mono text-xs text-[#171717]"
          />
        </label>
      </div>

      {/* Itemized breakdown */}
      <div className="divide-y divide-[#E8E3DC]/60 rounded-lg bg-[#F8F6F2] px-3 py-2 text-[11px]">
        <div className="flex justify-between py-1">
          <span className="text-[#77736F]">
            Category baseline ({valuation.baseKey})
          </span>
          <span className="font-mono text-[#171717]">{formatBdt(valuation.baseBdt)}</span>
        </div>
        {valuation.adjustments.map((adj) => (
          <div key={adj.label} className="flex justify-between gap-2 py-1">
            <span className="text-[#242323]">{adj.label}</span>
            <span
              className={`font-mono ${adj.impactBdt < 0 ? 'text-[#8E2F34]' : 'text-[#2F4430]'}`}
            >
              {adj.impactBdt >= 0 ? '+' : ''}
              {formatBdt(adj.impactBdt)}
            </span>
          </div>
        ))}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 font-semibold">
          <span>
            Recommended Offer ({formatBdt(valuation.estimatedMinBdt)} –{' '}
            {formatBdt(valuation.estimatedMaxBdt)})
          </span>
          <span className="font-mono text-sm text-[#A83D42]">
            {formatBdt(valuation.recommendedOfferBdt)}
          </span>
        </div>
      </div>

      {onApplyOffer && (
        <button
          type="button"
          onClick={() => onApplyOffer(valuation.recommendedOfferBdt, summaryText)}
          className="rounded-lg border border-[#A83D42]/40 bg-[#A83D42]/8 px-3 py-1.5 text-[11px] font-medium text-[#8E2F34] hover:bg-[#A83D42] hover:text-white"
        >
          Apply {formatBdt(valuation.recommendedOfferBdt)} &amp; Breakdown to Quotation Form
        </button>
      )}
    </div>
  );
}
