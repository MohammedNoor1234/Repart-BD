import { unstable_noStore as noStore } from 'next/cache';
import { getVerifiedStaffContext } from '@/lib/auth/staff';
import { createAdminSupabaseClient } from '@/lib/supabase/admin';
import { isServiceRoleConfigured, isSupabaseConfigured } from '@/lib/supabase/config';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import {
  DEFAULT_BUYBACK_PRICING_RULES,
  normalizePricingRules,
  type BuybackPricingRules,
} from './pricing-rules';

export async function getBuybackPricingRules(): Promise<BuybackPricingRules> {
  if (!isSupabaseConfigured()) return DEFAULT_BUYBACK_PRICING_RULES;
  try {
    const supabase = await createServerSupabaseClient();
    const { data } = await supabase
      .from('site_settings')
      .select('value')
      .eq('key', 'buyback_pricing_rules')
      .maybeSingle();
    return normalizePricingRules((data?.value as Record<string, unknown> | null) ?? null);
  } catch {
    return DEFAULT_BUYBACK_PRICING_RULES;
  }
}

export interface BuybackEcosystemAnalytics {
  configured: boolean;
  errors: string[];
  totalBuybacks: number;
  byStatus: { status: string; count: number }[];
  awaitingInspectionCount: number;
  inspectingCount: number;
  acceptedOffers: number;
  rejectedOffers: number;
  acceptanceRatePct: number | null;
  avgInitialOfferBdt: number | null;
  avgFinalOfferBdt: number | null;
  totalAcquisitionCostBdt: number;
  totalLaborCostBdt: number;
  recoveryBatches: number;
  recoveredUnitsTotal: number;
  testedWorkingUnits: number;
  promotedToInventoryCount: number;
  partnerTotal: number;
  partnerApproved: number;
  partnerPending: number;
  partnerRejected: number;
  partnerApprovalRatePct: number | null;
  topPartnerLocations: { location: string; count: number }[];
  pricingRules: BuybackPricingRules;
}

export interface RepairJobRow {
  id: string;
  referenceCode: string;
  deviceSummary: string;
  issueDescription: string;
  contactName: string;
  contactPhone: string;
  estimatedCostBdt: number | null;
  finalCostBdt: number | null;
  status: string;
  partnerApplicationId: string | null;
  diagnosisNotes: string;
  createdAt: string;
}

export interface RepairJobsResult {
  migrationReady: boolean;
  rows: RepairJobRow[];
  error: string | null;
  approvedPartners: { id: string; businessName: string; location: string }[];
}

export async function getBuybackAndEcosystemAnalytics(): Promise<BuybackEcosystemAnalytics> {
  noStore();
  const pricingRules = await getBuybackPricingRules();
  const empty: BuybackEcosystemAnalytics = {
    configured: isSupabaseConfigured(),
    errors: [],
    totalBuybacks: 0,
    byStatus: [],
    awaitingInspectionCount: 0,
    inspectingCount: 0,
    acceptedOffers: 0,
    rejectedOffers: 0,
    acceptanceRatePct: null,
    avgInitialOfferBdt: null,
    avgFinalOfferBdt: null,
    totalAcquisitionCostBdt: 0,
    totalLaborCostBdt: 0,
    recoveryBatches: 0,
    recoveredUnitsTotal: 0,
    testedWorkingUnits: 0,
    promotedToInventoryCount: 0,
    partnerTotal: 0,
    partnerApproved: 0,
    partnerPending: 0,
    partnerRejected: 0,
    partnerApprovalRatePct: null,
    topPartnerLocations: [],
    pricingRules,
  };

  if (!isSupabaseConfigured()) return empty;
  const staff = await getVerifiedStaffContext();
  if (!staff) return { ...empty, errors: ['Unauthorized: staff privileges required.'] };

  const supabase = await createServerSupabaseClient();
  const [reqRes, quoteRes, decRes, recRes, compRes] = await Promise.all([
    supabase.from('buyback_requests').select('id, status').limit(500),
    supabase.from('quotations').select('stage, offered_amount_bdt').limit(1000),
    supabase.from('quotation_decisions').select('decision').limit(1000),
    supabase
      .from('recovery_records')
      .select('acquisition_cost_bdt, recovery_labor_cost_bdt')
      .limit(500),
    supabase
      .from('recovered_components')
      .select('quantity, test_status, added_to_inventory')
      .limit(1000),
  ]);

  const errors: string[] = [];
  if (reqRes.error) errors.push(`Buybacks: ${reqRes.error.message}`);
  if (quoteRes.error) errors.push(`Quotations: ${quoteRes.error.message}`);
  if (decRes.error) errors.push(`Decisions: ${decRes.error.message}`);
  if (recRes.error) errors.push(`Recovery: ${recRes.error.message}`);
  if (compRes.error) errors.push(`Components: ${compRes.error.message}`);

  const statusCounts = new Map<string, number>();
  for (const row of reqRes.data ?? []) {
    const s = String(row.status ?? 'unknown');
    statusCounts.set(s, (statusCounts.get(s) ?? 0) + 1);
  }

  const initialOffers = (quoteRes.data ?? [])
    .filter((q) => q.stage === 'initial')
    .map((q) => Number(q.offered_amount_bdt ?? 0))
    .filter((v) => Number.isFinite(v) && v >= 0);
  const finalOffers = (quoteRes.data ?? [])
    .filter((q) => q.stage === 'final')
    .map((q) => Number(q.offered_amount_bdt ?? 0))
    .filter((v) => Number.isFinite(v) && v >= 0);

  const avg = (nums: number[]) =>
    nums.length === 0 ? null : Math.round(nums.reduce((a, b) => a + b, 0) / nums.length);

  const acceptedOffers = (decRes.data ?? []).filter((d) => d.decision === 'accepted').length;
  const rejectedOffers = (decRes.data ?? []).filter((d) => d.decision === 'rejected').length;
  const totalDecided = acceptedOffers + rejectedOffers;

  const totalAcquisitionCostBdt = (recRes.data ?? []).reduce(
    (sum, r) => sum + Number(r.acquisition_cost_bdt ?? 0),
    0
  );
  const totalLaborCostBdt = (recRes.data ?? []).reduce(
    (sum, r) => sum + Number(r.recovery_labor_cost_bdt ?? 0),
    0
  );

  const comps = compRes.data ?? [];
  const recoveredUnitsTotal = comps.reduce((sum, c) => sum + Number(c.quantity ?? 0), 0);
  const testedWorkingUnits = comps
    .filter((c) => c.test_status === 'tested_working')
    .reduce((sum, c) => sum + Number(c.quantity ?? 0), 0);
  const promotedToInventoryCount = comps.filter((c) => Boolean(c.added_to_inventory)).length;

  let partnerTotal = 0;
  let partnerApproved = 0;
  let partnerPending = 0;
  let partnerRejected = 0;
  let topPartnerLocations: { location: string; count: number }[] = [];

  if (isServiceRoleConfigured()) {
    const adminDb = createAdminSupabaseClient();
    const { data: partnerRows, error: partnerErr } = await adminDb
      .from('partner_applications')
      .select('status, location')
      .limit(500);

    if (partnerErr) {
      errors.push(`Partners: ${partnerErr.message}`);
    } else if (Array.isArray(partnerRows)) {
      partnerTotal = partnerRows.length;
      const locCounts = new Map<string, number>();
      for (const p of partnerRows) {
        if (p.status === 'approved') partnerApproved += 1;
        else if (p.status === 'rejected') partnerRejected += 1;
        else partnerPending += 1;
        const loc = String(p.location ?? '').trim() || 'Unspecified';
        locCounts.set(loc, (locCounts.get(loc) ?? 0) + 1);
      }
      topPartnerLocations = Array.from(locCounts.entries())
        .map(([location, count]) => ({ location, count }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 6);
    }
  }

  const partnerDecided = partnerApproved + partnerRejected;

  return {
    configured: true,
    errors,
    totalBuybacks: (reqRes.data ?? []).length,
    byStatus: Array.from(statusCounts.entries())
      .map(([status, count]) => ({ status, count }))
      .sort((a, b) => b.count - a.count),
    awaitingInspectionCount: statusCounts.get('received') ?? 0,
    inspectingCount: statusCounts.get('inspecting') ?? 0,
    acceptedOffers,
    rejectedOffers,
    acceptanceRatePct:
      totalDecided > 0 ? Math.round((acceptedOffers / totalDecided) * 100) : null,
    avgInitialOfferBdt: avg(initialOffers),
    avgFinalOfferBdt: avg(finalOffers),
    totalAcquisitionCostBdt,
    totalLaborCostBdt,
    recoveryBatches: (recRes.data ?? []).length,
    recoveredUnitsTotal,
    testedWorkingUnits,
    promotedToInventoryCount,
    partnerTotal,
    partnerApproved,
    partnerPending,
    partnerRejected,
    partnerApprovalRatePct:
      partnerDecided > 0 ? Math.round((partnerApproved / partnerDecided) * 100) : null,
    topPartnerLocations,
    pricingRules,
  };
}

export async function getRepairJobsForAdmin(): Promise<RepairJobsResult> {
  noStore();
  if (!isSupabaseConfigured()) {
    return { migrationReady: false, rows: [], error: null, approvedPartners: [] };
  }

  const staff = await getVerifiedStaffContext();
  if (!staff) {
    return {
      migrationReady: false,
      rows: [],
      error: 'Unauthorized: staff privileges required.',
      approvedPartners: [],
    };
  }

  let approvedPartners: RepairJobsResult['approvedPartners'] = [];

  if (isServiceRoleConfigured()) {
    const adminDb = createAdminSupabaseClient();
    const { data: partners } = await adminDb
      .from('partner_applications')
      .select('id, business_name, location')
      .eq('status', 'approved')
      .order('business_name', { ascending: true });
    approvedPartners = (partners ?? []).map((p) => ({
      id: String(p.id),
      businessName: String(p.business_name ?? ''),
      location: String(p.location ?? ''),
    }));
  }

  const db = isServiceRoleConfigured()
    ? createAdminSupabaseClient()
    : await createServerSupabaseClient();

  let repairQuery = db
    .from('repair_jobs')
    .select(
      'id, reference_code, device_summary, issue_description, contact_name, contact_phone, estimated_cost_bdt, final_cost_bdt, status, partner_application_id, diagnosis_notes, created_at'
    )
    .order('created_at', { ascending: false })
    .limit(100);

  if (!staff.isAdmin) {
    repairQuery = repairQuery.eq('assigned_technician_id', staff.userId);
  }

  const { data, error } = await repairQuery;

  if (error) {
    // Gracefully detect unapplied additive migration 0009 (42P01 / PGRST205).
    const missingTable =
      error.code === '42P01' ||
      error.code === 'PGRST205' ||
      /repair_jobs/i.test(error.message);
    return {
      migrationReady: !missingTable,
      rows: [],
      error: missingTable
        ? 'Migration 0009_phase12_13_extensions.sql has not been applied to this database yet.'
        : error.message,
      approvedPartners,
    };
  }

  return {
    migrationReady: true,
    error: null,
    approvedPartners,
    rows: (data ?? []).map((r) => ({
      id: String(r.id),
      referenceCode: String(r.reference_code ?? ''),
      deviceSummary: String(r.device_summary ?? ''),
      issueDescription: String(r.issue_description ?? ''),
      contactName: String(r.contact_name ?? ''),
      contactPhone: String(r.contact_phone ?? ''),
      estimatedCostBdt:
        r.estimated_cost_bdt !== null && r.estimated_cost_bdt !== undefined
          ? Number(r.estimated_cost_bdt)
          : null,
      finalCostBdt:
        r.final_cost_bdt !== null && r.final_cost_bdt !== undefined
          ? Number(r.final_cost_bdt)
          : null,
      status: String(r.status ?? 'intake'),
      partnerApplicationId: r.partner_application_id ? String(r.partner_application_id) : null,
      diagnosisNotes: String(r.diagnosis_notes ?? ''),
      createdAt: String(r.created_at ?? ''),
    })),
  };
}
