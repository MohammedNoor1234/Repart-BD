import { unstable_noStore as noStore } from 'next/cache';
import { getVerifiedStaffContext } from '@/lib/auth/staff';
import { createAdminSupabaseClient } from '@/lib/supabase/admin';
import { isServiceRoleConfigured, isSupabaseConfigured } from '@/lib/supabase/config';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { sanitizePostgrestSearch } from '@/lib/supabase/search';
import {
  CUSTOMER_REPAIR_COLUMNS_0009,
  CUSTOMER_REPAIR_COLUMNS_0012,
  isMissing0012RepairSchemaError,
  isMissingRepairTableError,
  parseLegacyRepairIssue,
  REPAIR_STATUSES,
  type RepairServiceMethod,
} from './validation';

export interface RepairHistoryEntry {
  id: string;
  fromStatus: string | null;
  toStatus: string;
  note: string;
  isCustomerVisible: boolean;
  changedByName: string;
  createdAt: string;
}

export interface RepairPhotoItem {
  id: string;
  storagePath: string;
  signedUrl: string | null;
  createdAt: string;
}

/**
 * Customer-safe booking view — intentionally NEVER contains `diagnosisNotes`.
 */
export interface CustomerRepairBooking {
  id: string;
  referenceCode: string;
  userId: string | null;
  deviceCategory: string | null;
  brandName: string | null;
  modelName: string | null;
  deviceSummary: string;
  issueDescription: string;
  serviceMethod: RepairServiceMethod | null;
  preferredDate: string | null;
  estimatedCostBdt: number | null;
  finalCostBdt: number | null;
  status: string;
  customerNotes: string;
  workPerformed: string;
  partsUsed: string;
  createdAt: string;
  updatedAt: string;
  history: RepairHistoryEntry[];
  photos: RepairPhotoItem[];
}

export interface AdminRepairBooking extends CustomerRepairBooking {
  contactName: string;
  contactPhone: string;
  contactWhatsapp: string | null;
  assignedTechnicianId: string | null;
  assignedTechnicianName: string | null;
  partnerApplicationId: string | null;
  diagnosisNotes: string;
}

export interface AssignableTechnician {
  id: string;
  name: string;
  email: string;
  roles: string[];
}

export interface AdminRepairsListResult {
  configured: boolean;
  migrationReady: boolean;
  enhancedSchemaReady: boolean;
  isAdmin: boolean;
  currentStaffId: string | null;
  rows: AdminRepairBooking[];
  technicians: AssignableTechnician[];
  approvedPartners: { id: string; businessName: string; location: string }[];
  error: string | null;
}

export interface CustomerRepairsListResult {
  configured: boolean;
  migrationReady: boolean;
  enhancedSchemaReady: boolean;
  rows: CustomerRepairBooking[];
  error: string | null;
}

function mapCustomerRow(
  r: Record<string, unknown>,
  enhanced: boolean
): CustomerRepairBooking {
  const rawIssue = String(r.issue_description ?? '');
  const meta = parseLegacyRepairIssue(rawIssue);
  return {
    id: String(r.id),
    referenceCode: String(r.reference_code ?? ''),
    userId: r.user_id ? String(r.user_id) : null,
    deviceCategory: enhanced ? (String(r.device_category ?? '') || meta.category) : meta.category,
    brandName: enhanced ? (String(r.brand_name ?? '') || meta.brand) : meta.brand,
    modelName: enhanced ? (String(r.model_name ?? '') || meta.model) : meta.model,
    deviceSummary: String(r.device_summary ?? ''),
    issueDescription: meta.cleanIssue,
    serviceMethod: enhanced
      ? ((r.service_method as RepairServiceMethod | null) ?? meta.serviceMethod)
      : meta.serviceMethod,
    preferredDate: enhanced
      ? (r.preferred_date ? String(r.preferred_date) : meta.preferredDate)
      : meta.preferredDate,
    estimatedCostBdt:
      r.estimated_cost_bdt !== null && r.estimated_cost_bdt !== undefined
        ? Number(r.estimated_cost_bdt)
        : null,
    finalCostBdt:
      r.final_cost_bdt !== null && r.final_cost_bdt !== undefined
        ? Number(r.final_cost_bdt)
        : null,
    status: String(r.status ?? 'intake'),
    customerNotes: String(r.customer_notes ?? ''),
    workPerformed: enhanced ? String(r.work_performed ?? '') : '',
    partsUsed: enhanced ? String(r.parts_used ?? '') : '',
    createdAt: String(r.created_at ?? ''),
    updatedAt: String(r.updated_at ?? r.created_at ?? ''),
    history: [],
    photos: [],
  };
}

function mapAdminRow(
  r: Record<string, unknown>,
  enhanced: boolean,
  techNameMap: Map<string, string>
): AdminRepairBooking {
  const base = mapCustomerRow(r, enhanced);
  const rawIssue = String(r.issue_description ?? '');
  const meta = parseLegacyRepairIssue(rawIssue);
  const techId = r.assigned_technician_id ? String(r.assigned_technician_id) : null;
  return {
    ...base,
    contactName: String(r.contact_name ?? ''),
    contactPhone: String(r.contact_phone ?? ''),
    contactWhatsapp: enhanced
      ? (r.contact_whatsapp ? String(r.contact_whatsapp) : meta.whatsapp)
      : meta.whatsapp,
    assignedTechnicianId: techId,
    assignedTechnicianName: techId ? (techNameMap.get(techId) ?? 'Assigned Staff') : null,
    partnerApplicationId: r.partner_application_id ? String(r.partner_application_id) : null,
    diagnosisNotes: String(r.diagnosis_notes ?? ''),
  };
}

async function loadRepairHistoryAndPhotos(
  repairJobId: string,
  includeInternalHistory: boolean
): Promise<{ history: RepairHistoryEntry[]; photos: RepairPhotoItem[] }> {
  if (!isServiceRoleConfigured()) {
    return { history: [], photos: [] };
  }
  const admin = createAdminSupabaseClient();

  let histQuery = admin
    .from('repair_status_history')
    .select('id, from_status, to_status, note, is_customer_visible, changed_by, created_at')
    .eq('repair_job_id', repairJobId)
    .order('created_at', { ascending: true });

  if (!includeInternalHistory) {
    histQuery = histQuery.eq('is_customer_visible', true);
  }

  const [histRes, photoRes] = await Promise.all([
    histQuery,
    admin
      .from('repair_photos')
      .select('id, storage_path, created_at')
      .eq('repair_job_id', repairJobId)
      .order('created_at', { ascending: true }),
  ]);

  let history: RepairHistoryEntry[] = [];
  if (!histRes.error && Array.isArray(histRes.data) && histRes.data.length > 0) {
    const actorIds = Array.from(
      new Set(histRes.data.map((h) => (h.changed_by ? String(h.changed_by) : '')).filter(Boolean))
    );
    const nameMap = new Map<string, string>();
    if (actorIds.length > 0) {
      const { data: profs } = await admin
        .from('profiles')
        .select('id, full_name, email')
        .in('id', actorIds);
      for (const p of profs ?? []) {
        nameMap.set(String(p.id), String(p.full_name || p.email || 'Staff'));
      }
    }
    history = histRes.data.map((h) => ({
      id: String(h.id),
      fromStatus: h.from_status ? String(h.from_status) : null,
      toStatus: String(h.to_status),
      note: String(h.note ?? ''),
      isCustomerVisible: Boolean(h.is_customer_visible),
      changedByName: h.changed_by ? (nameMap.get(String(h.changed_by)) ?? 'RePart BD Team') : 'System',
      createdAt: String(h.created_at),
    }));
  }

  let photos: RepairPhotoItem[] = [];
  if (!photoRes.error && Array.isArray(photoRes.data) && photoRes.data.length > 0) {
    photos = await Promise.all(
      photoRes.data.map(async (p) => {
        const storagePath = String(p.storage_path);
        const { data: signed } = await admin.storage
          .from('repair-photos')
          .createSignedUrl(storagePath, 300);
        return {
          id: String(p.id),
          storagePath,
          signedUrl: signed?.signedUrl ?? null,
          createdAt: String(p.created_at),
        };
      })
    );
  }

  return { history, photos };
}

async function loadStaffMaps(): Promise<{
  technicians: AssignableTechnician[];
  techNameMap: Map<string, string>;
  approvedPartners: { id: string; businessName: string; location: string }[];
}> {
  const techNameMap = new Map<string, string>();
  if (!isServiceRoleConfigured()) {
    return { technicians: [], techNameMap, approvedPartners: [] };
  }
  const admin = createAdminSupabaseClient();
  const [rolesRes, partnersRes] = await Promise.all([
    admin.from('user_roles').select('user_id, role').in('role', ['admin', 'technician']),
    admin
      .from('partner_applications')
      .select('id, business_name, location')
      .eq('status', 'approved')
      .order('business_name', { ascending: true }),
  ]);

  const roleMap = new Map<string, string[]>();
  for (const r of rolesRes.data ?? []) {
    const uid = String(r.user_id);
    roleMap.set(uid, [...(roleMap.get(uid) ?? []), String(r.role)]);
  }

  const userIds = Array.from(roleMap.keys());
  const technicians: AssignableTechnician[] = [];
  if (userIds.length > 0) {
    const { data: profs } = await admin
      .from('profiles')
      .select('id, full_name, email')
      .in('id', userIds);
    for (const p of profs ?? []) {
      const id = String(p.id);
      const name = String(p.full_name || p.email || 'Staff Member');
      techNameMap.set(id, name);
      technicians.push({
        id,
        name,
        email: String(p.email ?? ''),
        roles: roleMap.get(id) ?? [],
      });
    }
    technicians.sort((a, b) => a.name.localeCompare(b.name));
  }

  return {
    technicians,
    techNameMap,
    approvedPartners: (partnersRes.data ?? []).map((p) => ({
      id: String(p.id),
      businessName: String(p.business_name ?? ''),
      location: String(p.location ?? ''),
    })),
  };
}

/**
 * Fetches ONLY the signed-in customer's own repair bookings using the authenticated
 * Supabase client (never service_role) so PostgreSQL column grants guarantee
 * `diagnosis_notes` can never be returned.
 */
export async function getCustomerRepairBookings(
  userId: string
): Promise<CustomerRepairsListResult> {
  noStore();
  if (!isSupabaseConfigured()) {
    return { configured: false, migrationReady: false, enhancedSchemaReady: false, rows: [], error: null };
  }

  const supabase = await createServerSupabaseClient();
  let enhanced = true;
  let { data, error } = await supabase
    .from('repair_jobs')
    .select(CUSTOMER_REPAIR_COLUMNS_0012)
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(50);

  if (error && isMissing0012RepairSchemaError(error) && !isMissingRepairTableError(error)) {
    enhanced = false;
    const fallback = await supabase
      .from('repair_jobs')
      .select(CUSTOMER_REPAIR_COLUMNS_0009)
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(50);
    data = fallback.data as typeof data;
    error = fallback.error;
  }

  if (error) {
    if (isMissingRepairTableError(error)) {
      return {
        configured: true,
        migrationReady: false,
        enhancedSchemaReady: false,
        rows: [],
        error: 'Repair booking storage is not active on this database yet.',
      };
    }
    return {
      configured: true,
      migrationReady: true,
      enhancedSchemaReady: enhanced,
      rows: [],
      error: error.message,
    };
  }

  return {
    configured: true,
    migrationReady: true,
    enhancedSchemaReady: enhanced,
    error: null,
    rows: ((data as unknown as Record<string, unknown>[]) ?? []).map((r) =>
      mapCustomerRow(r, enhanced)
    ),
  };
}

export async function getCustomerRepairBookingById(
  userId: string,
  repairId: string
): Promise<{
  booking: CustomerRepairBooking | null;
  enhancedSchemaReady: boolean;
  error: string | null;
}> {
  noStore();
  if (!isSupabaseConfigured() || !/^[0-9a-f-]{36}$/i.test(repairId)) {
    return { booking: null, enhancedSchemaReady: false, error: null };
  }

  const supabase = await createServerSupabaseClient();
  let enhanced = true;
  let { data, error } = await supabase
    .from('repair_jobs')
    .select(CUSTOMER_REPAIR_COLUMNS_0012)
    .eq('id', repairId)
    .eq('user_id', userId)
    .maybeSingle();

  if (error && isMissing0012RepairSchemaError(error) && !isMissingRepairTableError(error)) {
    enhanced = false;
    const fallback = await supabase
      .from('repair_jobs')
      .select(CUSTOMER_REPAIR_COLUMNS_0009)
      .eq('id', repairId)
      .eq('user_id', userId)
      .maybeSingle();
    data = fallback.data as typeof data;
    error = fallback.error;
  }

  if (error || !data) {
    return {
      booking: null,
      enhancedSchemaReady: enhanced,
      error: error ? error.message : null,
    };
  }

  const booking = mapCustomerRow(data as unknown as Record<string, unknown>, enhanced);
  if (enhanced) {
    const extras = await loadRepairHistoryAndPhotos(booking.id, false);
    booking.history = extras.history;
    booking.photos = extras.photos;
  }

  return { booking, enhancedSchemaReady: enhanced, error: null };
}

/**
 * Staff repair bookings list:
 * - Admins view all bookings and can filter/search/assign technicians.
 * - Technicians view ONLY bookings where `assigned_technician_id === staff.userId`.
 */
export async function getAdminRepairBookings(filters: {
  q?: string;
  status?: string;
  dateFrom?: string;
  dateTo?: string;
}): Promise<AdminRepairsListResult> {
  noStore();
  if (!isSupabaseConfigured()) {
    return {
      configured: false,
      migrationReady: false,
      enhancedSchemaReady: false,
      isAdmin: false,
      currentStaffId: null,
      rows: [],
      technicians: [],
      approvedPartners: [],
      error: null,
    };
  }

  const staff = await getVerifiedStaffContext();
  if (!staff) {
    return {
      configured: true,
      migrationReady: false,
      enhancedSchemaReady: false,
      isAdmin: false,
      currentStaffId: null,
      rows: [],
      technicians: [],
      approvedPartners: [],
      error: 'Unauthorized: staff privileges required.',
    };
  }

  const { technicians, techNameMap, approvedPartners } = await loadStaffMaps();
  const db = isServiceRoleConfigured()
    ? createAdminSupabaseClient()
    : await createServerSupabaseClient();

  const buildQuery = (selectCols: string) => {
    let query = db
      .from('repair_jobs')
      .select(selectCols)
      .order('created_at', { ascending: false })
      .limit(150);

    // Critical RBAC: technicians strictly see ONLY bookings assigned to them.
    if (!staff.isAdmin) {
      query = query.eq('assigned_technician_id', staff.userId);
    }

    if (filters.status && REPAIR_STATUSES.includes(filters.status as (typeof REPAIR_STATUSES)[number])) {
      query = query.eq('status', filters.status);
    }
    if (filters.dateFrom && /^\d{4}-\d{2}-\d{2}$/.test(filters.dateFrom)) {
      query = query.gte('created_at', `${filters.dateFrom}T00:00:00.000Z`);
    }
    if (filters.dateTo && /^\d{4}-\d{2}-\d{2}$/.test(filters.dateTo)) {
      query = query.lte('created_at', `${filters.dateTo}T23:59:59.999Z`);
    }
    if (filters.q) {
      const safe = sanitizePostgrestSearch(filters.q, 60);
      if (safe) {
        query = query.or(
          `reference_code.ilike.%${safe}%,device_summary.ilike.%${safe}%,contact_name.ilike.%${safe}%,contact_phone.ilike.%${safe}%`
        );
      }
    }
    return query;
  };

  const cols0012 =
    'id, reference_code, user_id, device_category, brand_name, model_name, device_summary, issue_description, contact_name, contact_phone, contact_whatsapp, service_method, preferred_date, estimated_cost_bdt, final_cost_bdt, status, assigned_technician_id, partner_application_id, diagnosis_notes, customer_notes, work_performed, parts_used, created_at, updated_at';
  const cols0009 =
    'id, reference_code, user_id, device_summary, issue_description, contact_name, contact_phone, estimated_cost_bdt, final_cost_bdt, status, assigned_technician_id, partner_application_id, diagnosis_notes, customer_notes, created_at, updated_at';

  let enhanced = true;
  let { data, error } = await buildQuery(cols0012);

  if (error && isMissing0012RepairSchemaError(error) && !isMissingRepairTableError(error)) {
    enhanced = false;
    const fallback = await buildQuery(cols0009);
    data = fallback.data;
    error = fallback.error;
  }

  if (error) {
    if (isMissingRepairTableError(error)) {
      return {
        configured: true,
        migrationReady: false,
        enhancedSchemaReady: false,
        isAdmin: staff.isAdmin,
        currentStaffId: staff.userId,
        rows: [],
        technicians,
        approvedPartners,
        error: 'Migration 0009_phase12_13_extensions.sql has not been applied yet.',
      };
    }
    return {
      configured: true,
      migrationReady: true,
      enhancedSchemaReady: enhanced,
      isAdmin: staff.isAdmin,
      currentStaffId: staff.userId,
      rows: [],
      technicians,
      approvedPartners,
      error: error.message,
    };
  }

  return {
    configured: true,
    migrationReady: true,
    enhancedSchemaReady: enhanced,
    isAdmin: staff.isAdmin,
    currentStaffId: staff.userId,
    technicians: staff.isAdmin ? technicians : [],
    approvedPartners: staff.isAdmin ? approvedPartners : [],
    error: null,
    rows: ((data as unknown as Record<string, unknown>[]) ?? []).map((r) =>
      mapAdminRow(r, enhanced, techNameMap)
    ),
  };
}

export async function getAdminRepairBookingById(repairId: string): Promise<{
  booking: AdminRepairBooking | null;
  enhancedSchemaReady: boolean;
  isAdmin: boolean;
  technicians: AssignableTechnician[];
  approvedPartners: { id: string; businessName: string; location: string }[];
  error: string | null;
}> {
  noStore();
  const staff = await getVerifiedStaffContext();
  if (!staff || !isSupabaseConfigured() || !/^[0-9a-f-]{36}$/i.test(repairId)) {
    return {
      booking: null,
      enhancedSchemaReady: false,
      isAdmin: false,
      technicians: [],
      approvedPartners: [],
      error: staff ? null : 'Unauthorized',
    };
  }

  const { technicians, techNameMap, approvedPartners } = await loadStaffMaps();
  const db = isServiceRoleConfigured()
    ? createAdminSupabaseClient()
    : await createServerSupabaseClient();

  const cols0012 =
    'id, reference_code, user_id, device_category, brand_name, model_name, device_summary, issue_description, contact_name, contact_phone, contact_whatsapp, service_method, preferred_date, estimated_cost_bdt, final_cost_bdt, status, assigned_technician_id, partner_application_id, diagnosis_notes, customer_notes, work_performed, parts_used, created_at, updated_at';
  const cols0009 =
    'id, reference_code, user_id, device_summary, issue_description, contact_name, contact_phone, estimated_cost_bdt, final_cost_bdt, status, assigned_technician_id, partner_application_id, diagnosis_notes, customer_notes, created_at, updated_at';

  let enhanced = true;
  let { data, error } = await db
    .from('repair_jobs')
    .select(cols0012)
    .eq('id', repairId)
    .maybeSingle();

  if (error && isMissing0012RepairSchemaError(error) && !isMissingRepairTableError(error)) {
    enhanced = false;
    const fallback = await db
      .from('repair_jobs')
      .select(cols0009)
      .eq('id', repairId)
      .maybeSingle();
    data = fallback.data as typeof data;
    error = fallback.error;
  }

  if (error || !data) {
    return {
      booking: null,
      enhancedSchemaReady: enhanced,
      isAdmin: staff.isAdmin,
      technicians: staff.isAdmin ? technicians : [],
      approvedPartners: staff.isAdmin ? approvedPartners : [],
      error: error ? error.message : null,
    };
  }

  const booking = mapAdminRow(data as unknown as Record<string, unknown>, enhanced, techNameMap);

  // Critical RBAC: technicians cannot open unassigned or other technicians' bookings.
  if (!staff.isAdmin && booking.assignedTechnicianId !== staff.userId) {
    return {
      booking: null,
      enhancedSchemaReady: enhanced,
      isAdmin: false,
      technicians: [],
      approvedPartners: [],
      error: 'Unauthorized: this repair booking is not assigned to you.',
    };
  }

  if (enhanced) {
    const extras = await loadRepairHistoryAndPhotos(booking.id, true);
    booking.history = extras.history;
    booking.photos = extras.photos;
  }

  return {
    booking,
    enhancedSchemaReady: enhanced,
    isAdmin: staff.isAdmin,
    technicians: staff.isAdmin ? technicians : [],
    approvedPartners: staff.isAdmin ? approvedPartners : [],
    error: null,
  };
}
