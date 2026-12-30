import { createServerSupabaseClient } from '@/lib/supabase/server';
import { createAdminSupabaseClient } from '@/lib/supabase/admin';
import { isSupabaseConfigured, isServiceRoleConfigured } from '@/lib/supabase/config';
import { sanitizePostgrestSearch } from '@/lib/supabase/search';
import {
  computeInspectionSummary,
  filterAndSortInspections,
  normalizeInspectionFilters,
  type InspectionFilterParams,
  type InspectionQueueRow,
  type InspectionQueueSummary,
} from './inspections';
import type { BuybackListRow, BuybackStatus, ConditionGrade, TestStatus } from '@/types/domain';

export type { BuybackListRow };

function unwrapOne<T>(value: T | T[] | null | undefined): T | null {
  if (!value) return null;
  return Array.isArray(value) ? (value[0] ?? null) : value;
}

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface BuybackFormOptions {
  configured: boolean;
  categories: { id: string; name: string; slug: string; description: string }[];
  brands: { id: string; name: string; slug: string }[];
  models: { id: string; brandId: string; categoryId: string; name: string }[];
  savedAddresses: {
    id: string;
    label: string;
    recipientName: string;
    phone: string;
    formatted: string;
  }[];
  profileDefaults: {
    fullName: string;
    phone: string;
    email: string;
  };
}

export async function getBuybackFormOptions(userId: string | null): Promise<BuybackFormOptions> {
  if (!isSupabaseConfigured()) {
    return {
      configured: false,
      categories: [],
      brands: [],
      models: [],
      savedAddresses: [],
      profileDefaults: { fullName: '', phone: '', email: '' },
    };
  }

  const supabase = await createServerSupabaseClient();
  const [catRes, brandRes, modelRes] = await Promise.all([
    supabase
      .from('device_categories')
      .select('id, name, slug, description')
      .eq('is_active', true)
      .order('sort_order', { ascending: true }),
    supabase
      .from('brands')
      .select('id, name, slug')
      .eq('is_active', true)
      .order('name', { ascending: true }),
    supabase.from('device_models').select('id, brand_id, category_id, name').order('name'),
  ]);

  let savedAddresses: BuybackFormOptions['savedAddresses'] = [];
  let profileDefaults = { fullName: '', phone: '', email: '' };

  if (userId) {
    const [addrRes, profRes] = await Promise.all([
      supabase
        .from('addresses')
        .select('id, label, recipient_name, phone, street_address, area, district, division, postal_code')
        .eq('user_id', userId)
        .order('is_default', { ascending: false }),
      supabase.from('profiles').select('full_name, phone, email').eq('id', userId).maybeSingle(),
    ]);
    savedAddresses = (addrRes.data ?? []).map((a) => ({
      id: a.id,
      label: a.label,
      recipientName: a.recipient_name,
      phone: a.phone,
      formatted: `${a.street_address}, ${a.area}, ${a.district}, ${a.division}${a.postal_code ? ` - ${a.postal_code}` : ''}`,
    }));
    if (profRes.data) {
      profileDefaults = {
        fullName: profRes.data.full_name ?? '',
        phone: profRes.data.phone ?? '',
        email: profRes.data.email ?? '',
      };
    }
  }

  return {
    configured: true,
    categories: catRes.data ?? [],
    brands: brandRes.data ?? [],
    models: (modelRes.data ?? []).map((m) => ({
      id: m.id,
      brandId: m.brand_id,
      categoryId: m.category_id,
      name: m.name,
    })),
    savedAddresses,
    profileDefaults,
  };
}

export async function getCustomerBuybacks(userId: string): Promise<BuybackListRow[]> {
  if (!isSupabaseConfigured()) return [];
  const supabase = await createServerSupabaseClient();
  const { data } = await supabase
    .from('buyback_requests')
    .select(
      'id, reference_code, brand_name, model_name, condition_summary, expected_price_bdt, status, contact_name, contact_phone, powers_on, created_at, quotations(offered_amount_bdt, stage, status, created_at)'
    )
    .eq('user_id', userId)
    .order('created_at', { ascending: false });

  return (data ?? []).map((r) => {
    const quotes = (r.quotations ?? []) as {
      offered_amount_bdt: number | string;
      stage: string;
      status: string;
      created_at: string;
    }[];
    const latest = [...quotes].sort((a, b) => b.created_at.localeCompare(a.created_at))[0];
    return {
      id: r.id,
      referenceCode: r.reference_code,
      brandName: r.brand_name,
      modelName: r.model_name,
      conditionSummary: r.condition_summary,
      expectedPriceBdt: r.expected_price_bdt !== null ? Number(r.expected_price_bdt) : null,
      status: r.status as BuybackStatus,
      contactName: r.contact_name,
      contactPhone: r.contact_phone,
      powersOn: Boolean(r.powers_on),
      createdAt: r.created_at,
      latestOfferBdt: latest ? Number(latest.offered_amount_bdt) : null,
      latestOfferStage: latest?.stage ?? null,
      latestOfferStatus: latest?.status ?? null,
    };
  });
}

export async function getCustomerNotifications(userId: string) {
  if (!isSupabaseConfigured()) return [];
  const supabase = await createServerSupabaseClient();
  const { data } = await supabase
    .from('notifications')
    .select('id, title, body, event_type, entity_type, entity_id, is_read, created_at')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(30);
  return data ?? [];
}

export interface TrackingViewData {
  id: string;
  referenceCode: string;
  brandName: string;
  modelName: string;
  categoryName: string;
  approximateAge: string | null;
  conditionSummary: string;
  faultDescription: string;
  powersOn: boolean;
  missingParts: string | null;
  expectedPriceBdt: number | null;
  pickupPreference: string;
  contactName?: string;
  contactPhone?: string;
  contactEmail?: string | null;
  collectionAddress?: string;
  status: BuybackStatus;
  createdAt: string;
  updatedAt: string;
  isOwner: boolean;
  images: { id: string; url: string; caption: string | null }[];
  history: {
    id: string;
    fromStatus: BuybackStatus | null;
    toStatus: BuybackStatus;
    note: string;
    createdAt: string;
  }[];
  quotations: {
    id: string;
    stage: 'initial' | 'final';
    offeredAmountBdt: number;
    quotationNotes: string;
    changeExplanation: string | null;
    inspectionSummary: string | null;
    shippingResponsibility: string;
    validUntil: string | null;
    status: string;
    createdAt: string;
    decision: { decision: 'accepted' | 'rejected'; rejectionReason: string | null; decidedAt: string } | null;
  }[];
  hasInspection: boolean;
  hasReceipt: boolean;
}

/**
 * Strictly RLS-scoped: returns null if the RPB code does not exist OR belongs to another user.
 * Prevents enumeration/privacy leaks by guessing RPB reference numbers.
 */
export async function getBuybackTrackingByRef(
  referenceCode: string,
  userId: string
): Promise<TrackingViewData | null> {
  const normalized = referenceCode.trim().toUpperCase();
  if (!normalized || !isSupabaseConfigured()) return null;

  const supabase = await createServerSupabaseClient();
  const { data: req } = await supabase
    .from('buyback_requests')
    .select(
      'id, reference_code, user_id, brand_name, model_name, approximate_age, condition_summary, fault_description, powers_on, missing_parts, expected_price_bdt, pickup_preference, contact_name, contact_phone, contact_email, collection_address, status, created_at, updated_at, device_categories(name)'
    )
    .eq('reference_code', normalized)
    .maybeSingle();

  if (!req) return null;

  const [imagesRes, historyRes, quotesRes, decisionsRes] = await Promise.all([
    supabase
      .from('buyback_request_images')
      .select('id, storage_path, caption')
      .eq('buyback_request_id', req.id)
      .order('sort_order', { ascending: true }),
    supabase
      .from('buyback_status_history')
      .select('id, from_status, to_status, note, created_at')
      .eq('buyback_request_id', req.id)
      .order('created_at', { ascending: false }),
    supabase
      .from('quotations')
      .select(
        'id, stage, offered_amount_bdt, quotation_notes, change_explanation, inspection_summary, shipping_responsibility, valid_until, status, created_at'
      )
      .eq('buyback_request_id', req.id)
      .order('created_at', { ascending: false }),
    supabase
      .from('quotation_decisions')
      .select('quotation_id, decision, rejection_reason, decided_at')
      .eq('buyback_request_id', req.id),
  ]);

  // Generate short-lived signed URLs for private buyback-photos
  const signedImages: TrackingViewData['images'] = [];
  for (const img of imagesRes.data ?? []) {
    const { data: signed } = await supabase.storage
      .from('buyback-photos')
      .createSignedUrl(img.storage_path, 3600);
    if (signed?.signedUrl) {
      signedImages.push({ id: img.id, url: signed.signedUrl, caption: img.caption });
    }
  }

  const decisionMap = new Map(
    (decisionsRes.data ?? []).map((d) => [
      d.quotation_id,
      {
        decision: d.decision as 'accepted' | 'rejected',
        rejectionReason: d.rejection_reason,
        decidedAt: d.decided_at,
      },
    ])
  );

  // Use admin client strictly for boolean existence flags (no sensitive inspection fields exposed!)
  let hasInspection = false;
  let hasReceipt = false;
  if (isServiceRoleConfigured()) {
    const admin = createAdminSupabaseClient();
    const [insp, rec] = await Promise.all([
      admin
        .from('device_inspections')
        .select('id', { count: 'exact', head: true })
        .eq('buyback_request_id', req.id),
      admin
        .from('device_receipts')
        .select('id', { count: 'exact', head: true })
        .eq('buyback_request_id', req.id),
    ]);
    hasInspection = (insp.count ?? 0) > 0;
    hasReceipt = (rec.count ?? 0) > 0;
  }

  const cat = Array.isArray(req.device_categories)
    ? req.device_categories[0]
    : req.device_categories;

  return {
    id: req.id,
    referenceCode: req.reference_code,
    brandName: req.brand_name,
    modelName: req.model_name,
    categoryName: (cat as { name?: string } | null)?.name ?? 'Electronics',
    approximateAge: req.approximate_age,
    conditionSummary: req.condition_summary,
    faultDescription: req.fault_description,
    powersOn: Boolean(req.powers_on),
    missingParts: req.missing_parts,
    expectedPriceBdt: req.expected_price_bdt !== null ? Number(req.expected_price_bdt) : null,
    pickupPreference: req.pickup_preference,
    contactName: req.user_id === userId ? req.contact_name : undefined,
    contactPhone: req.user_id === userId ? req.contact_phone : undefined,
    contactEmail: req.user_id === userId ? req.contact_email : undefined,
    collectionAddress: req.user_id === userId ? req.collection_address : undefined,
    status: req.status as BuybackStatus,
    createdAt: req.created_at,
    updatedAt: req.updated_at,
    isOwner: req.user_id === userId,
    images: signedImages,
    history: (historyRes.data ?? []).map((h) => ({
      id: h.id,
      fromStatus: h.from_status as BuybackStatus | null,
      toStatus: h.to_status as BuybackStatus,
      note: h.note,
      createdAt: h.created_at,
    })),
    quotations: (quotesRes.data ?? []).map((q) => ({
      id: q.id,
      stage: q.stage as 'initial' | 'final',
      offeredAmountBdt: Number(q.offered_amount_bdt),
      quotationNotes: q.quotation_notes,
      changeExplanation: q.change_explanation,
      inspectionSummary: q.inspection_summary,
      shippingResponsibility: q.shipping_responsibility,
      validUntil: q.valid_until,
      status: q.status,
      createdAt: q.created_at,
      decision: decisionMap.get(q.id) ?? null,
    })),
    hasInspection,
    hasReceipt,
  };
}

export async function getAdminBuybacks(filters: {
  q?: string;
  status?: string;
}): Promise<BuybackListRow[]> {
  if (!isSupabaseConfigured()) return [];
  const supabase = await createServerSupabaseClient();

  let query = supabase
    .from('buyback_requests')
    .select(
      'id, reference_code, brand_name, model_name, condition_summary, expected_price_bdt, status, contact_name, contact_phone, powers_on, created_at, quotations(offered_amount_bdt, stage, status, created_at)'
    )
    .order('created_at', { ascending: false })
    .limit(100);

  if (filters.status) {
    query = query.eq('status', filters.status);
  }
  if (filters.q) {
    const safe = sanitizePostgrestSearch(filters.q);
    if (safe) {
      query = query.or(
        `reference_code.ilike.%${safe}%,model_name.ilike.%${safe}%,brand_name.ilike.%${safe}%,contact_name.ilike.%${safe}%,contact_phone.ilike.%${safe}%`
      );
    }
  }

  const { data } = await query;
  return (data ?? []).map((r) => {
    const quotes = (r.quotations ?? []) as {
      offered_amount_bdt: number | string;
      stage: string;
      status: string;
      created_at: string;
    }[];
    const latest = [...quotes].sort((a, b) => b.created_at.localeCompare(a.created_at))[0];
    return {
      id: r.id,
      referenceCode: r.reference_code,
      brandName: r.brand_name,
      modelName: r.model_name,
      conditionSummary: r.condition_summary,
      expectedPriceBdt: r.expected_price_bdt !== null ? Number(r.expected_price_bdt) : null,
      status: r.status as BuybackStatus,
      contactName: r.contact_name,
      contactPhone: r.contact_phone,
      powersOn: Boolean(r.powers_on),
      createdAt: r.created_at,
      latestOfferBdt: latest ? Number(latest.offered_amount_bdt) : null,
      latestOfferStage: latest?.stage ?? null,
      latestOfferStatus: latest?.status ?? null,
    };
  });
}

export interface AdminBuybackDetail {
  request: {
    id: string;
    referenceCode: string;
    userId: string | null;
    categoryName: string;
    brandName: string;
    modelName: string;
    approximateAge: string | null;
    conditionSummary: string;
    faultDescription: string;
    powersOn: boolean;
    missingParts: string | null;
    expectedPriceBdt: number | null;
    pickupPreference: 'pickup' | 'dropoff' | 'courier';
    contactName: string;
    contactPhone: string;
    contactEmail: string | null;
    collectionAddress: string;
    ownershipConfirmed: boolean;
    policyAccepted: boolean;
    dataWipeAcknowledged: boolean;
    status: BuybackStatus;
    createdAt: string;
  };
  images: { id: string; url: string; storagePath: string; caption: string | null }[];
  history: {
    id: string;
    fromStatus: BuybackStatus | null;
    toStatus: BuybackStatus;
    note: string;
    createdAt: string;
  }[];
  receipt: {
    id: string;
    receiptMethod: 'pickup' | 'dropoff' | 'courier';
    courierOrCollector: string | null;
    trackingReference: string | null;
    packageCondition: string;
    notes: string;
    receivedAt: string;
  } | null;
  inspection: {
    id: string;
    receivedCondition: string;
    physicalDamage: string;
    powerStatus: string;
    functionalTestResults: string;
    missingComponents: string;
    restrictedDeviceIdentifier: string | null;
    ownershipVerified: boolean;
    ownershipVerificationNotes: string;
    batterySafetyOk: boolean;
    estimatedSalvageNotes: string;
    inspectionNotes: string;
    inspectedAt: string;
    evidenceFiles: { path: string; url: string; fileName: string; isPdf: boolean }[];
  } | null;
  quotations: {
    id: string;
    stage: 'initial' | 'final';
    offeredAmountBdt: number;
    quotationNotes: string;
    changeExplanation: string | null;
    inspectionSummary: string | null;
    shippingResponsibility: string;
    validUntil: string | null;
    status: string;
    createdAt: string;
    decision: { decision: string; rejectionReason: string | null; decidedAt: string } | null;
  }[];
  recovery: {
    id: string;
    acquisitionCostBdt: number;
    recoveryLaborCostBdt: number;
    purchaseVerified: boolean;
    notes: string;
    recoveryDate: string;
    components: {
      id: string;
      componentName: string;
      quantity: number;
      conditionGrade: ConditionGrade;
      testStatus: TestStatus;
      testNotes: string;
      allocatedCostBdt: number;
      addedToInventory: boolean;
    }[];
  } | null;
  productCategories: { id: string; name: string }[];
}

export interface AdminInspectionsData {
  configured: boolean;
  error: string | null;
  rows: InspectionQueueRow[];
  awaitingRows: InspectionQueueRow[];
  inspectingRows: InspectionQueueRow[];
  summary: InspectionQueueSummary;
  categories: { id: string; name: string }[];
  filters: InspectionFilterParams;
}

export async function getAdminInspections(rawFilters: {
  q?: string;
  stage?: string;
  category?: string;
  method?: string;
  sort?: string;
}): Promise<AdminInspectionsData> {
  const filters = normalizeInspectionFilters(rawFilters);
  const emptySummary: InspectionQueueSummary = {
    totalActive: 0,
    awaitingInspection: 0,
    currentlyInspecting: 0,
    readyForFinalOffer: 0,
    flaggedCount: 0,
  };

  if (!isSupabaseConfigured()) {
    return {
      configured: false,
      error: null,
      rows: [],
      awaitingRows: [],
      inspectingRows: [],
      summary: emptySummary,
      categories: [],
      filters,
    };
  }

  const supabase = await createServerSupabaseClient();
  const [reqRes, catRes] = await Promise.all([
    supabase
      .from('buyback_requests')
      .select(
        'id, reference_code, category_id, brand_name, model_name, condition_summary, fault_description, powers_on, pickup_preference, expected_price_bdt, status, contact_name, contact_phone, created_at, updated_at, device_categories(name), device_receipts(received_at, receipt_method, package_condition, tracking_reference), device_inspections(id, inspected_at, received_condition, power_status, ownership_verified, battery_safety_ok, restricted_device_identifier)'
      )
      .in('status', ['received', 'inspecting'])
      .order('created_at', { ascending: true })
      .limit(200),
    supabase
      .from('device_categories')
      .select('id, name')
      .eq('is_active', true)
      .order('sort_order', { ascending: true }),
  ]);

  if (reqRes.error) {
    return {
      configured: true,
      error: reqRes.error.message || 'Could not load the inspection queue.',
      rows: [],
      awaitingRows: [],
      inspectingRows: [],
      summary: emptySummary,
      categories: catRes.data ?? [],
      filters,
    };
  }

  const allRows: InspectionQueueRow[] = (reqRes.data ?? []).map((r) => {
    const category = unwrapOne(
      r.device_categories as { name?: string } | { name?: string }[] | null
    );
    const receipt = unwrapOne(
      r.device_receipts as
        | {
            received_at: string;
            receipt_method: 'pickup' | 'dropoff' | 'courier';
            package_condition: string;
            tracking_reference: string | null;
          }
        | {
            received_at: string;
            receipt_method: 'pickup' | 'dropoff' | 'courier';
            package_condition: string;
            tracking_reference: string | null;
          }[]
        | null
    );
    const insp = unwrapOne(
      r.device_inspections as
        | {
            id: string;
            inspected_at: string;
            received_condition: string;
            power_status: string;
            ownership_verified: boolean;
            battery_safety_ok: boolean;
            restricted_device_identifier: string | null;
          }
        | {
            id: string;
            inspected_at: string;
            received_condition: string;
            power_status: string;
            ownership_verified: boolean;
            battery_safety_ok: boolean;
            restricted_device_identifier: string | null;
          }[]
        | null
    );

    const status = r.status as 'received' | 'inspecting';
    const inspection = insp
      ? {
          id: insp.id,
          inspectedAt: insp.inspected_at,
          receivedCondition: insp.received_condition,
          powerStatus: insp.power_status,
          ownershipVerified: Boolean(insp.ownership_verified),
          batterySafetyOk: Boolean(insp.battery_safety_ok),
          hasRestrictedIdentifier: Boolean(insp.restricted_device_identifier),
        }
      : null;

    const readyForFinalOffer = status === 'inspecting' && inspection !== null;
    const isFlagged =
      inspection !== null && (!inspection.ownershipVerified || !inspection.batterySafetyOk);

    return {
      id: r.id,
      referenceCode: r.reference_code,
      categoryId: r.category_id,
      categoryName: category?.name ?? 'Electronics',
      brandName: r.brand_name,
      modelName: r.model_name,
      conditionSummary: r.condition_summary,
      faultDescription: r.fault_description,
      powersOn: Boolean(r.powers_on),
      pickupPreference: r.pickup_preference as 'pickup' | 'dropoff' | 'courier',
      expectedPriceBdt: r.expected_price_bdt !== null ? Number(r.expected_price_bdt) : null,
      status,
      contactName: r.contact_name,
      contactPhone: r.contact_phone,
      createdAt: r.created_at,
      updatedAt: r.updated_at,
      receivedAt: receipt?.received_at ?? null,
      receiptMethod: receipt?.receipt_method ?? null,
      packageCondition: receipt?.package_condition ?? null,
      trackingReference: receipt?.tracking_reference ?? null,
      inspection,
      readyForFinalOffer,
      isFlagged,
    };
  });

  const summary = computeInspectionSummary(allRows);
  const rows = filterAndSortInspections(allRows, filters);

  return {
    configured: true,
    error: catRes.error ? catRes.error.message : null,
    rows,
    awaitingRows: rows.filter((row) => row.status === 'received'),
    inspectingRows: rows.filter((row) => row.status === 'inspecting'),
    summary,
    categories: catRes.data ?? [],
    filters,
  };
}

export async function getAdminBuybackDetail(id: string): Promise<AdminBuybackDetail | null> {
  if (!isSupabaseConfigured() || !UUID_REGEX.test(id)) return null;
  const supabase = await createServerSupabaseClient();

  const { data: req } = await supabase
    .from('buyback_requests')
    .select(
      'id, reference_code, user_id, brand_name, model_name, approximate_age, condition_summary, fault_description, powers_on, missing_parts, expected_price_bdt, pickup_preference, contact_name, contact_phone, contact_email, collection_address, ownership_confirmed, policy_accepted, data_wipe_acknowledged, status, created_at, device_categories(name)'
    )
    .eq('id', id)
    .maybeSingle();

  if (!req) return null;

  const [imagesRes, historyRes, receiptRes, inspRes, quotesRes, decisionsRes, recRes, prodCatsRes] =
    await Promise.all([
      supabase
        .from('buyback_request_images')
        .select('id, storage_path, caption')
        .eq('buyback_request_id', id)
        .order('sort_order', { ascending: true }),
      supabase
        .from('buyback_status_history')
        .select('id, from_status, to_status, note, created_at')
        .eq('buyback_request_id', id)
        .order('created_at', { ascending: false }),
      supabase.from('device_receipts').select('*').eq('buyback_request_id', id).maybeSingle(),
      supabase.from('device_inspections').select('*').eq('buyback_request_id', id).maybeSingle(),
      supabase
        .from('quotations')
        .select('*')
        .eq('buyback_request_id', id)
        .order('created_at', { ascending: false }),
      supabase
        .from('quotation_decisions')
        .select('quotation_id, decision, rejection_reason, decided_at')
        .eq('buyback_request_id', id),
      supabase.from('recovery_records').select('*').eq('buyback_request_id', id).maybeSingle(),
      supabase.from('product_categories').select('id, name').eq('is_active', true).order('name'),
    ]);

  const images: AdminBuybackDetail['images'] = [];
  for (const img of imagesRes.data ?? []) {
    const { data: signed } = await supabase.storage
      .from('buyback-photos')
      .createSignedUrl(img.storage_path, 3600);
    images.push({
      id: img.id,
      storagePath: img.storage_path,
      url: signed?.signedUrl ?? '',
      caption: img.caption,
    });
  }

  const evidenceFiles: { path: string; url: string; fileName: string; isPdf: boolean }[] = [];
  if (inspRes.data && Array.isArray(inspRes.data.evidence_paths)) {
    const rawPaths = (inspRes.data.evidence_paths as unknown[]).filter(
      (p): p is string => typeof p === 'string' && p.length > 0
    );
    for (const p of rawPaths) {
      // Short-lived 15-minute signed URLs strictly for staff-only inspection evidence
      const { data: signed } = await supabase.storage
        .from('inspection-evidence')
        .createSignedUrl(p, 900);
      const parts = p.split('/');
      const fileName = parts[parts.length - 1] ?? p;
      evidenceFiles.push({
        path: p,
        url: signed?.signedUrl ?? '',
        fileName,
        isPdf: p.toLowerCase().endsWith('.pdf'),
      });
    }
  }

  let recovery: AdminBuybackDetail['recovery'] = null;
  if (recRes.data) {
    const { data: comps } = await supabase
      .from('recovered_components')
      .select('*')
      .eq('recovery_record_id', recRes.data.id)
      .order('created_at', { ascending: false });
    recovery = {
      id: recRes.data.id,
      acquisitionCostBdt: Number(recRes.data.acquisition_cost_bdt),
      recoveryLaborCostBdt: Number(recRes.data.recovery_labor_cost_bdt),
      purchaseVerified: Boolean(recRes.data.purchase_verified),
      notes: recRes.data.notes ?? '',
      recoveryDate: recRes.data.recovery_date,
      components: (comps ?? []).map((c) => ({
        id: c.id,
        componentName: c.component_name,
        quantity: c.quantity,
        conditionGrade: c.condition_grade as ConditionGrade,
        testStatus: c.test_status as TestStatus,
        testNotes: c.test_notes ?? '',
        allocatedCostBdt: Number(c.allocated_cost_bdt),
        addedToInventory: Boolean(c.added_to_inventory),
      })),
    };
  }

  const decisionMap = new Map(
    (decisionsRes.data ?? []).map((d) => [
      d.quotation_id,
      {
        decision: d.decision,
        rejectionReason: d.rejection_reason,
        decidedAt: d.decided_at,
      },
    ])
  );

  const cat = Array.isArray(req.device_categories)
    ? req.device_categories[0]
    : req.device_categories;

  return {
    request: {
      id: req.id,
      referenceCode: req.reference_code,
      userId: req.user_id,
      categoryName: (cat as { name?: string } | null)?.name ?? 'Electronics',
      brandName: req.brand_name,
      modelName: req.model_name,
      approximateAge: req.approximate_age,
      conditionSummary: req.condition_summary,
      faultDescription: req.fault_description,
      powersOn: Boolean(req.powers_on),
      missingParts: req.missing_parts,
      expectedPriceBdt: req.expected_price_bdt !== null ? Number(req.expected_price_bdt) : null,
      pickupPreference: req.pickup_preference as 'pickup' | 'dropoff' | 'courier',
      contactName: req.contact_name,
      contactPhone: req.contact_phone,
      contactEmail: req.contact_email,
      collectionAddress: req.collection_address,
      ownershipConfirmed: Boolean(req.ownership_confirmed),
      policyAccepted: Boolean(req.policy_accepted),
      dataWipeAcknowledged: Boolean(req.data_wipe_acknowledged),
      status: req.status as BuybackStatus,
      createdAt: req.created_at,
    },
    images,
    history: (historyRes.data ?? []).map((h) => ({
      id: h.id,
      fromStatus: h.from_status as BuybackStatus | null,
      toStatus: h.to_status as BuybackStatus,
      note: h.note,
      createdAt: h.created_at,
    })),
    receipt: receiptRes.data
      ? {
          id: receiptRes.data.id,
          receiptMethod: receiptRes.data.receipt_method as 'pickup' | 'dropoff' | 'courier',
          courierOrCollector: receiptRes.data.courier_or_collector,
          trackingReference: receiptRes.data.tracking_reference,
          packageCondition: receiptRes.data.package_condition,
          notes: receiptRes.data.notes ?? '',
          receivedAt: receiptRes.data.received_at,
        }
      : null,
    inspection: inspRes.data
      ? {
          id: inspRes.data.id,
          receivedCondition: inspRes.data.received_condition,
          physicalDamage: inspRes.data.physical_damage ?? '',
          powerStatus: inspRes.data.power_status,
          functionalTestResults: inspRes.data.functional_test_results ?? '',
          missingComponents: inspRes.data.missing_components ?? '',
          restrictedDeviceIdentifier: inspRes.data.restricted_device_identifier,
          ownershipVerified: Boolean(inspRes.data.ownership_verified),
          ownershipVerificationNotes: inspRes.data.ownership_verification_notes ?? '',
          batterySafetyOk: Boolean(inspRes.data.battery_safety_ok),
          estimatedSalvageNotes: inspRes.data.estimated_salvage_notes ?? '',
          inspectionNotes: inspRes.data.inspection_notes ?? '',
          inspectedAt: inspRes.data.inspected_at,
          evidenceFiles,
        }
      : null,
    quotations: (quotesRes.data ?? []).map((q) => ({
      id: q.id,
      stage: q.stage as 'initial' | 'final',
      offeredAmountBdt: Number(q.offered_amount_bdt),
      quotationNotes: q.quotation_notes ?? '',
      changeExplanation: q.change_explanation,
      inspectionSummary: q.inspection_summary,
      shippingResponsibility: q.shipping_responsibility,
      validUntil: q.valid_until,
      status: q.status,
      createdAt: q.created_at,
      decision: decisionMap.get(q.id) ?? null,
    })),
    recovery,
    productCategories: prodCatsRes.data ?? [],
  };
}
