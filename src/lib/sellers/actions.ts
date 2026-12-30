'use server';

import { revalidatePath } from 'next/cache';
import { getServerAuthContext } from '@/lib/auth/session';
import { getVerifiedStaffContext } from '@/lib/auth/staff';
import { slugifyProductName } from '@/lib/catalog/validation';
import { writeAuditLog } from '@/lib/server/audit';
import { writeUserNotification } from '@/lib/server/notifications';
import {
  enforceRateLimit,
  formatRateLimitError,
  RATE_LIMIT_RULES,
} from '@/lib/server/rate-limit';
import { fieldErrorsFromZod } from '@/lib/server/validation';
import { createAdminSupabaseClient } from '@/lib/supabase/admin';
import { isServiceRoleConfigured, isSupabaseConfigured } from '@/lib/supabase/config';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { calculateSellerEarning } from './commission';
import {
  adminRecordPayoutSchema,
  adminReviewSellerProductSchema,
  adminUpdateSellerSchema,
  isMissingSellerSchemaError,
  SELLER_STATUS_LABELS,
  sellerApplicationSchema,
  sellerArchiveProductSchema,
  sellerSubmitProductSchema,
  sellerUpdateDraftProductSchema,
} from './validation';

export interface SellerActionState {
  status: 'idle' | 'error' | 'success';
  message?: string;
  fieldErrors?: Record<string, string>;
}

function revalidateSellerPaths(sellerId?: string) {
  revalidatePath('/seller');
  revalidatePath('/seller/apply');
  revalidatePath('/admin/sellers');
  if (sellerId) revalidatePath(`/admin/sellers/${sellerId}`);
}

export async function submitSellerApplicationAction(
  _prevState: SellerActionState,
  formData: FormData
): Promise<SellerActionState> {
  if (!isSupabaseConfigured()) {
    return { status: 'error', message: 'Supabase is not configured.' };
  }
  const auth = await getServerAuthContext();
  if (!auth.userId) {
    return { status: 'error', message: 'Please sign in before submitting a seller application.' };
  }
  const rl = await enforceRateLimit(RATE_LIMIT_RULES.sellerApply, auth.userId);
  if (!rl.allowed) {
    return { status: 'error', message: formatRateLimitError(rl.retryAfterSeconds) };
  }

  const parsed = sellerApplicationSchema.safeParse({
    businessName: formData.get('businessName'),
    contactPerson: formData.get('contactPerson'),
    phone: formData.get('phone'),
    businessAddress: formData.get('businessAddress'),
    businessType: formData.get('businessType'),
  });
  if (!parsed.success) {
    return {
      status: 'error',
      message: 'Please fix the highlighted application fields.',
      fieldErrors: fieldErrorsFromZod(parsed.error.issues),
    };
  }

  const supabase = await createServerSupabaseClient();
  const { data: sellerId, error } = await supabase.rpc('submit_seller_application', {
    p_business_name: parsed.data.businessName,
    p_contact_person: parsed.data.contactPerson,
    p_phone: parsed.data.phone,
    p_business_address: parsed.data.businessAddress,
    p_business_type: parsed.data.businessType,
  });

  if (error) {
    if (isMissingSellerSchemaError(error)) {
      return {
        status: 'error',
        message: 'Seller marketplace requires applying draft migration 0013_seller_marketplace_and_delivery.sql first.',
      };
    }
    return {
      status: 'error',
      message:
        error.code === '23505'
          ? 'A seller application already exists for your account.'
          : error.message,
    };
  }

  await writeAuditLog({
    actorId: auth.userId,
    action: 'seller_application_submitted',
    entityType: 'seller_application',
    entityId: String(sellerId),
    newValues: { business_type: parsed.data.businessType },
  });

  revalidateSellerPaths(String(sellerId));
  return {
    status: 'success',
    message: 'Seller application submitted! You can track review status on your Seller Dashboard.',
  };
}

export async function adminUpdateSellerAction(
  _prevState: SellerActionState,
  formData: FormData
): Promise<SellerActionState> {
  const staff = await getVerifiedStaffContext();
  if (!staff || !staff.isAdmin || !isServiceRoleConfigured()) {
    return { status: 'error', message: 'Unauthorized: admin privileges required.' };
  }

  const parsed = adminUpdateSellerSchema.safeParse({
    sellerId: formData.get('sellerId'),
    status: formData.get('status'),
    commissionRatePct: Number(formData.get('commissionRatePct') ?? 10),
    adminNotes: String(formData.get('adminNotes') ?? ''),
  });
  if (!parsed.success) {
    return { status: 'error', message: parsed.error.issues[0]?.message ?? 'Invalid seller update.' };
  }

  const admin = createAdminSupabaseClient();
  const { data: existing } = await admin
    .from('seller_applications')
    .select('id, user_id, business_name, status, commission_rate_pct')
    .eq('id', parsed.data.sellerId)
    .maybeSingle();

  if (!existing) {
    return { status: 'error', message: 'Seller application not found.' };
  }

  const { error } = await admin
    .from('seller_applications')
    .update({
      status: parsed.data.status,
      commission_rate_pct: parsed.data.commissionRatePct,
      admin_notes: parsed.data.adminNotes ?? '',
      reviewed_by: staff.userId,
    })
    .eq('id', existing.id);

  if (error) return { status: 'error', message: error.message };

  await writeAuditLog({
    actorId: staff.userId,
    action: `seller_${parsed.data.status}`,
    entityType: 'seller_application',
    entityId: existing.id,
    oldValues: { status: existing.status, commission_rate_pct: existing.commission_rate_pct },
    newValues: {
      status: parsed.data.status,
      commission_rate_pct: parsed.data.commissionRatePct,
      has_admin_notes: Boolean(parsed.data.adminNotes?.trim()),
    },
  });

  if (existing.status !== parsed.data.status && existing.user_id) {
    await writeUserNotification({
      userId: existing.user_id,
      title: `Seller account: ${SELLER_STATUS_LABELS[parsed.data.status]}`,
      body: `Your seller profile (${existing.business_name}) status is now ${SELLER_STATUS_LABELS[parsed.data.status]}.`,
      eventType: 'seller_status_updated',
      entityType: 'seller_application',
      entityId: existing.id,
    });
  }

  revalidateSellerPaths(existing.id);
  return {
    status: 'success',
    message: `Seller updated to ${SELLER_STATUS_LABELS[parsed.data.status]} (${parsed.data.commissionRatePct}% commission).`,
  };
}

/**
 * Approved sellers can submit Draft products for admin review.
 * Never allows direct publishing, price tampering on approved items, or cross-seller edits.
 */
export async function sellerSubmitProductAction(
  _prevState: SellerActionState,
  formData: FormData
): Promise<SellerActionState> {
  const auth = await getServerAuthContext();
  if (!auth.userId || !isServiceRoleConfigured()) {
    return { status: 'error', message: 'Please sign in to submit products.' };
  }

  const parsed = sellerSubmitProductSchema.safeParse({
    name: formData.get('name'),
    sku: String(formData.get('sku') ?? '').trim().toUpperCase(),
    categoryId: formData.get('categoryId'),
    priceBdt: Number(formData.get('priceBdt')),
    initialStockQty: Number(formData.get('initialStockQty') ?? 0),
    conditionGrade: formData.get('conditionGrade'),
    testStatus: formData.get('testStatus'),
    shortDescription: formData.get('shortDescription'),
  });
  if (!parsed.success) {
    return {
      status: 'error',
      message: parsed.error.issues[0]?.message ?? 'Please review the product fields.',
      fieldErrors: fieldErrorsFromZod(parsed.error.issues),
    };
  }

  const admin = createAdminSupabaseClient();
  const { data: seller, error: sellerErr } = await admin
    .from('seller_applications')
    .select('id, status')
    .eq('user_id', auth.userId)
    .maybeSingle();

  if (sellerErr && isMissingSellerSchemaError(sellerErr)) {
    return { status: 'error', message: 'Apply draft migration 0013 first.' };
  }
  if (!seller || seller.status !== 'approved') {
    return {
      status: 'error',
      message: 'Only approved, active sellers can submit products for catalog review.',
    };
  }

  const d = parsed.data;
  const slug = `${slugifyProductName(d.name)}-${slugifyProductName(d.sku)}`;
  const { data: created, error } = await admin
    .from('products')
    .insert({
      sku: d.sku,
      slug,
      name: d.name,
      category_id: d.categoryId,
      price_bdt: d.priceBdt,
      stock_qty: d.initialStockQty,
      condition_grade: d.conditionGrade,
      test_status: d.testStatus,
      short_description: d.shortDescription,
      status: 'draft',
      seller_id: seller.id,
      approval_status: 'pending_review',
    })
    .select('id')
    .single();

  if (error) {
    return {
      status: 'error',
      message:
        error.code === '23505'
          ? 'A product with that SKU or slug already exists.'
          : error.message,
    };
  }

  await writeAuditLog({
    actorId: auth.userId,
    action: 'seller_product_submitted',
    entityType: 'product',
    entityId: created.id,
    newValues: { seller_id: seller.id, sku: d.sku, approval_status: 'pending_review' },
  });

  revalidateSellerPaths(seller.id);
  return {
    status: 'success',
    message: `Submitted "${d.name}" as Draft for administrator approval.`,
  };
}

/**
 * Approved sellers can edit ONLY their own unapproved/draft listings.
 * Never allows direct publishing, price tampering on approved listings, or cross-seller edits.
 */
export async function sellerUpdateDraftProductAction(
  _prevState: SellerActionState,
  formData: FormData
): Promise<SellerActionState> {
  const auth = await getServerAuthContext();
  if (!auth.userId || !isServiceRoleConfigured()) {
    return { status: 'error', message: 'Please sign in to edit your listings.' };
  }

  const parsed = sellerUpdateDraftProductSchema.safeParse({
    productId: formData.get('productId'),
    name: formData.get('name'),
    priceBdt: Number(formData.get('priceBdt')),
    stockQty: Number(formData.get('stockQty')),
    conditionGrade: formData.get('conditionGrade'),
    testStatus: formData.get('testStatus'),
    shortDescription: formData.get('shortDescription'),
  });
  if (!parsed.success) {
    return {
      status: 'error',
      message: parsed.error.issues[0]?.message ?? 'Please review your listing details.',
      fieldErrors: fieldErrorsFromZod(parsed.error.issues),
    };
  }

  const admin = createAdminSupabaseClient();
  const { data: seller, error: sellerErr } = await admin
    .from('seller_applications')
    .select('id, status')
    .eq('user_id', auth.userId)
    .maybeSingle();

  if (sellerErr && isMissingSellerSchemaError(sellerErr)) {
    return { status: 'error', message: 'Seller listing management is temporarily unavailable.' };
  }
  if (!seller || seller.status !== 'approved') {
    return {
      status: 'error',
      message: 'Only approved, active sellers can edit their submitted listings.',
    };
  }

  const { data: existing } = await admin
    .from('products')
    .select('id, seller_id, status, approval_status')
    .eq('id', parsed.data.productId)
    .eq('seller_id', seller.id)
    .maybeSingle();

  if (!existing) {
    return { status: 'error', message: 'Listing not found under your seller account.' };
  }
  if (existing.status !== 'draft' || existing.approval_status === 'approved') {
    return {
      status: 'error',
      message:
        'Approved or published listings require administrator review for edits. You may archive the listing instead.',
    };
  }

  const d = parsed.data;
  const { error } = await admin
    .from('products')
    .update({
      name: d.name,
      price_bdt: d.priceBdt,
      stock_qty: d.stockQty,
      condition_grade: d.conditionGrade,
      test_status: d.testStatus,
      short_description: d.shortDescription,
      approval_status: 'pending_review',
    })
    .eq('id', existing.id)
    .eq('seller_id', seller.id)
    .eq('status', 'draft');

  if (error) {
    return { status: 'error', message: 'Unable to update listing right now.' };
  }

  await writeAuditLog({
    actorId: auth.userId,
    action: 'seller_product_updated',
    entityType: 'product',
    entityId: existing.id,
    newValues: { seller_id: seller.id, status: 'draft', approval_status: 'pending_review' },
  });

  revalidateSellerPaths(seller.id);
  return {
    status: 'success',
    message: `Updated "${d.name}" (remains Draft / Pending Review).`,
  };
}

/**
 * Safe soft-removal: archives a seller's own listing so historical order references remain intact.
 */
export async function sellerArchiveProductAction(
  _prevState: SellerActionState,
  formData: FormData
): Promise<SellerActionState> {
  const auth = await getServerAuthContext();
  if (!auth.userId || !isServiceRoleConfigured()) {
    return { status: 'error', message: 'Please sign in to manage your listings.' };
  }

  const parsed = sellerArchiveProductSchema.safeParse({
    productId: formData.get('productId'),
  });
  if (!parsed.success) {
    return { status: 'error', message: 'Invalid product reference.' };
  }

  const admin = createAdminSupabaseClient();
  const { data: seller, error: sellerErr } = await admin
    .from('seller_applications')
    .select('id, status')
    .eq('user_id', auth.userId)
    .maybeSingle();

  if (sellerErr && isMissingSellerSchemaError(sellerErr)) {
    return { status: 'error', message: 'Seller listing management is temporarily unavailable.' };
  }
  if (!seller) {
    return { status: 'error', message: 'Seller account not found.' };
  }

  const { data: existing } = await admin
    .from('products')
    .select('id, name, status, seller_id')
    .eq('id', parsed.data.productId)
    .eq('seller_id', seller.id)
    .maybeSingle();

  if (!existing) {
    return { status: 'error', message: 'Listing not found under your seller account.' };
  }
  if (existing.status === 'archived') {
    return { status: 'error', message: 'This listing is already archived.' };
  }

  const { error } = await admin
    .from('products')
    .update({ status: 'archived' })
    .eq('id', existing.id)
    .eq('seller_id', seller.id);

  if (error) {
    return { status: 'error', message: 'Unable to archive listing right now.' };
  }

  await writeAuditLog({
    actorId: auth.userId,
    action: 'seller_product_archived',
    entityType: 'product',
    entityId: existing.id,
    oldValues: { status: existing.status },
    newValues: { seller_id: seller.id, status: 'archived' },
  });

  revalidateSellerPaths(seller.id);
  revalidatePath('/parts');
  return {
    status: 'success',
    message: `Archived "${existing.name}". It is no longer visible in the public catalog.`,
  };
}

export async function adminReviewSellerProductAction(
  _prevState: SellerActionState,
  formData: FormData
): Promise<SellerActionState> {
  const staff = await getVerifiedStaffContext();
  if (!staff || !staff.isAdmin || !isServiceRoleConfigured()) {
    return { status: 'error', message: 'Unauthorized: admin privileges required.' };
  }

  const parsed = adminReviewSellerProductSchema.safeParse({
    productId: formData.get('productId'),
    sellerId: formData.get('sellerId'),
    approvalStatus: formData.get('approvalStatus'),
    publish: formData.get('publish') === 'true',
  });
  if (!parsed.success) {
    return { status: 'error', message: 'Invalid product review input.' };
  }

  const admin = createAdminSupabaseClient();
  const updates: Record<string, unknown> = {
    approval_status: parsed.data.approvalStatus,
    status: parsed.data.approvalStatus === 'approved' && parsed.data.publish ? 'published' : 'draft',
  };
  const { error } = await admin
    .from('products')
    .update(updates)
    .eq('id', parsed.data.productId)
    .eq('seller_id', parsed.data.sellerId);

  if (error) return { status: 'error', message: error.message };

  await writeAuditLog({
    actorId: staff.userId,
    action: `seller_product_${parsed.data.approvalStatus}`,
    entityType: 'product',
    entityId: parsed.data.productId,
    newValues: {
      seller_id: parsed.data.sellerId,
      approval_status: parsed.data.approvalStatus,
      published: updates.status === 'published',
    },
  });

  revalidateSellerPaths(parsed.data.sellerId);
  revalidatePath('/parts');
  return {
    status: 'success',
    message: `Product marked ${parsed.data.approvalStatus}${updates.status === 'published' ? ' & published' : ''}.`,
  };
}

export async function adminRecordSellerPayoutAction(
  _prevState: SellerActionState,
  formData: FormData
): Promise<SellerActionState> {
  const staff = await getVerifiedStaffContext();
  if (!staff || !staff.isAdmin || !isServiceRoleConfigured()) {
    return { status: 'error', message: 'Unauthorized: admin privileges required.' };
  }

  const parsed = adminRecordPayoutSchema.safeParse({
    sellerId: formData.get('sellerId'),
    orderId: String(formData.get('orderId') ?? ''),
    grossAmountBdt: Number(formData.get('grossAmountBdt')),
    commissionRatePct: Number(formData.get('commissionRatePct')),
    status: formData.get('status'),
    referenceNote: String(formData.get('referenceNote') ?? ''),
  });
  if (!parsed.success) {
    return { status: 'error', message: parsed.error.issues[0]?.message ?? 'Invalid payout entry.' };
  }

  const breakdown = calculateSellerEarning(
    parsed.data.grossAmountBdt,
    parsed.data.commissionRatePct
  );
  const admin = createAdminSupabaseClient();
  const { data: created, error } = await admin
    .from('seller_payouts')
    .insert({
      seller_id: parsed.data.sellerId,
      order_id: parsed.data.orderId || null,
      gross_amount_bdt: breakdown.grossAmountBdt,
      commission_rate_pct: breakdown.commissionRatePct,
      commission_bdt: breakdown.commissionBdt,
      net_earning_bdt: breakdown.netEarningBdt,
      status: parsed.data.status,
      reference_note: parsed.data.referenceNote ?? '',
      decided_by: staff.userId,
      paid_at: parsed.data.status === 'paid' ? new Date().toISOString() : null,
    })
    .select('id')
    .single();

  if (error) return { status: 'error', message: error.message };

  await writeAuditLog({
    actorId: staff.userId,
    action: 'seller_payout_recorded',
    entityType: 'seller_payout',
    entityId: created.id,
    newValues: {
      seller_id: parsed.data.sellerId,
      gross_amount_bdt: breakdown.grossAmountBdt,
      commission_bdt: breakdown.commissionBdt,
      net_earning_bdt: breakdown.netEarningBdt,
      status: parsed.data.status,
    },
  });

  revalidateSellerPaths(parsed.data.sellerId);
  return {
    status: 'success',
    message: `Payout ledger entry saved (Net BDT ${breakdown.netEarningBdt.toFixed(2)} — no bank/MFS transfer simulated).`,
  };
}
