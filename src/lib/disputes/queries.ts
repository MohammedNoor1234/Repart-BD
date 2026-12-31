import { unstable_noStore as noStore } from 'next/cache';
import { getVerifiedStaffContext } from '@/lib/auth/staff';
import { isMissingPhase4SchemaError } from '@/lib/preferences/validation';
import { createAdminSupabaseClient } from '@/lib/supabase/admin';
import { isServiceRoleConfigured, isSupabaseConfigured } from '@/lib/supabase/config';
import { createServerSupabaseClient } from '@/lib/supabase/server';

export interface CustomerDisputeRow {
  id: string;
  entityType: string;
  entityId: string;
  referenceCode: string;
  category: string;
  status: 'open' | 'investigating' | 'resolved' | 'dismissed';
  summary: string;
  resolutionNote: string;
  createdAt: string;
  resolvedAt: string | null;
}

export async function getCustomerDisputesList(userId: string): Promise<{
  migrationPending: boolean;
  rows: CustomerDisputeRow[];
}> {
  noStore();
  if (!isSupabaseConfigured() || !userId) {
    return { migrationPending: false, rows: [] };
  }
  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase
    .from('operational_disputes')
    .select(
      'id, entity_type, entity_id, reference_code, category, status, summary, resolution_note, created_at, resolved_at'
    )
    .eq('opened_by', userId)
    .order('created_at', { ascending: false })
    .limit(50);

  if (error) {
    return {
      migrationPending: isMissingPhase4SchemaError(error, 'operational_disputes'),
      rows: [],
    };
  }
  return {
    migrationPending: false,
    rows: (data ?? []).map((r) => ({
      id: String(r.id),
      entityType: String(r.entity_type),
      entityId: String(r.entity_id),
      referenceCode: String(r.reference_code ?? ''),
      category: String(r.category),
      status: String(r.status ?? 'open') as CustomerDisputeRow['status'],
      summary: String(r.summary ?? ''),
      resolutionNote: String(r.resolution_note ?? ''),
      createdAt: String(r.created_at ?? ''),
      resolvedAt: r.resolved_at ? String(r.resolved_at) : null,
    })),
  };
}

export interface AdminDisputeRow {
  id: string;
  entityType: string;
  entityId: string;
  referenceCode: string;
  category: string;
  priority: 'low' | 'medium' | 'high' | 'urgent';
  status: 'open' | 'investigating' | 'resolved' | 'dismissed';
  summary: string;
  resolutionNote: string;
  adminNotes: string;
  createdAt: string;
  resolvedAt: string | null;
}

export async function getAdminDisputesList(status?: string): Promise<{
  migrationPending: boolean;
  rows: AdminDisputeRow[];
  error: string | null;
}> {
  noStore();
  const staff = await getVerifiedStaffContext();
  if (!staff || !staff.isAdmin || !isServiceRoleConfigured()) {
    return { migrationPending: false, rows: [], error: 'Admin access required.' };
  }

  const admin = createAdminSupabaseClient();
  let query = admin
    .from('operational_disputes')
    .select(
      'id, entity_type, entity_id, reference_code, category, priority, status, summary, resolution_note, admin_notes, created_at, resolved_at'
    )
    .order('created_at', { ascending: false })
    .limit(100);

  if (status && ['open', 'investigating', 'resolved', 'dismissed'].includes(status)) {
    query = query.eq('status', status);
  }

  const { data, error } = await query;
  if (error) {
    return {
      migrationPending: isMissingPhase4SchemaError(error, 'operational_disputes'),
      rows: [],
      error: isMissingPhase4SchemaError(error, 'operational_disputes') ? null : error.message,
    };
  }

  return {
    migrationPending: false,
    error: null,
    rows: (data ?? []).map((r) => ({
      id: String(r.id),
      entityType: String(r.entity_type),
      entityId: String(r.entity_id),
      referenceCode: String(r.reference_code ?? ''),
      category: String(r.category),
      priority: String(r.priority ?? 'medium') as AdminDisputeRow['priority'],
      status: String(r.status ?? 'open') as AdminDisputeRow['status'],
      summary: String(r.summary ?? ''),
      resolutionNote: String(r.resolution_note ?? ''),
      adminNotes: String(r.admin_notes ?? ''),
      createdAt: String(r.created_at ?? ''),
      resolvedAt: r.resolved_at ? String(r.resolved_at) : null,
    })),
  };
}
