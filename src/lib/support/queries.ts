import { unstable_noStore as noStore } from 'next/cache';
import { getVerifiedStaffContext } from '@/lib/auth/staff';
import { isServiceRoleConfigured, isSupabaseConfigured } from '@/lib/supabase/config';
import { createAdminSupabaseClient } from '@/lib/supabase/admin';
import { sanitizePostgrestSearch } from '@/lib/supabase/search';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import {
  CONTACT_STATUS_VALUES,
  PART_REQUEST_STATUS_VALUES,
  type ContactMessageStatus,
  type PartRequestStatus,
} from './validation';

/**
 * Customer-safe projection strictly omitting private `admin_notes`.
 */
export interface CustomerPartRequestRow {
  id: string;
  partName: string;
  categoryName: string;
  brandModel: string;
  specification: string;
  quantity: number;
  maxBudgetBdt: number | null;
  notes: string;
  status: PartRequestStatus;
  createdAt: string;
  updatedAt: string;
}

export interface AdminPartRequestRow extends CustomerPartRequestRow {
  userId: string | null;
  contactName: string;
  contactPhone: string;
  contactEmail: string | null;
  adminNotes: string;
}

export interface AdminContactMessageRow {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  subject: string;
  message: string;
  status: ContactMessageStatus;
  adminNotes: string;
  createdAt: string;
}

export async function getCustomerPartRequests(userId: string): Promise<{
  rows: CustomerPartRequestRow[];
  error: string | null;
}> {
  if (!isSupabaseConfigured()) return { rows: [], error: null };

  const supabase = await createServerSupabaseClient();
  // Explicit customer-safe column allowlist: never selects `admin_notes`.
  const { data, error } = await supabase
    .from('part_requests')
    .select(
      'id, part_name, category_name, brand_model, specification, quantity, max_budget_bdt, notes, status, created_at, updated_at'
    )
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(50);

  if (error || !Array.isArray(data)) {
    return { rows: [], error: error?.message ?? 'Could not load part requests.' };
  }

  return {
    rows: data.map((r) => ({
      id: String(r.id),
      partName: String(r.part_name ?? ''),
      categoryName: String(r.category_name ?? ''),
      brandModel: String(r.brand_model ?? ''),
      specification: String(r.specification ?? ''),
      quantity: Number(r.quantity ?? 1),
      maxBudgetBdt:
        r.max_budget_bdt !== null && r.max_budget_bdt !== undefined
          ? Number(r.max_budget_bdt)
          : null,
      notes: String(r.notes ?? ''),
      status: String(r.status ?? 'submitted') as PartRequestStatus,
      createdAt: String(r.created_at ?? ''),
      updatedAt: String(r.updated_at ?? ''),
    })),
    error: null,
  };
}

export async function getAdminContactMessages(filters: {
  q?: string;
  status?: string;
}): Promise<{ rows: AdminContactMessageRow[]; error: string | null; configured: boolean }> {
  noStore();
  if (!isSupabaseConfigured()) return { rows: [], error: null, configured: false };

  const staff = await getVerifiedStaffContext();
  if (!staff) {
    return { rows: [], error: 'Unauthorized: staff privileges required.', configured: true };
  }

  if (!isServiceRoleConfigured()) {
    return {
      rows: [],
      error: 'Server service-role configuration is required to view contact messages.',
      configured: true,
    };
  }

  // Staff verified above; service_role reads internal admin_notes revoked from
  // anon/authenticated in migration 0008 (matching migration 0005 partner workflow).
  const adminDb = createAdminSupabaseClient();
  let query = adminDb
    .from('contact_messages')
    .select('id, name, email, phone, subject, message, status, admin_notes, created_at')
    .order('created_at', { ascending: false })
    .limit(100);

  const statusFilter = filters.status?.trim() ?? '';
  if (CONTACT_STATUS_VALUES.includes(statusFilter as ContactMessageStatus)) {
    query = query.eq('status', statusFilter);
  }

  if (filters.q) {
    const safe = sanitizePostgrestSearch(filters.q);
    if (safe) {
      query = query.or(
        `name.ilike.%${safe}%,email.ilike.%${safe}%,subject.ilike.%${safe}%,message.ilike.%${safe}%`
      );
    }
  }

  const { data, error } = await query;
  if (error || !Array.isArray(data)) {
    return {
      rows: [],
      error: error?.message ?? 'Could not load contact messages.',
      configured: true,
    };
  }

  return {
    rows: data.map((r) => ({
      id: String(r.id),
      name: String(r.name ?? ''),
      email: String(r.email ?? ''),
      phone: r.phone ? String(r.phone) : null,
      subject: String(r.subject ?? ''),
      message: String(r.message ?? ''),
      status: String(r.status ?? 'new') as ContactMessageStatus,
      adminNotes: String(r.admin_notes ?? ''),
      createdAt: String(r.created_at ?? ''),
    })),
    error: null,
    configured: true,
  };
}

export async function getAdminPartRequests(filters: {
  q?: string;
  status?: string;
}): Promise<{ rows: AdminPartRequestRow[]; error: string | null; configured: boolean }> {
  noStore();
  if (!isSupabaseConfigured()) return { rows: [], error: null, configured: false };

  const staff = await getVerifiedStaffContext();
  if (!staff) {
    return { rows: [], error: 'Unauthorized: staff privileges required.', configured: true };
  }

  if (!isServiceRoleConfigured()) {
    return {
      rows: [],
      error: 'Server service-role configuration is required to view part requests.',
      configured: true,
    };
  }

  // Staff verified above; service_role reads internal admin_notes revoked from
  // anon/authenticated in migration 0008 (matching migration 0005 partner workflow).
  const adminDb = createAdminSupabaseClient();
  let query = adminDb
    .from('part_requests')
    .select(
      'id, user_id, part_name, category_name, brand_model, specification, quantity, max_budget_bdt, notes, contact_name, contact_phone, contact_email, status, admin_notes, created_at, updated_at'
    )
    .order('created_at', { ascending: false })
    .limit(100);

  const statusFilter = filters.status?.trim() ?? '';
  if (PART_REQUEST_STATUS_VALUES.includes(statusFilter as PartRequestStatus)) {
    query = query.eq('status', statusFilter);
  }

  if (filters.q) {
    const safe = sanitizePostgrestSearch(filters.q);
    if (safe) {
      query = query.or(
        `part_name.ilike.%${safe}%,brand_model.ilike.%${safe}%,category_name.ilike.%${safe}%,contact_name.ilike.%${safe}%,contact_phone.ilike.%${safe}%`
      );
    }
  }

  const { data, error } = await query;
  if (error || !Array.isArray(data)) {
    return {
      rows: [],
      error: error?.message ?? 'Could not load part requests.',
      configured: true,
    };
  }

  return {
    rows: data.map((r) => ({
      id: String(r.id),
      userId: r.user_id ? String(r.user_id) : null,
      partName: String(r.part_name ?? ''),
      categoryName: String(r.category_name ?? ''),
      brandModel: String(r.brand_model ?? ''),
      specification: String(r.specification ?? ''),
      quantity: Number(r.quantity ?? 1),
      maxBudgetBdt:
        r.max_budget_bdt !== null && r.max_budget_bdt !== undefined
          ? Number(r.max_budget_bdt)
          : null,
      notes: String(r.notes ?? ''),
      contactName: String(r.contact_name ?? ''),
      contactPhone: String(r.contact_phone ?? ''),
      contactEmail: r.contact_email ? String(r.contact_email) : null,
      status: String(r.status ?? 'submitted') as PartRequestStatus,
      adminNotes: String(r.admin_notes ?? ''),
      createdAt: String(r.created_at ?? ''),
      updatedAt: String(r.updated_at ?? ''),
    })),
    error: null,
    configured: true,
  };
}
