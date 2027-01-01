import { unstable_cache, unstable_noStore as noStore } from 'next/cache';
import { getServerAuthContext } from '@/lib/auth/session';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { createPublicSupabaseClient } from '@/lib/supabase/public';
import { sanitizePostgrestSearch } from '@/lib/supabase/search';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { sanitizeAuditJson } from './validation';
import {
  filterActiveAnnouncements,
  normalizeAnnouncementsSetting,
  type SiteAnnouncement,
} from './announcements';

export interface CmsFaqRow {
  id: string;
  category: string;
  question: string;
  answer: string;
  sortOrder: number;
  isPublished: boolean;
  updatedAt: string;
}

export interface CmsContentPageRow {
  slug: string;
  title: string;
  subtitle: string;
  bodyMarkdown: string;
  seoTitle: string;
  seoDescription: string;
  isPublished: boolean;
  updatedAt: string;
}

export interface CmsBrandSetting {
  name: string;
  tagline: string;
  supportingMessage: string;
  hubAddress: string;
  supportEmail: string;
  supportPhone: string;
  operatingHours: string;
}

export interface CmsShippingSetting {
  dhakaFlatBdt: number;
  outsideDhakaFlatBdt: number;
  freeShippingThresholdBdt: number;
  policyNotes: string;
}

export interface AuditLogRow {
  id: string;
  actorId: string | null;
  action: string;
  entityType: string;
  entityId: string;
  oldValues: Record<string, unknown> | null;
  newValues: Record<string, unknown> | null;
  createdAt: string;
}

export interface AdminCmsData {
  configured: boolean;
  authorized: boolean;
  errors: string[];
  faqs: CmsFaqRow[];
  pages: CmsContentPageRow[];
  brand: CmsBrandSetting;
  shipping: CmsShippingSetting;
  announcements: SiteAnnouncement[];
  auditLogs: AuditLogRow[];
  auditTotal: number | null;
  auditPage: number;
  auditPageSize: number;
  auditFilters: { q: string; entityType: string; action: string };
}

const DEFAULT_BRAND: CmsBrandSetting = {
  name: 'RePart BD',
  tagline: 'Old Electronics. Useful Parts. Less Waste.',
  supportingMessage:
    'Give old electronics a second chance. Sell your unused or damaged devices and discover reusable spare parts for repair, maintenance, and refurbishment.',
  hubAddress: 'House 14, Road 6, Mirpur-10, Dhaka 1216, Bangladesh',
  supportEmail: 'support@repartbd.example',
  supportPhone: '+880 1700-000000',
  operatingHours: 'Saturday – Thursday, 10:00 AM – 7:00 PM BST',
};

const DEFAULT_SHIPPING: CmsShippingSetting = {
  dhakaFlatBdt: 70,
  outsideDhakaFlatBdt: 130,
  freeShippingThresholdBdt: 5000,
  policyNotes: 'Delivery fees are calculated from verified database rules before checkout.',
};

const PAGE_SIZE = 20;

export async function getAdminCmsData(filters: {
  q?: string;
  entityType?: string;
  action?: string;
  page?: string;
}): Promise<AdminCmsData> {
  noStore();

  const auditFilters = {
    q: (filters.q ?? '').trim().slice(0, 80),
    entityType: (filters.entityType ?? '').trim().slice(0, 60),
    action: (filters.action ?? '').trim().slice(0, 80),
  };
  const parsedPage = Math.max(1, Number.parseInt(filters.page ?? '1', 10) || 1);

  if (!isSupabaseConfigured()) {
    return {
      configured: false,
      authorized: false,
      errors: [],
      faqs: [],
      pages: [],
      brand: DEFAULT_BRAND,
      shipping: DEFAULT_SHIPPING,
      announcements: [],
      auditLogs: [],
      auditTotal: null,
      auditPage: parsedPage,
      auditPageSize: PAGE_SIZE,
      auditFilters,
    };
  }

  // Strictly administrator-only (technicians cannot manage CMS or inspect audit_logs).
  const auth = await getServerAuthContext();
  if (!auth.userId || !auth.isAdmin) {
    return {
      configured: true,
      authorized: false,
      errors: [],
      faqs: [],
      pages: [],
      brand: DEFAULT_BRAND,
      shipping: DEFAULT_SHIPPING,
      announcements: [],
      auditLogs: [],
      auditTotal: null,
      auditPage: parsedPage,
      auditPageSize: PAGE_SIZE,
      auditFilters,
    };
  }

  const supabase = await createServerSupabaseClient();
  const from = (parsedPage - 1) * PAGE_SIZE;
  const to = from + PAGE_SIZE - 1;

  // Keep audit_logs strictly on the user-scoped client so PostgreSQL `public.is_admin()` stays enforced.
  let auditQuery = supabase
    .from('audit_logs')
    .select('id, actor_id, action, entity_type, entity_id, old_values, new_values, created_at', {
      count: 'exact',
    })
    .order('created_at', { ascending: false })
    .range(from, to);

  if (auditFilters.entityType) {
    auditQuery = auditQuery.eq('entity_type', auditFilters.entityType);
  }
  if (auditFilters.action) {
    const safeAction = sanitizePostgrestSearch(auditFilters.action, 60);
    if (safeAction) {
      auditQuery = auditQuery.ilike('action', `%${safeAction}%`);
    }
  }
  if (auditFilters.q) {
    const safe = sanitizePostgrestSearch(auditFilters.q, 60);
    if (safe) {
      auditQuery = auditQuery.or(
        `action.ilike.%${safe}%,entity_type.ilike.%${safe}%,entity_id.ilike.%${safe}%`
      );
    }
  }

  const [faqsRes, pagesRes, settingsRes, auditRes] = await Promise.all([
    supabase
      .from('faqs')
      .select('id, category, question, answer, sort_order, is_published, updated_at')
      .order('sort_order', { ascending: true })
      .order('created_at', { ascending: true }),
    supabase
      .from('content_pages')
      .select('slug, title, subtitle, body_markdown, seo_title, seo_description, is_published, updated_at')
      .order('slug', { ascending: true }),
    supabase
      .from('site_settings')
      .select('key, value')
      .in('key', ['brand', 'shipping_rules', 'announcements']),
    auditQuery,
  ]);

  const errors: string[] = [];
  if (faqsRes.error) errors.push(`FAQs: ${faqsRes.error.message}`);
  if (pagesRes.error) errors.push(`Content Pages: ${pagesRes.error.message}`);
  if (settingsRes.error) errors.push(`Site Settings: ${settingsRes.error.message}`);
  if (auditRes.error) errors.push(`Audit Logs: ${auditRes.error.message}`);

  const settingsMap = new Map<string, Record<string, unknown>>();
  for (const row of settingsRes.data ?? []) {
    if (row.value && typeof row.value === 'object') {
      settingsMap.set(String(row.key), row.value as Record<string, unknown>);
    }
  }

  const brandVal = settingsMap.get('brand');
  const brand: CmsBrandSetting = brandVal
    ? {
        name: String(brandVal.name ?? DEFAULT_BRAND.name),
        tagline: String(brandVal.tagline ?? DEFAULT_BRAND.tagline),
        supportingMessage: String(brandVal.supporting_message ?? DEFAULT_BRAND.supportingMessage),
        hubAddress: String(brandVal.hub_address ?? DEFAULT_BRAND.hubAddress),
        supportEmail: String(brandVal.support_email ?? DEFAULT_BRAND.supportEmail),
        supportPhone: String(brandVal.support_phone ?? DEFAULT_BRAND.supportPhone),
        operatingHours: String(brandVal.operating_hours ?? DEFAULT_BRAND.operatingHours),
      }
    : DEFAULT_BRAND;

  const shipVal = settingsMap.get('shipping_rules');
  const shipping: CmsShippingSetting = shipVal
    ? {
        dhakaFlatBdt: Number(shipVal.dhaka_flat_bdt ?? DEFAULT_SHIPPING.dhakaFlatBdt),
        outsideDhakaFlatBdt: Number(
          shipVal.outside_dhaka_flat_bdt ?? DEFAULT_SHIPPING.outsideDhakaFlatBdt
        ),
        freeShippingThresholdBdt: Number(
          shipVal.free_shipping_threshold_bdt ?? DEFAULT_SHIPPING.freeShippingThresholdBdt
        ),
        policyNotes: String(shipVal.policy_notes ?? DEFAULT_SHIPPING.policyNotes),
      }
    : DEFAULT_SHIPPING;

  const announcements = normalizeAnnouncementsSetting(settingsMap.get('announcements'));

  const auditTotal =
    auditRes.error || !Array.isArray(auditRes.data)
      ? null
      : typeof auditRes.count === 'number'
        ? auditRes.count
        : auditRes.data.length;

  return {
    configured: true,
    authorized: true,
    errors,
    faqs: (faqsRes.data ?? []).map((f) => ({
      id: String(f.id),
      category: String(f.category ?? 'General'),
      question: String(f.question ?? ''),
      answer: String(f.answer ?? ''),
      sortOrder: Number(f.sort_order ?? 0),
      isPublished: Boolean(f.is_published),
      updatedAt: String(f.updated_at ?? ''),
    })),
    pages: (pagesRes.data ?? []).map((p) => ({
      slug: String(p.slug),
      title: String(p.title ?? ''),
      subtitle: String(p.subtitle ?? ''),
      bodyMarkdown: String(p.body_markdown ?? ''),
      seoTitle: String(p.seo_title ?? ''),
      seoDescription: String(p.seo_description ?? ''),
      isPublished: Boolean(p.is_published),
      updatedAt: String(p.updated_at ?? ''),
    })),
    brand,
    shipping,
    announcements,
    auditLogs: (auditRes.data ?? []).map((a) => ({
      id: String(a.id),
      actorId: a.actor_id ? String(a.actor_id) : null,
      action: String(a.action ?? ''),
      entityType: String(a.entity_type ?? ''),
      entityId: String(a.entity_id ?? ''),
      oldValues: sanitizeAuditJson(a.old_values as Record<string, unknown> | null),
      newValues: sanitizeAuditJson(a.new_values as Record<string, unknown> | null),
      createdAt: String(a.created_at ?? ''),
    })),
    auditTotal,
    auditPage: parsedPage,
    auditPageSize: PAGE_SIZE,
    auditFilters,
  };
}

const fetchPublicAnnouncementsCached = unstable_cache(
  async (): Promise<SiteAnnouncement[]> => {
    try {
      const supabase = createPublicSupabaseClient();
      const { data } = await supabase
        .from('site_settings')
        .select('value')
        .eq('key', 'announcements')
        .maybeSingle();
      if (!data?.value) return [];
      return normalizeAnnouncementsSetting(data.value);
    } catch {
      return [];
    }
  },
  ['public-announcements-v1'],
  { revalidate: 60 }
);

/**
 * Public read helper used by RootLayout to display only active, published, date-valid announcements.
 * Uses a cookie-free anon client cached for 60s; date-window filtering runs on every read.
 */
export async function getActivePublicAnnouncements(): Promise<SiteAnnouncement[]> {
  if (!isSupabaseConfigured()) return [];
  const all = await fetchPublicAnnouncementsCached();
  return filterActiveAnnouncements(all);
}
