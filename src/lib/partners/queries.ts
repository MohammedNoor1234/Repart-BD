import { isServiceRoleConfigured, isSupabaseConfigured } from '@/lib/supabase/config';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { createAdminSupabaseClient } from '@/lib/supabase/admin';
import { getServerAuthContext } from '@/lib/auth/session';
import type { PartnerApplicationStatus } from './validation';

export interface PartnerApplicationRow {
  id: string;
  userId: string | null;
  businessName: string;
  contactPerson: string;
  phone: string;
  email: string | null;
  location: string;
  repairCategories: string[];
  estimatedMonthlyDemand: string;
  additionalInfo: string;
  contactConsent: boolean;
  status: PartnerApplicationStatus;
  adminNotes: string;
  reviewedBy: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface PartnerAuditEntry {
  id: string;
  action: string;
  oldValues: Record<string, unknown> | null;
  newValues: Record<string, unknown> | null;
  createdAt: string;
}

export async function getAdminPartnerApplications(filters: {
  q?: string;
  status?: string;
}): Promise<PartnerApplicationRow[]> {
  if (!isSupabaseConfigured() || !isServiceRoleConfigured()) return [];
  const auth = await getServerAuthContext();
  if (!auth.userId || !auth.isStaff) return [];

  // Staff verified above; service_role reads internal columns (admin_notes, reviewed_by)
  // that are revoked from anon/authenticated in migration 0005.
  const adminDb = createAdminSupabaseClient();

  let query = adminDb
    .from('partner_applications')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(100);

  if (filters.status) {
    query = query.eq('status', filters.status);
  }
  if (filters.q) {
    const safe = filters.q.replace(/[,()%*\\]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60);
    if (safe) {
      query = query.or(
        `business_name.ilike.%${safe}%,contact_person.ilike.%${safe}%,phone.ilike.%${safe}%,location.ilike.%${safe}%`
      );
    }
  }

  const { data } = await query;
  return (data ?? []).map(mapRow);
}

export async function getAdminPartnerApplicationById(id: string): Promise<{
  application: PartnerApplicationRow;
  auditHistory: PartnerAuditEntry[];
} | null> {
  if (!isSupabaseConfigured() || !isServiceRoleConfigured()) return null;
  const auth = await getServerAuthContext();
  if (!auth.userId || !auth.isStaff) return null;

  // Read internal partner columns via service_role after server-side staff check.
  // Keep audit_logs on the user's scoped client so public.is_admin() RLS remains enforced.
  const adminDb = createAdminSupabaseClient();
  const supabase = await createServerSupabaseClient();

  const [appRes, auditRes] = await Promise.all([
    adminDb.from('partner_applications').select('*').eq('id', id).maybeSingle(),
    supabase
      .from('audit_logs')
      .select('id, action, old_values, new_values, created_at')
      .eq('entity_type', 'partner_application')
      .eq('entity_id', id)
      .order('created_at', { ascending: false }),
  ]);

  if (!appRes.data) return null;

  return {
    application: mapRow(appRes.data),
    auditHistory: (auditRes.data ?? []).map((a) => ({
      id: a.id,
      action: a.action,
      oldValues: (a.old_values ?? null) as Record<string, unknown> | null,
      newValues: (a.new_values ?? null) as Record<string, unknown> | null,
      createdAt: a.created_at,
    })),
  };
}

function mapRow(r: Record<string, unknown>): PartnerApplicationRow {
  return {
    id: String(r.id),
    userId: r.user_id ? String(r.user_id) : null,
    businessName: String(r.business_name ?? ''),
    contactPerson: String(r.contact_person ?? ''),
    phone: String(r.phone ?? ''),
    email: r.email ? String(r.email) : null,
    location: String(r.location ?? ''),
    repairCategories: Array.isArray(r.repair_categories)
      ? (r.repair_categories as string[])
      : [],
    estimatedMonthlyDemand: String(r.estimated_monthly_demand ?? ''),
    additionalInfo: String(r.additional_info ?? ''),
    contactConsent: Boolean(r.contact_consent),
    status: String(r.status ?? 'pending') as PartnerApplicationStatus,
    adminNotes: String(r.admin_notes ?? ''),
    reviewedBy: r.reviewed_by ? String(r.reviewed_by) : null,
    createdAt: String(r.created_at ?? ''),
    updatedAt: String(r.updated_at ?? ''),
  };
}
