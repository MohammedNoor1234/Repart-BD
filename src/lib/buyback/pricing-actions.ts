'use server';

import { revalidatePath } from 'next/cache';
import { getServerAuthContext } from '@/lib/auth/session';
import { writeAuditLog } from '@/lib/server/audit';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { buybackPricingRulesSchema, type BuybackPricingRules } from './pricing-rules';

export interface PricingRuleActionState {
  status: 'idle' | 'error' | 'success';
  message?: string;
}

/**
 * Administrator-only update of configurable buyback pricing rules stored in
 * `public.site_settings` (`key = 'buyback_pricing_rules'`).
 */
export async function saveBuybackPricingRulesAction(
  _prevState: PricingRuleActionState,
  formData: FormData
): Promise<PricingRuleActionState> {
  if (!isSupabaseConfigured()) {
    return { status: 'error', message: 'Supabase is not configured.' };
  }

  const auth = await getServerAuthContext();
  if (!auth.userId || !auth.isAdmin) {
    return { status: 'error', message: 'Unauthorized: administrator privileges required.' };
  }

  const n = (key: string) => Number(formData.get(key));
  const parsed = buybackPricingRulesSchema.safeParse({
    noPowerMultiplier: n('noPowerMultiplier'),
    screenFaultDeductionPct: n('screenFaultDeductionPct'),
    batteryFaultDeductionPct: n('batteryFaultDeductionPct'),
    motherboardFaultDeductionPct: n('motherboardFaultDeductionPct'),
    waterDamageDeductionPct: n('waterDamageDeductionPct'),
    missingPartsDeductionPct: n('missingPartsDeductionPct'),
    spreadPct: n('spreadPct'),
    minOfferBdt: n('minOfferBdt'),
    gradeA: n('gradeA'),
    gradeB: n('gradeB'),
    gradeC: n('gradeC'),
    gradeD: n('gradeD'),
    gradeE: n('gradeE'),
    smartphoneBaseBdt: n('smartphoneBaseBdt'),
    laptopBaseBdt: n('laptopBaseBdt'),
    tabletBaseBdt: n('tabletBaseBdt'),
    desktopBaseBdt: n('desktopBaseBdt'),
    monitorBaseBdt: n('monitorBaseBdt'),
    gpuBaseBdt: n('gpuBaseBdt'),
    motherboardBaseBdt: n('motherboardBaseBdt'),
    otherBaseBdt: n('otherBaseBdt'),
  });

  if (!parsed.success) {
    return {
      status: 'error',
      message: parsed.error.issues[0]?.message || 'Please enter valid pricing rule bounds.',
    };
  }

  const d = parsed.data;
  const rules: BuybackPricingRules = {
    version: new Date().toISOString().slice(0, 10),
    categoryBaseBdt: {
      smartphone: d.smartphoneBaseBdt,
      laptop: d.laptopBaseBdt,
      tablet: d.tabletBaseBdt,
      desktop: d.desktopBaseBdt,
      monitor: d.monitorBaseBdt,
      gpu: d.gpuBaseBdt,
      motherboard: d.motherboardBaseBdt,
      other: d.otherBaseBdt,
    },
    gradeMultipliers: {
      A: d.gradeA,
      B: d.gradeB,
      C: d.gradeC,
      D: d.gradeD,
      E: d.gradeE,
    },
    noPowerMultiplier: d.noPowerMultiplier,
    screenFaultDeductionPct: d.screenFaultDeductionPct,
    batteryFaultDeductionPct: d.batteryFaultDeductionPct,
    motherboardFaultDeductionPct: d.motherboardFaultDeductionPct,
    waterDamageDeductionPct: d.waterDamageDeductionPct,
    missingPartsDeductionPct: d.missingPartsDeductionPct,
    spreadPct: d.spreadPct,
    minOfferBdt: d.minOfferBdt,
  };

  const supabase = await createServerSupabaseClient();
  const { error } = await supabase.from('site_settings').upsert(
    {
      key: 'buyback_pricing_rules',
      value: rules,
      updated_by: auth.userId,
    },
    { onConflict: 'key' }
  );

  if (error) {
    return { status: 'error', message: error.message };
  }

  await writeAuditLog({
    actorId: auth.userId,
    action: 'buyback_pricing_rules_updated',
    entityType: 'site_settings',
    entityId: 'buyback_pricing_rules',
    newValues: { version: rules.version, min_offer_bdt: rules.minOfferBdt },
  });

  revalidatePath('/admin/buybacks/intelligence');
  revalidatePath('/admin/buybacks');
  return { status: 'success', message: `Pricing rules saved (version ${rules.version}).` };
}
