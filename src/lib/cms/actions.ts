'use server';

import { revalidatePath } from 'next/cache';
import { getServerAuthContext } from '@/lib/auth/session';
import { writeAuditLog } from '@/lib/server/audit';
import { fieldErrorsFromZod } from '@/lib/server/validation';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import {
  brandSettingsSchema,
  contentPageSchema,
  faqSchema,
  shippingRulesSchema,
  updateFaqSchema,
} from './validation';
import { announcementsListSchema } from './announcements';

export interface CmsActionState {
  status: 'idle' | 'error' | 'success';
  message?: string;
  fieldErrors?: Record<string, string>;
}

async function requireVerifiedAdmin(): Promise<string | null> {
  if (!isSupabaseConfigured()) return null;
  const auth = await getServerAuthContext();
  if (!auth.userId || !auth.isAdmin) return null;
  return auth.userId;
}

function revalidatePublicCms() {
  revalidatePath('/admin/cms');
  revalidatePath('/faq');
  revalidatePath('/');
  revalidatePath('/contact');
  revalidatePath('/checkout');
  revalidatePath('/about');
  revalidatePath('/how-it-works');
}

export async function createFaqAction(
  _prevState: CmsActionState,
  formData: FormData
): Promise<CmsActionState> {
  const adminId = await requireVerifiedAdmin();
  if (!adminId) {
    return { status: 'error', message: 'Unauthorized: administrator privileges required.' };
  }

  const parsed = faqSchema.safeParse({
    category: formData.get('category'),
    question: formData.get('question'),
    answer: formData.get('answer'),
    sortOrder: Number(formData.get('sortOrder') ?? 0),
    isPublished: formData.get('isPublished') === 'on',
  });

  if (!parsed.success) {
    return {
      status: 'error',
      message: 'Please review the highlighted FAQ fields.',
      fieldErrors: fieldErrorsFromZod(parsed.error.issues),
    };
  }

  const supabase = await createServerSupabaseClient();
  const { data: created, error } = await supabase
    .from('faqs')
    .insert({
      category: parsed.data.category,
      question: parsed.data.question,
      answer: parsed.data.answer,
      sort_order: parsed.data.sortOrder,
      is_published: parsed.data.isPublished,
    })
    .select('id')
    .single();

  if (error || !created) {
    return { status: 'error', message: error?.message ?? 'Could not create FAQ.' };
  }

  await writeAuditLog({
    actorId: adminId,
    action: 'faq_created',
    entityType: 'faq',
    entityId: created.id,
    newValues: {
      category: parsed.data.category,
      sort_order: parsed.data.sortOrder,
      is_published: parsed.data.isPublished,
    },
  });

  revalidatePublicCms();
  return { status: 'success', message: 'FAQ added.' };
}

export async function updateFaqAction(
  _prevState: CmsActionState,
  formData: FormData
): Promise<CmsActionState> {
  const adminId = await requireVerifiedAdmin();
  if (!adminId) {
    return { status: 'error', message: 'Unauthorized: administrator privileges required.' };
  }

  const parsed = updateFaqSchema.safeParse({
    id: formData.get('id'),
    category: formData.get('category'),
    question: formData.get('question'),
    answer: formData.get('answer'),
    sortOrder: Number(formData.get('sortOrder') ?? 0),
    isPublished: formData.get('isPublished') === 'on',
  });

  if (!parsed.success) {
    return {
      status: 'error',
      message: 'Please review the highlighted FAQ fields.',
      fieldErrors: fieldErrorsFromZod(parsed.error.issues),
    };
  }

  const supabase = await createServerSupabaseClient();
  const { error } = await supabase
    .from('faqs')
    .update({
      category: parsed.data.category,
      question: parsed.data.question,
      answer: parsed.data.answer,
      sort_order: parsed.data.sortOrder,
      is_published: parsed.data.isPublished,
    })
    .eq('id', parsed.data.id);

  if (error) return { status: 'error', message: error.message };

  await writeAuditLog({
    actorId: adminId,
    action: 'faq_updated',
    entityType: 'faq',
    entityId: parsed.data.id,
    newValues: {
      category: parsed.data.category,
      sort_order: parsed.data.sortOrder,
      is_published: parsed.data.isPublished,
    },
  });

  revalidatePublicCms();
  return { status: 'success', message: 'FAQ updated.' };
}

export async function deleteFaqAction(
  _prevState: CmsActionState,
  formData: FormData
): Promise<CmsActionState> {
  const adminId = await requireVerifiedAdmin();
  if (!adminId) {
    return { status: 'error', message: 'Unauthorized: administrator privileges required.' };
  }

  const faqId = String(formData.get('id') ?? '').trim();
  if (!/^[0-9a-f-]{36}$/i.test(faqId)) {
    return { status: 'error', message: 'Invalid FAQ identifier.' };
  }

  const supabase = await createServerSupabaseClient();
  const { error } = await supabase.from('faqs').delete().eq('id', faqId);
  if (error) return { status: 'error', message: error.message };

  await writeAuditLog({
    actorId: adminId,
    action: 'faq_deleted',
    entityType: 'faq',
    entityId: faqId,
  });

  revalidatePublicCms();
  return { status: 'success', message: 'FAQ deleted.' };
}

export async function updateContentPageAction(
  _prevState: CmsActionState,
  formData: FormData
): Promise<CmsActionState> {
  const adminId = await requireVerifiedAdmin();
  if (!adminId) {
    return { status: 'error', message: 'Unauthorized: administrator privileges required.' };
  }

  const parsed = contentPageSchema.safeParse({
    slug: formData.get('slug'),
    title: formData.get('title'),
    subtitle: String(formData.get('subtitle') ?? ''),
    bodyMarkdown: formData.get('bodyMarkdown'),
    seoTitle: String(formData.get('seoTitle') ?? ''),
    seoDescription: String(formData.get('seoDescription') ?? ''),
    isPublished: formData.get('isPublished') === 'on',
  });

  if (!parsed.success) {
    return {
      status: 'error',
      message: 'Please correct the highlighted content page fields.',
      fieldErrors: fieldErrorsFromZod(parsed.error.issues),
    };
  }

  const supabase = await createServerSupabaseClient();
  const { error } = await supabase
    .from('content_pages')
    .update({
      title: parsed.data.title,
      subtitle: parsed.data.subtitle ?? '',
      body_markdown: parsed.data.bodyMarkdown,
      seo_title: parsed.data.seoTitle ?? '',
      seo_description: parsed.data.seoDescription ?? '',
      is_published: parsed.data.isPublished,
      updated_by: adminId,
    })
    .eq('slug', parsed.data.slug);

  if (error) return { status: 'error', message: error.message };

  await writeAuditLog({
    actorId: adminId,
    action: 'content_page_updated',
    entityType: 'content_page',
    entityId: parsed.data.slug,
    newValues: {
      title: parsed.data.title,
      is_published: parsed.data.isPublished,
    },
  });

  revalidatePublicCms();
  return { status: 'success', message: `Content page "${parsed.data.slug}" saved.` };
}

export async function updateBrandSettingsAction(
  _prevState: CmsActionState,
  formData: FormData
): Promise<CmsActionState> {
  const adminId = await requireVerifiedAdmin();
  if (!adminId) {
    return { status: 'error', message: 'Unauthorized: administrator privileges required.' };
  }

  const parsed = brandSettingsSchema.safeParse({
    name: formData.get('name'),
    tagline: formData.get('tagline'),
    supportingMessage: formData.get('supportingMessage'),
    hubAddress: formData.get('hubAddress'),
    supportEmail: formData.get('supportEmail'),
    supportPhone: formData.get('supportPhone'),
    operatingHours: formData.get('operatingHours'),
  });

  if (!parsed.success) {
    return {
      status: 'error',
      message: 'Please check the brand settings fields.',
      fieldErrors: fieldErrorsFromZod(parsed.error.issues),
    };
  }

  const supabase = await createServerSupabaseClient();
  const { error } = await supabase.from('site_settings').upsert(
    {
      key: 'brand',
      value: {
        name: parsed.data.name,
        tagline: parsed.data.tagline,
        supporting_message: parsed.data.supportingMessage,
        hub_address: parsed.data.hubAddress,
        support_email: parsed.data.supportEmail,
        support_phone: parsed.data.supportPhone,
        operating_hours: parsed.data.operatingHours,
      },
      updated_by: adminId,
    },
    { onConflict: 'key' }
  );

  if (error) return { status: 'error', message: error.message };

  await writeAuditLog({
    actorId: adminId,
    action: 'site_settings_brand_updated',
    entityType: 'site_settings',
    entityId: 'brand',
    newValues: { name: parsed.data.name, tagline: parsed.data.tagline },
  });

  revalidatePublicCms();
  return { status: 'success', message: 'Brand settings updated.' };
}

export async function updateShippingRulesAction(
  _prevState: CmsActionState,
  formData: FormData
): Promise<CmsActionState> {
  const adminId = await requireVerifiedAdmin();
  if (!adminId) {
    return { status: 'error', message: 'Unauthorized: administrator privileges required.' };
  }

  const parsed = shippingRulesSchema.safeParse({
    dhakaFlatBdt: Number(formData.get('dhakaFlatBdt')),
    outsideDhakaFlatBdt: Number(formData.get('outsideDhakaFlatBdt')),
    freeShippingThresholdBdt: Number(formData.get('freeShippingThresholdBdt')),
    policyNotes: String(formData.get('policyNotes') ?? ''),
  });

  if (!parsed.success) {
    return {
      status: 'error',
      message: 'Please enter valid non-negative BDT shipping amounts.',
      fieldErrors: fieldErrorsFromZod(parsed.error.issues),
    };
  }

  const supabase = await createServerSupabaseClient();
  const { error } = await supabase.from('site_settings').upsert(
    {
      key: 'shipping_rules',
      value: {
        dhaka_flat_bdt: parsed.data.dhakaFlatBdt,
        outside_dhaka_flat_bdt: parsed.data.outsideDhakaFlatBdt,
        free_shipping_threshold_bdt: parsed.data.freeShippingThresholdBdt,
        policy_notes: parsed.data.policyNotes ?? '',
      },
      updated_by: adminId,
    },
    { onConflict: 'key' }
  );

  if (error) return { status: 'error', message: error.message };

  await writeAuditLog({
    actorId: adminId,
    action: 'site_settings_shipping_updated',
    entityType: 'site_settings',
    entityId: 'shipping_rules',
    newValues: {
      dhaka_flat_bdt: parsed.data.dhakaFlatBdt,
      outside_dhaka_flat_bdt: parsed.data.outsideDhakaFlatBdt,
      free_shipping_threshold_bdt: parsed.data.freeShippingThresholdBdt,
    },
  });

  revalidatePublicCms();
  return { status: 'success', message: 'Shipping rules updated.' };
}

/**
 * Admin-only announcement manager stored inside existing public.site_settings (key='announcements').
 * Zero duplicate tables required; supports draft/publish, types, and start/expiry windows.
 */
export async function saveAnnouncementsAction(
  _prevState: CmsActionState,
  formData: FormData
): Promise<CmsActionState> {
  const adminId = await requireVerifiedAdmin();
  if (!adminId) {
    return { status: 'error', message: 'Unauthorized: administrator privileges required.' };
  }

  let parsedRaw: unknown;
  try {
    parsedRaw = JSON.parse(String(formData.get('announcementsJson') ?? '[]'));
  } catch {
    return { status: 'error', message: 'Invalid announcements payload.' };
  }

  const parsed = announcementsListSchema.safeParse(parsedRaw);
  if (!parsed.success) {
    return {
      status: 'error',
      message: parsed.error.issues[0]?.message ?? 'Please review the announcement fields.',
    };
  }

  const nowIso = new Date().toISOString();
  const normalized = parsed.data.map((a) => ({
    ...a,
    startsAt: a.startsAt && a.startsAt.trim() ? a.startsAt.trim() : null,
    endsAt: a.endsAt && a.endsAt.trim() ? a.endsAt.trim() : null,
    updatedAt: nowIso,
  }));

  const supabase = await createServerSupabaseClient();
  const { error } = await supabase.from('site_settings').upsert(
    {
      key: 'announcements',
      value: { items: normalized },
      updated_by: adminId,
    },
    { onConflict: 'key' }
  );

  if (error) return { status: 'error', message: error.message };

  await writeAuditLog({
    actorId: adminId,
    action: 'site_settings_announcements_updated',
    entityType: 'site_settings',
    entityId: 'announcements',
    newValues: {
      total_count: normalized.length,
      published_count: normalized.filter((a) => a.isPublished).length,
    },
  });

  revalidatePublicCms();
  return { status: 'success', message: 'Announcements saved.' };
}
