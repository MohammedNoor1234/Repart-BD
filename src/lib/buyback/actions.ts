'use server';

import crypto from 'node:crypto';
import { revalidatePath } from 'next/cache';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { createAdminSupabaseClient } from '@/lib/supabase/admin';
import { isSupabaseConfigured, isServiceRoleConfigured } from '@/lib/supabase/config';
import { getServerAuthContext } from '@/lib/auth/session';
import { getVerifiedStaffContext } from '@/lib/auth/staff';
import { writeAuditLog } from '@/lib/server/audit';
import { writeUserNotification } from '@/lib/server/notifications';
import { fieldErrorsFromZod } from '@/lib/server/validation';
import {
  canTransitionBuybackStatus,
  isEligibleForComponentRecovery,
} from '@/lib/domain/status';
import {
  BUYBACK_IMAGE_MAX_COUNT,
  CUSTOMER_CANCELLABLE_BUYBACK_STATUSES,
  CUSTOMER_EDITABLE_BUYBACK_STATUSES,
  INSPECTION_EVIDENCE_MAX_COUNT,
  cancelBuybackSchema,
  createQuotationSchema,
  deviceInspectionSchema,
  deviceReceiptSchema,
  quotationDecisionSchema,
  recoveredComponentSchema,
  recoveryRecordSchema,
  submitBuybackSchema,
  updateBuybackStatusSchema,
  updateCustomerBuybackSchema,
  validateBuybackImageMeta,
  validateInspectionEvidenceMeta,
} from './validation';
import { generateSecureBuybackRef } from './ref-code';
import type { BuybackStatus } from '@/types/domain';

export interface BuybackActionState {
  status: 'idle' | 'error' | 'success';
  message?: string;
  referenceCode?: string;
  requestId?: string;
  fieldErrors?: Record<string, string>;
}

function safeExt(filename: string, mime: string): string {
  if (mime === 'image/png') return 'png';
  if (mime === 'image/webp') return 'webp';
  const ext = filename.split('.').pop()?.toLowerCase();
  if (ext === 'png' || ext === 'webp' || ext === 'jpg' || ext === 'jpeg') return ext;
  return 'jpg';
}

async function notifyCustomer(params: {
  userId: string | null;
  title: string;
  body: string;
  eventType: string;
  entityId: string;
}) {
  await writeUserNotification({
    userId: params.userId,
    title: params.title,
    body: params.body,
    eventType: params.eventType,
    entityType: 'buyback_request',
    entityId: params.entityId,
  });
}

export async function submitBuybackAction(
  _prevState: BuybackActionState,
  formData: FormData
): Promise<BuybackActionState> {
  if (!isSupabaseConfigured()) {
    return { status: 'error', message: 'Supabase is not configured.' };
  }

  const auth = await getServerAuthContext();
  if (!auth.userId) {
    return { status: 'error', message: 'Please sign in before submitting a device for buyback.' };
  }
  if (auth.profile?.accountStatus === 'suspended') {
    return { status: 'error', message: 'Your account is suspended and cannot submit requests.' };
  }

  const rawPrice = String(formData.get('expectedPriceBdt') ?? '').trim();
  const parsed = submitBuybackSchema.safeParse({
    categoryId: formData.get('categoryId'),
    brandId: String(formData.get('brandId') ?? ''),
    brandName: formData.get('brandName'),
    modelName: formData.get('modelName'),
    approximateAge: String(formData.get('approximateAge') ?? ''),
    conditionSummary: formData.get('conditionSummary'),
    faultDescription: formData.get('faultDescription'),
    powersOn: formData.get('powersOn') === 'true',
    accessoriesIncluded: String(formData.get('accessoriesIncluded') ?? ''),
    missingParts: String(formData.get('missingParts') ?? ''),
    expectedPriceBdt: rawPrice === '' ? null : Number(rawPrice),
    pickupPreference: formData.get('pickupPreference'),
    contactName: formData.get('contactName'),
    contactPhone: formData.get('contactPhone'),
    contactEmail: String(formData.get('contactEmail') ?? ''),
    collectionAddress: formData.get('collectionAddress'),
    ownershipConfirmed: formData.get('ownershipConfirmed') === 'on',
    policyAccepted: formData.get('policyAccepted') === 'on',
    dataWipeAcknowledged: formData.get('dataWipeAcknowledged') === 'on',
  });

  if (!parsed.success) {
    return {
      status: 'error',
      message: 'Please correct the highlighted fields before submitting.',
      fieldErrors: fieldErrorsFromZod(parsed.error.issues),
    };
  }

  // Validate uploaded photos
  const rawFiles = formData.getAll('photos').filter((f): f is File => f instanceof File && f.size > 0);
  if (rawFiles.length > BUYBACK_IMAGE_MAX_COUNT) {
    return {
      status: 'error',
      message: `You may upload at most ${BUYBACK_IMAGE_MAX_COUNT} photographs.`,
    };
  }
  for (const file of rawFiles) {
    const check = validateBuybackImageMeta({
      name: file.name,
      type: file.type,
      size: file.size,
    });
    if (!check.valid) {
      return { status: 'error', message: check.error };
    }
  }

  const supabase = await createServerSupabaseClient();
  const data = parsed.data;

  // Preserve accessories cleanly in condition_summary without altering SQL schema
  const combinedCondition = data.accessoriesIncluded
    ? `${data.conditionSummary} | Accessories: ${data.accessoriesIncluded}`.slice(0, 400)
    : data.conditionSummary;

  // Retry loop for rare RPB- code collision
  let createdRequest: { id: string; reference_code: string } | null = null;
  let lastError: string | null = null;
  for (let attempt = 0; attempt < 4; attempt++) {
    const referenceCode = generateSecureBuybackRef();
    const { data: inserted, error } = await supabase
      .from('buyback_requests')
      .insert({
        reference_code: referenceCode,
        user_id: auth.userId, // NEVER trust client-supplied user_id
        category_id: data.categoryId,
        brand_id: data.brandId || null,
        brand_name: data.brandName,
        model_name: data.modelName,
        approximate_age: data.approximateAge || null,
        condition_summary: combinedCondition,
        fault_description: data.faultDescription,
        powers_on: data.powersOn,
        missing_parts: data.missingParts || null,
        expected_price_bdt: data.expectedPriceBdt,
        pickup_preference: data.pickupPreference,
        contact_name: data.contactName,
        contact_phone: data.contactPhone,
        contact_email: data.contactEmail || null,
        collection_address: data.collectionAddress,
        ownership_confirmed: true,
        policy_accepted: true,
        data_wipe_acknowledged: true,
        status: 'submitted', // Enforced server-side & by RLS
      })
      .select('id, reference_code')
      .single();

    if (!error && inserted) {
      createdRequest = inserted;
      break;
    }
    if (error?.code === '23505') {
      continue;
    }
    lastError = error?.message ?? 'Database insert failed.';
    break;
  }

  if (!createdRequest) {
    return {
      status: 'error',
      message: lastError ?? 'Could not create buyback request. Please try again.',
    };
  }

  // Insert initial status history row
  await supabase.from('buyback_status_history').insert({
    buyback_request_id: createdRequest.id,
    from_status: null,
    to_status: 'submitted',
    note: 'Buyback request submitted by customer.',
    changed_by: auth.userId,
  });

  // Upload photos to private buyback-photos bucket scoped to user folder
  const uploadedPaths: string[] = [];
  for (let i = 0; i < rawFiles.length; i++) {
    const file = rawFiles[i];
    const ext = safeExt(file.name, file.type);
    const storagePath = `${auth.userId}/${createdRequest.id}/${Date.now()}-${i}.${ext}`;
    const bytes = new Uint8Array(await file.arrayBuffer());

    const { error: uploadErr } = await supabase.storage
      .from('buyback-photos')
      .upload(storagePath, bytes, {
        contentType: file.type,
        upsert: false,
      });

    if (uploadErr) {
      // Clean up previously uploaded objects so we don't leave orphans
      if (uploadedPaths.length > 0) {
        await supabase.storage.from('buyback-photos').remove(uploadedPaths);
      }
      return {
        status: 'error',
        message: `Request ${createdRequest.reference_code} was saved, but uploading "${file.name}" failed: ${uploadErr.message}`,
        referenceCode: createdRequest.reference_code,
        requestId: createdRequest.id,
      };
    }

    uploadedPaths.push(storagePath);
    await supabase.from('buyback_request_images').insert({
      buyback_request_id: createdRequest.id,
      storage_path: storagePath,
      caption: file.name.slice(0, 120),
      sort_order: i,
    });
  }

  revalidatePath('/dashboard');
  revalidatePath('/admin');
  revalidatePath('/admin/buybacks');

  return {
    status: 'success',
    message: `Your buyback request has been submitted (${rawFiles.length} photo${rawFiles.length === 1 ? '' : 's'} uploaded).`,
    referenceCode: createdRequest.reference_code,
    requestId: createdRequest.id,
  };
}

function safeEvidenceExt(filename: string, mime: string): string {
  if (mime === 'application/pdf') return 'pdf';
  return safeExt(filename, mime);
}

/**
 * Allows the owning customer to withdraw/cancel their buyback request ONLY during
 * pre-receipt stages (submitted, under_review, initial_quoted, awaiting_shipment,
 * in_transit_to_hub). Blocked once received, inspected, offered, paid, or closed.
 */
export async function cancelBuybackRequestAction(
  _prevState: BuybackActionState,
  formData: FormData
): Promise<BuybackActionState> {
  if (!isSupabaseConfigured()) {
    return { status: 'error', message: 'Supabase is not configured.' };
  }
  const auth = await getServerAuthContext();
  if (!auth.userId) {
    return { status: 'error', message: 'Please sign in to cancel your buyback request.' };
  }

  const parsed = cancelBuybackSchema.safeParse({
    buybackRequestId: formData.get('buybackRequestId'),
    reason: formData.get('reason'),
  });
  if (!parsed.success) {
    return {
      status: 'error',
      message: 'Please provide a brief cancellation reason (at least 3 characters).',
      fieldErrors: fieldErrorsFromZod(parsed.error.issues),
    };
  }

  const supabase = await createServerSupabaseClient();
  const { data: req } = await supabase
    .from('buyback_requests')
    .select('id, user_id, status, reference_code')
    .eq('id', parsed.data.buybackRequestId)
    .maybeSingle();

  if (!req || req.user_id !== auth.userId) {
    return { status: 'error', message: 'You are not authorized to cancel this request.' };
  }

  const currentStatus = req.status as BuybackStatus;
  if (
    !CUSTOMER_CANCELLABLE_BUYBACK_STATUSES.has(currentStatus) ||
    !canTransitionBuybackStatus(currentStatus, 'cancelled')
  ) {
    return {
      status: 'error',
      message:
        currentStatus === 'received' || currentStatus === 'inspecting'
          ? 'This device has already been received at our hub and can no longer be self-cancelled. Please contact support or wait for your final offer to accept/reject.'
          : `Buyback requests in "${currentStatus.replace(/_/g, ' ')}" status cannot be cancelled.`,
    };
  }

  if (!isServiceRoleConfigured()) {
    return {
      status: 'error',
      message: 'Cancellation is temporarily unavailable because server role configuration is missing.',
    };
  }

  // Conditional update ensures a concurrent staff receipt/inspection cannot be overwritten.
  const admin = createAdminSupabaseClient();
  const { data: updated, error: updErr } = await admin
    .from('buyback_requests')
    .update({ status: 'cancelled' })
    .eq('id', req.id)
    .eq('user_id', auth.userId)
    .eq('status', currentStatus)
    .select('id')
    .maybeSingle();

  if (updErr) {
    return { status: 'error', message: updErr.message || 'Could not cancel request.' };
  }
  if (!updated) {
    return {
      status: 'error',
      message: 'This request changed status just now and can no longer be cancelled. Please refresh.',
    };
  }

  // Supersede any pending initial estimates tied to the cancelled request
  await admin
    .from('quotations')
    .update({ status: 'superseded' })
    .eq('buyback_request_id', req.id)
    .eq('status', 'pending');

  await admin.from('buyback_status_history').insert({
    buyback_request_id: req.id,
    from_status: currentStatus,
    to_status: 'cancelled',
    note: `Withdrawn by customer. Reason: ${parsed.data.reason}`,
    changed_by: auth.userId,
  });

  await writeAuditLog({
    actorId: auth.userId,
    action: 'buyback_cancelled_by_customer',
    entityType: 'buyback_request',
    entityId: req.id,
    oldValues: { status: currentStatus },
    newValues: {
      status: 'cancelled',
      reference_code: req.reference_code,
      has_reason: true,
    },
  });

  revalidatePath('/track-request');
  revalidatePath('/dashboard');
  revalidatePath('/admin');
  revalidatePath('/admin/buybacks');
  revalidatePath(`/admin/buybacks/${req.id}`);
  return {
    status: 'success',
    message: `Buyback request ${req.reference_code} has been withdrawn and cancelled.`,
  };
}

/**
 * Allows the owning customer to edit non-admin submission fields strictly while the request is
 * still in 'submitted' or 'under_review'. Never modifies status, offers, or admin notes.
 */
export async function updateBuybackRequestAction(
  _prevState: BuybackActionState,
  formData: FormData
): Promise<BuybackActionState> {
  if (!isSupabaseConfigured()) {
    return { status: 'error', message: 'Supabase is not configured.' };
  }
  const auth = await getServerAuthContext();
  if (!auth.userId) {
    return { status: 'error', message: 'Please sign in to edit your buyback request.' };
  }

  const rawExpected = String(formData.get('expectedPriceBdt') ?? '').trim();
  const parsedExpected = rawExpected === '' ? null : Number(rawExpected);

  const parsed = updateCustomerBuybackSchema.safeParse({
    buybackRequestId: formData.get('buybackRequestId'),
    conditionSummary: formData.get('conditionSummary'),
    faultDescription: formData.get('faultDescription'),
    missingParts: formData.get('missingParts') ?? '',
    expectedPriceBdt: parsedExpected,
    pickupPreference: formData.get('pickupPreference'),
    contactName: formData.get('contactName'),
    contactPhone: formData.get('contactPhone'),
    contactEmail: formData.get('contactEmail') ?? '',
    collectionAddress: formData.get('collectionAddress'),
  });

  if (!parsed.success) {
    return {
      status: 'error',
      message: 'Please correct the highlighted fields.',
      fieldErrors: fieldErrorsFromZod(parsed.error.issues),
    };
  }

  const supabase = await createServerSupabaseClient();
  const { data: req } = await supabase
    .from('buyback_requests')
    .select('id, user_id, status, reference_code')
    .eq('id', parsed.data.buybackRequestId)
    .maybeSingle();

  if (!req || req.user_id !== auth.userId) {
    return { status: 'error', message: 'You are not authorized to edit this request.' };
  }

  const currentStatus = req.status as BuybackStatus;
  if (!CUSTOMER_EDITABLE_BUYBACK_STATUSES.has(currentStatus)) {
    return {
      status: 'error',
      message: `Buyback requests in "${currentStatus.replace(/_/g, ' ')}" status can no longer be edited. Please contact support if details changed.`,
    };
  }

  if (!isServiceRoleConfigured()) {
    return {
      status: 'error',
      message: 'Editing is temporarily unavailable because server role configuration is missing.',
    };
  }

  const admin = createAdminSupabaseClient();
  const { data: updated, error: updErr } = await admin
    .from('buyback_requests')
    .update({
      condition_summary: parsed.data.conditionSummary,
      fault_description: parsed.data.faultDescription,
      missing_parts: parsed.data.missingParts || null,
      expected_price_bdt: parsed.data.expectedPriceBdt,
      pickup_preference: parsed.data.pickupPreference,
      contact_name: parsed.data.contactName,
      contact_phone: parsed.data.contactPhone,
      contact_email: parsed.data.contactEmail || null,
      collection_address: parsed.data.collectionAddress,
    })
    .eq('id', req.id)
    .eq('user_id', auth.userId)
    .eq('status', currentStatus)
    .select('id')
    .maybeSingle();

  if (updErr) {
    return { status: 'error', message: updErr.message || 'Could not update buyback request.' };
  }
  if (!updated) {
    return {
      status: 'error',
      message: 'This request changed status just now and can no longer be edited. Please refresh.',
    };
  }

  await admin.from('buyback_status_history').insert({
    buyback_request_id: req.id,
    from_status: currentStatus,
    to_status: currentStatus,
    note: 'Submission details updated by customer prior to quotation.',
    changed_by: auth.userId,
  });

  await writeAuditLog({
    actorId: auth.userId,
    action: 'buyback_updated_by_customer',
    entityType: 'buyback_request',
    entityId: req.id,
    oldValues: { status: currentStatus },
    newValues: {
      status: currentStatus,
      reference_code: req.reference_code,
      expected_price_bdt: parsed.data.expectedPriceBdt,
      pickup_preference: parsed.data.pickupPreference,
    },
  });

  revalidatePath('/track-request');
  revalidatePath('/dashboard');
  revalidatePath('/admin/buybacks');
  revalidatePath(`/admin/buybacks/${req.id}`);
  return {
    status: 'success',
    message: `Buyback request ${req.reference_code} updated successfully.`,
  };
}

export async function respondToQuotationAction(
  _prevState: BuybackActionState,
  formData: FormData
): Promise<BuybackActionState> {
  if (!isSupabaseConfigured()) {
    return { status: 'error', message: 'Supabase is not configured.' };
  }
  const auth = await getServerAuthContext();
  if (!auth.userId) {
    return { status: 'error', message: 'Please sign in to respond to a quotation.' };
  }

  const parsed = quotationDecisionSchema.safeParse({
    quotationId: formData.get('quotationId'),
    buybackRequestId: formData.get('buybackRequestId'),
    decision: formData.get('decision'),
    rejectionReason: String(formData.get('rejectionReason') ?? ''),
  });
  if (!parsed.success) {
    return { status: 'error', message: 'Invalid quotation response.' };
  }

  const supabase = await createServerSupabaseClient();
  const { quotationId, buybackRequestId, decision, rejectionReason } = parsed.data;

  // Verify ownership strictly on the server
  const { data: req } = await supabase
    .from('buyback_requests')
    .select('id, user_id, status, reference_code')
    .eq('id', buybackRequestId)
    .maybeSingle();

  if (!req || req.user_id !== auth.userId) {
    return { status: 'error', message: 'You are not authorized to decide on this request.' };
  }

  const { data: quote } = await supabase
    .from('quotations')
    .select('id, buyback_request_id, stage, status, offered_amount_bdt')
    .eq('id', quotationId)
    .maybeSingle();

  if (!quote || quote.buyback_request_id !== buybackRequestId) {
    return { status: 'error', message: 'Quotation not found for this request.' };
  }
  if (quote.stage !== 'final' || quote.status !== 'pending') {
    return {
      status: 'error',
      message: 'Only pending final post-inspection quotations can be accepted or rejected.',
    };
  }

  const targetStatus: BuybackStatus =
    decision === 'accepted' ? 'offer_accepted' : 'offer_rejected';

  if (!canTransitionBuybackStatus(req.status as BuybackStatus, targetStatus)) {
    return {
      status: 'error',
      message: `Cannot transition request from "${req.status}" to "${targetStatus}".`,
    };
  }

  // Record explicit customer decision under RLS
  const { error: decErr } = await supabase.from('quotation_decisions').insert({
    quotation_id: quotationId,
    buyback_request_id: buybackRequestId,
    decision,
    decided_by: auth.userId,
    rejection_reason: decision === 'rejected' ? rejectionReason || null : null,
  });

  if (decErr) {
    return { status: 'error', message: decErr.message };
  }

  // Server-only state update (customers cannot update buyback_requests/quotations directly via RLS)
  if (!isServiceRoleConfigured()) {
    return {
      status: 'error',
      message: 'Decision recorded, but server role key is missing to finalize status transition.',
    };
  }

  const admin = createAdminSupabaseClient();
  await Promise.all([
    admin.from('quotations').update({ status: decision }).eq('id', quotationId),
    admin.from('buyback_requests').update({ status: targetStatus }).eq('id', buybackRequestId),
    admin.from('buyback_status_history').insert({
      buyback_request_id: buybackRequestId,
      from_status: req.status,
      to_status: targetStatus,
      note:
        decision === 'accepted'
          ? `Customer accepted final offer of BDT ${quote.offered_amount_bdt}.`
          : `Customer rejected final offer.${rejectionReason ? ` Reason: ${rejectionReason}` : ''}`,
      changed_by: auth.userId,
    }),
  ]);

  await writeAuditLog({
    actorId: auth.userId,
    action:
      decision === 'accepted' ? 'buyback_quotation_accepted' : 'buyback_quotation_rejected',
    entityType: 'buyback_request',
    entityId: buybackRequestId,
    oldValues: { status: req.status },
    newValues: {
      status: targetStatus,
      reference_code: req.reference_code,
      quotation_id: quotationId,
      offered_amount_bdt: Number(quote.offered_amount_bdt),
      decision,
      has_rejection_reason: Boolean(rejectionReason),
    },
  });

  revalidatePath('/track-request');
  revalidatePath('/dashboard');
  revalidatePath(`/admin/buybacks/${buybackRequestId}`);
  revalidatePath('/admin/buybacks');
  revalidatePath('/admin/inspections');
  revalidatePath(`/admin/inspections/${buybackRequestId}`);

  return {
    status: 'success',
    message:
      decision === 'accepted'
        ? 'Final offer accepted. Our team will proceed with payout verification.'
        : 'Final offer rejected. Your device will NOT be harvested and will follow return-shipping terms.',
  };
}

// ============================================================================
// STAFF / ADMIN SERVER ACTIONS (Strictly gated by isStaff on server)
// ============================================================================

export async function updateBuybackStatusAction(
  _prevState: BuybackActionState,
  formData: FormData
): Promise<BuybackActionState> {
  const staff = await getVerifiedStaffContext();
  if (!staff) return { status: 'error', message: 'Unauthorized: staff privileges required.' };

  const parsed = updateBuybackStatusSchema.safeParse({
    buybackRequestId: formData.get('buybackRequestId'),
    toStatus: formData.get('toStatus'),
    note: String(formData.get('note') ?? ''),
  });
  if (!parsed.success) {
    return { status: 'error', message: 'Invalid status transition input.' };
  }

  const supabase = await createServerSupabaseClient();
  const { data: req } = await supabase
    .from('buyback_requests')
    .select('id, user_id, status, reference_code')
    .eq('id', parsed.data.buybackRequestId)
    .maybeSingle();

  if (!req) return { status: 'error', message: 'Buyback request not found.' };

  const fromStatus = req.status as BuybackStatus;
  if (!canTransitionBuybackStatus(fromStatus, parsed.data.toStatus)) {
    return {
      status: 'error',
      message: `Invalid workflow transition: ${fromStatus} → ${parsed.data.toStatus}.`,
    };
  }

  const { error } = await supabase
    .from('buyback_requests')
    .update({ status: parsed.data.toStatus })
    .eq('id', req.id);
  if (error) return { status: 'error', message: error.message };

  await supabase.from('buyback_status_history').insert({
    buyback_request_id: req.id,
    from_status: fromStatus,
    to_status: parsed.data.toStatus,
    note: parsed.data.note || `Status updated by staff to ${parsed.data.toStatus}.`,
    changed_by: staff.userId,
  });

  await writeAuditLog({
    actorId: staff.userId,
    action: 'buyback_status_updated',
    entityType: 'buyback_request',
    entityId: req.id,
    oldValues: { status: fromStatus },
    newValues: {
      status: parsed.data.toStatus,
      reference_code: req.reference_code,
      has_note: Boolean(parsed.data.note),
    },
  });

  await notifyCustomer({
    userId: req.user_id,
    title: `Buyback ${req.reference_code} updated`,
    body: `Status changed to ${parsed.data.toStatus.replace(/_/g, ' ')}.${parsed.data.note ? ` ${parsed.data.note}` : ''}`,
    eventType: 'buyback_status_changed',
    entityId: req.id,
  });

  revalidatePath(`/admin/buybacks/${req.id}`);
  revalidatePath('/admin/buybacks');
  revalidatePath('/admin/inspections');
  revalidatePath(`/admin/inspections/${req.id}`);
  revalidatePath('/track-request');
  return { status: 'success', message: `Status updated to ${parsed.data.toStatus}.` };
}

export async function recordDeviceReceiptAction(
  _prevState: BuybackActionState,
  formData: FormData
): Promise<BuybackActionState> {
  const staff = await getVerifiedStaffContext();
  if (!staff) return { status: 'error', message: 'Unauthorized.' };

  const parsed = deviceReceiptSchema.safeParse({
    buybackRequestId: formData.get('buybackRequestId'),
    receiptMethod: formData.get('receiptMethod'),
    courierOrCollector: String(formData.get('courierOrCollector') ?? ''),
    trackingReference: String(formData.get('trackingReference') ?? ''),
    packageCondition: formData.get('packageCondition'),
    notes: String(formData.get('notes') ?? ''),
  });
  if (!parsed.success) {
    return { status: 'error', message: 'Please check the receipt fields.' };
  }

  const supabase = await createServerSupabaseClient();
  const { data: req } = await supabase
    .from('buyback_requests')
    .select('id, user_id, status, reference_code')
    .eq('id', parsed.data.buybackRequestId)
    .maybeSingle();
  if (!req) return { status: 'error', message: 'Buyback request not found.' };

  const { error } = await supabase.from('device_receipts').upsert(
    {
      buyback_request_id: req.id,
      receipt_method: parsed.data.receiptMethod,
      courier_or_collector: parsed.data.courierOrCollector || null,
      tracking_reference: parsed.data.trackingReference || null,
      package_condition: parsed.data.packageCondition,
      received_by: staff.userId,
      notes: parsed.data.notes || '',
    },
    { onConflict: 'buyback_request_id' }
  );
  if (error) return { status: 'error', message: error.message };

  const transitionedToReceived = canTransitionBuybackStatus(req.status as BuybackStatus, 'received');
  if (transitionedToReceived) {
    const { error: statusErr } = await supabase
      .from('buyback_requests')
      .update({ status: 'received' })
      .eq('id', req.id);
    if (statusErr) {
      console.error('Buyback status update to received failed:', statusErr.message);
    }
    const { error: histErr } = await supabase.from('buyback_status_history').insert({
      buyback_request_id: req.id,
      from_status: req.status,
      to_status: 'received',
      note: `Device received at Dhaka hub (${parsed.data.packageCondition}).`,
      changed_by: staff.userId,
    });
    if (histErr) {
      console.error('Buyback status history insert (received) failed:', histErr.message);
    }
    await notifyCustomer({
      userId: req.user_id,
      title: `Device received (${req.reference_code})`,
      body: 'Your device has arrived at our Dhaka recovery hub and is queued for inspection.',
      eventType: 'buyback_received',
      entityId: req.id,
    });
  }

  await writeAuditLog({
    actorId: staff.userId,
    action: 'buyback_receipt_recorded',
    entityType: 'buyback_request',
    entityId: req.id,
    oldValues: { status: req.status },
    newValues: {
      status: transitionedToReceived ? 'received' : req.status,
      reference_code: req.reference_code,
      receipt_method: parsed.data.receiptMethod,
      package_condition: parsed.data.packageCondition,
      has_tracking_reference: Boolean(parsed.data.trackingReference),
    },
  });

  revalidatePath(`/admin/buybacks/${req.id}`);
  revalidatePath('/admin/buybacks');
  revalidatePath('/admin/inspections');
  revalidatePath(`/admin/inspections/${req.id}`);
  return { status: 'success', message: 'Hub receipt recorded.' };
}

export async function saveDeviceInspectionAction(
  _prevState: BuybackActionState,
  formData: FormData
): Promise<BuybackActionState> {
  const staff = await getVerifiedStaffContext();
  if (!staff) return { status: 'error', message: 'Unauthorized.' };

  const parsed = deviceInspectionSchema.safeParse({
    buybackRequestId: formData.get('buybackRequestId'),
    receivedCondition: formData.get('receivedCondition'),
    physicalDamage: String(formData.get('physicalDamage') ?? ''),
    powerStatus: formData.get('powerStatus'),
    functionalTestResults: String(formData.get('functionalTestResults') ?? ''),
    missingComponents: String(formData.get('missingComponents') ?? ''),
    restrictedDeviceIdentifier: String(formData.get('restrictedDeviceIdentifier') ?? ''),
    ownershipVerified: formData.get('ownershipVerified') === 'on',
    ownershipVerificationNotes: String(formData.get('ownershipVerificationNotes') ?? ''),
    batterySafetyOk: formData.get('batterySafetyOk') === 'on',
    estimatedSalvageNotes: String(formData.get('estimatedSalvageNotes') ?? ''),
    inspectionNotes: String(formData.get('inspectionNotes') ?? ''),
  });
  if (!parsed.success) {
    return { status: 'error', message: 'Please complete required inspection fields.' };
  }

  const supabase = await createServerSupabaseClient();
  const { data: req } = await supabase
    .from('buyback_requests')
    .select('id, status, reference_code')
    .eq('id', parsed.data.buybackRequestId)
    .maybeSingle();
  if (!req) return { status: 'error', message: 'Buyback request not found.' };

  const { error } = await supabase.from('device_inspections').upsert(
    {
      buyback_request_id: req.id,
      inspector_id: staff.userId,
      received_condition: parsed.data.receivedCondition,
      physical_damage: parsed.data.physicalDamage || '',
      power_status: parsed.data.powerStatus,
      functional_test_results: parsed.data.functionalTestResults || '',
      missing_components: parsed.data.missingComponents || '',
      restricted_device_identifier: parsed.data.restrictedDeviceIdentifier || null,
      ownership_verified: parsed.data.ownershipVerified,
      ownership_verification_notes: parsed.data.ownershipVerificationNotes || '',
      battery_safety_ok: parsed.data.batterySafetyOk,
      estimated_salvage_notes: parsed.data.estimatedSalvageNotes || '',
      inspection_notes: parsed.data.inspectionNotes || '',
    },
    { onConflict: 'buyback_request_id' }
  );
  if (error) return { status: 'error', message: error.message };

  const transitionedToInspecting = canTransitionBuybackStatus(
    req.status as BuybackStatus,
    'inspecting'
  );
  if (transitionedToInspecting) {
    const { error: statusErr } = await supabase
      .from('buyback_requests')
      .update({ status: 'inspecting' })
      .eq('id', req.id);
    if (statusErr) {
      console.error('Buyback status update to inspecting failed:', statusErr.message);
    }
    const { error: histErr } = await supabase.from('buyback_status_history').insert({
      buyback_request_id: req.id,
      from_status: req.status,
      to_status: 'inspecting',
      note: 'Technical inspection logged by staff.',
      changed_by: staff.userId,
    });
    if (histErr) {
      console.error('Buyback status history insert (inspecting) failed:', histErr.message);
    }
  }

  // Strictly omit restrictedDeviceIdentifier (IMEI/serial) and private notes from audit metadata
  await writeAuditLog({
    actorId: staff.userId,
    action: 'buyback_inspection_saved',
    entityType: 'buyback_request',
    entityId: req.id,
    oldValues: { status: req.status },
    newValues: {
      status: transitionedToInspecting ? 'inspecting' : req.status,
      reference_code: req.reference_code,
      ownership_verified: parsed.data.ownershipVerified,
      battery_safety_ok: parsed.data.batterySafetyOk,
      has_restricted_identifier: Boolean(parsed.data.restrictedDeviceIdentifier),
    },
  });

  revalidatePath(`/admin/buybacks/${req.id}`);
  revalidatePath('/admin/buybacks');
  revalidatePath('/admin/inspections');
  revalidatePath(`/admin/inspections/${req.id}`);
  return { status: 'success', message: 'Restricted inspection record saved.' };
}

export async function createQuotationAction(
  _prevState: BuybackActionState,
  formData: FormData
): Promise<BuybackActionState> {
  const staff = await getVerifiedStaffContext();
  if (!staff) return { status: 'error', message: 'Unauthorized.' };

  const parsed = createQuotationSchema.safeParse({
    buybackRequestId: formData.get('buybackRequestId'),
    stage: formData.get('stage'),
    offeredAmountBdt: Number(formData.get('offeredAmountBdt')),
    quotationNotes: String(formData.get('quotationNotes') ?? ''),
    changeExplanation: String(formData.get('changeExplanation') ?? ''),
    inspectionSummary: String(formData.get('inspectionSummary') ?? ''),
    shippingResponsibility: formData.get('shippingResponsibility'),
    validDays: Number(formData.get('validDays') ?? 7),
  });
  if (!parsed.success) {
    return {
      status: 'error',
      message: 'Please review the quotation amount and notes.',
      fieldErrors: fieldErrorsFromZod(parsed.error.issues),
    };
  }

  const supabase = await createServerSupabaseClient();
  const { data: req } = await supabase
    .from('buyback_requests')
    .select('id, user_id, status, reference_code')
    .eq('id', parsed.data.buybackRequestId)
    .maybeSingle();
  if (!req) return { status: 'error', message: 'Buyback request not found.' };

  const targetStatus: BuybackStatus =
    parsed.data.stage === 'initial' ? 'initial_quoted' : 'final_offered';

  if (!canTransitionBuybackStatus(req.status as BuybackStatus, targetStatus)) {
    return {
      status: 'error',
      message: `Cannot send a ${parsed.data.stage} quotation while request status is "${req.status}".`,
    };
  }

  // Supersede any existing pending quote of the same stage to respect uq_one_pending_final_quote_per_buyback
  const { data: supersededQuotes } = await supabase
    .from('quotations')
    .update({ status: 'superseded' })
    .eq('buyback_request_id', req.id)
    .eq('stage', parsed.data.stage)
    .eq('status', 'pending')
    .select('id');

  const isRevision = Array.isArray(supersededQuotes) && supersededQuotes.length > 0;
  const validUntil = new Date(Date.now() + parsed.data.validDays * 86400_000).toISOString();

  const { error: qErr } = await supabase.from('quotations').insert({
    buyback_request_id: req.id,
    stage: parsed.data.stage,
    offered_amount_bdt: parsed.data.offeredAmountBdt,
    currency: 'BDT',
    quotation_notes: parsed.data.quotationNotes || '',
    change_explanation: parsed.data.changeExplanation || null,
    inspection_summary: parsed.data.inspectionSummary || null,
    shipping_responsibility: parsed.data.shippingResponsibility,
    valid_until: validUntil,
    status: 'pending',
    created_by: staff.userId,
  });
  if (qErr) return { status: 'error', message: qErr.message };

  const { error: qStatusErr } = await supabase
    .from('buyback_requests')
    .update({ status: targetStatus })
    .eq('id', req.id);
  if (qStatusErr) {
    return { status: 'error', message: qStatusErr.message };
  }
  const { error: qHistErr } = await supabase.from('buyback_status_history').insert({
    buyback_request_id: req.id,
    from_status: req.status,
    to_status: targetStatus,
    note: `${isRevision ? 'Revised ' : ''}${parsed.data.stage === 'initial' ? 'initial estimate' : 'final offer'} of BDT ${parsed.data.offeredAmountBdt} sent to customer.`,
    changed_by: staff.userId,
  });
  if (qHistErr) {
    console.error('Buyback status history insert (quotation) failed:', qHistErr.message);
  }

  await writeAuditLog({
    actorId: staff.userId,
    action: isRevision ? 'buyback_quotation_updated' : 'buyback_quotation_created',
    entityType: 'buyback_request',
    entityId: req.id,
    oldValues: { status: req.status },
    newValues: {
      status: targetStatus,
      reference_code: req.reference_code,
      stage: parsed.data.stage,
      offered_amount_bdt: parsed.data.offeredAmountBdt,
      shipping_responsibility: parsed.data.shippingResponsibility,
      valid_days: parsed.data.validDays,
      is_revision: isRevision,
    },
  });

  await notifyCustomer({
    userId: req.user_id,
    title:
      parsed.data.stage === 'initial'
        ? `${isRevision ? 'Revised initial estimate' : 'Initial estimate ready'} (${req.reference_code})`
        : `${isRevision ? 'Revised final offer' : 'Final offer ready'} (${req.reference_code})`,
    body: `An offer of BDT ${parsed.data.offeredAmountBdt} is ready to review on Track Request.`,
    eventType: isRevision ? 'buyback_quotation_updated' : 'buyback_quotation_sent',
    entityId: req.id,
  });

  revalidatePath(`/admin/buybacks/${req.id}`);
  revalidatePath('/admin/buybacks');
  revalidatePath('/admin/inspections');
  revalidatePath(`/admin/inspections/${req.id}`);
  revalidatePath('/track-request');
  return { status: 'success', message: 'Quotation sent and customer notified.' };
}

export async function createRecoveryRecordAction(
  _prevState: BuybackActionState,
  formData: FormData
): Promise<BuybackActionState> {
  const staff = await getVerifiedStaffContext();
  if (!staff) return { status: 'error', message: 'Unauthorized.' };

  const parsed = recoveryRecordSchema.safeParse({
    buybackRequestId: formData.get('buybackRequestId'),
    acquisitionCostBdt: Number(formData.get('acquisitionCostBdt')),
    recoveryLaborCostBdt: Number(formData.get('recoveryLaborCostBdt')),
    notes: String(formData.get('notes') ?? ''),
  });
  if (!parsed.success) {
    return { status: 'error', message: 'Invalid recovery batch inputs.' };
  }

  const supabase = await createServerSupabaseClient();
  const { data: req } = await supabase
    .from('buyback_requests')
    .select('id, status, reference_code')
    .eq('id', parsed.data.buybackRequestId)
    .maybeSingle();
  if (!req) return { status: 'error', message: 'Buyback request not found.' };

  if (!isEligibleForComponentRecovery(req.status as BuybackStatus)) {
    return {
      status: 'error',
      message: `Blocked: Only PAID or RECOVERED devices may enter component recovery (current status: ${req.status}).`,
    };
  }

  const { error } = await supabase.from('recovery_records').insert({
    buyback_request_id: req.id,
    inspector_id: staff.userId,
    acquisition_cost_bdt: parsed.data.acquisitionCostBdt,
    recovery_labor_cost_bdt: parsed.data.recoveryLaborCostBdt,
    purchase_verified: true,
    notes: parsed.data.notes || '',
  });
  if (error) return { status: 'error', message: error.message };

  const transitionedToRecovered = req.status === 'paid';
  if (transitionedToRecovered) {
    const { error: recStatusErr } = await supabase
      .from('buyback_requests')
      .update({ status: 'recovered' })
      .eq('id', req.id);
    if (recStatusErr) {
      console.error('Buyback status update to recovered failed:', recStatusErr.message);
    }
    const { error: recHistErr } = await supabase.from('buyback_status_history').insert({
      buyback_request_id: req.id,
      from_status: 'paid',
      to_status: 'recovered',
      note: 'Purchase verified; recovery batch opened.',
      changed_by: staff.userId,
    });
    if (recHistErr) {
      console.error('Buyback status history insert (recovered) failed:', recHistErr.message);
    }
  }

  await writeAuditLog({
    actorId: staff.userId,
    action: 'buyback_recovery_opened',
    entityType: 'buyback_request',
    entityId: req.id,
    oldValues: { status: req.status },
    newValues: {
      status: transitionedToRecovered ? 'recovered' : req.status,
      reference_code: req.reference_code,
      acquisition_cost_bdt: parsed.data.acquisitionCostBdt,
      recovery_labor_cost_bdt: parsed.data.recoveryLaborCostBdt,
      purchase_verified: true,
    },
  });

  revalidatePath(`/admin/buybacks/${req.id}`);
  return { status: 'success', message: 'Recovery batch created.' };
}

export async function addRecoveredComponentAction(
  _prevState: BuybackActionState,
  formData: FormData
): Promise<BuybackActionState> {
  const staff = await getVerifiedStaffContext();
  if (!staff) return { status: 'error', message: 'Unauthorized.' };

  const parsed = recoveredComponentSchema.safeParse({
    recoveryRecordId: formData.get('recoveryRecordId'),
    buybackRequestId: formData.get('buybackRequestId'),
    componentName: formData.get('componentName'),
    categoryId: String(formData.get('categoryId') ?? ''),
    quantity: Number(formData.get('quantity')),
    conditionGrade: formData.get('conditionGrade'),
    testStatus: formData.get('testStatus'),
    testNotes: String(formData.get('testNotes') ?? ''),
    allocatedCostBdt: Number(formData.get('allocatedCostBdt') ?? 0),
  });
  if (!parsed.success) {
    return { status: 'error', message: 'Please review the component details.' };
  }

  const supabase = await createServerSupabaseClient();
  const { data: inserted, error } = await supabase
    .from('recovered_components')
    .insert({
      recovery_record_id: parsed.data.recoveryRecordId,
      component_name: parsed.data.componentName,
      category_id: parsed.data.categoryId || null,
      quantity: parsed.data.quantity,
      condition_grade: parsed.data.conditionGrade,
      test_status: parsed.data.testStatus,
      test_notes: parsed.data.testNotes || '',
      allocated_cost_bdt: parsed.data.allocatedCostBdt,
      added_to_inventory: false,
    })
    .select('id')
    .single();
  if (error) return { status: 'error', message: error.message };

  await writeAuditLog({
    actorId: staff.userId,
    action: 'buyback_recovered_component_added',
    entityType: 'buyback_request',
    entityId: parsed.data.buybackRequestId,
    newValues: {
      recovery_record_id: parsed.data.recoveryRecordId,
      component_id: inserted?.id ?? null,
      component_name: parsed.data.componentName,
      quantity: parsed.data.quantity,
      condition_grade: parsed.data.conditionGrade,
      test_status: parsed.data.testStatus,
      allocated_cost_bdt: parsed.data.allocatedCostBdt,
    },
  });

  revalidatePath(`/admin/buybacks/${parsed.data.buybackRequestId}`);
  return { status: 'success', message: 'Recovered component logged.' };
}

/**
 * Staff-only private inspection evidence upload into the `inspection-evidence` bucket
 * (max 8 MB, JPEG/PNG/WebP/PDF, max 10 files per device inspection).
 * Paths are persisted on `device_inspections.evidence_paths` and NEVER exposed to customers.
 */
export async function uploadInspectionEvidenceAction(
  _prevState: BuybackActionState,
  formData: FormData
): Promise<BuybackActionState> {
  const staff = await getVerifiedStaffContext();
  if (!staff) return { status: 'error', message: 'Unauthorized: staff privileges required.' };

  const buybackRequestId = String(formData.get('buybackRequestId') ?? '').trim();
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(buybackRequestId)) {
    return { status: 'error', message: 'Invalid buyback request identifier.' };
  }

  const file = formData.get('evidence');
  if (!(file instanceof File) || file.size <= 0) {
    return { status: 'error', message: 'Select an image or PDF file to upload.' };
  }

  const check = validateInspectionEvidenceMeta({
    name: file.name,
    type: file.type,
    size: file.size,
  });
  if (!check.valid) {
    return { status: 'error', message: check.error };
  }

  const supabase = await createServerSupabaseClient();
  const [reqRes, inspRes] = await Promise.all([
    supabase
      .from('buyback_requests')
      .select('id, reference_code')
      .eq('id', buybackRequestId)
      .maybeSingle(),
    supabase
      .from('device_inspections')
      .select('id, evidence_paths')
      .eq('buyback_request_id', buybackRequestId)
      .maybeSingle(),
  ]);

  if (!reqRes.data) {
    return { status: 'error', message: 'Buyback request not found.' };
  }
  if (!inspRes.data) {
    return {
      status: 'error',
      message: 'Save the technical inspection record first before attaching private evidence files.',
    };
  }

  const existingPaths = Array.isArray(inspRes.data.evidence_paths)
    ? (inspRes.data.evidence_paths as unknown[]).filter((p): p is string => typeof p === 'string')
    : [];

  if (existingPaths.length >= INSPECTION_EVIDENCE_MAX_COUNT) {
    return {
      status: 'error',
      message: `Maximum of ${INSPECTION_EVIDENCE_MAX_COUNT} evidence files reached for this inspection.`,
    };
  }

  const ext = safeEvidenceExt(file.name, file.type);
  const storagePath = `${buybackRequestId}/${crypto.randomUUID()}.${ext}`;
  const bytes = new Uint8Array(await file.arrayBuffer());

  const { error: uploadErr } = await supabase.storage
    .from('inspection-evidence')
    .upload(storagePath, bytes, {
      contentType: file.type,
      upsert: false,
    });

  if (uploadErr) {
    return { status: 'error', message: `Evidence upload failed: ${uploadErr.message}` };
  }

  const nextPaths = [...existingPaths, storagePath];
  const { error: updErr } = await supabase
    .from('device_inspections')
    .update({ evidence_paths: nextPaths })
    .eq('id', inspRes.data.id);

  if (updErr) {
    // Clean up orphaned object so private bucket stays tidy
    await supabase.storage.from('inspection-evidence').remove([storagePath]);
    return { status: 'error', message: `Could not link evidence file: ${updErr.message}` };
  }

  await writeAuditLog({
    actorId: staff.userId,
    action: 'buyback_inspection_evidence_uploaded',
    entityType: 'buyback_request',
    entityId: buybackRequestId,
    newValues: {
      reference_code: reqRes.data.reference_code,
      mime_type: file.type,
      size_bytes: file.size,
      total_evidence_count: nextPaths.length,
    },
  });

  revalidatePath(`/admin/buybacks/${buybackRequestId}`);
  revalidatePath(`/admin/inspections/${buybackRequestId}`);
  return { status: 'success', message: 'Private inspection evidence uploaded.' };
}

export async function removeInspectionEvidenceAction(
  _prevState: BuybackActionState,
  formData: FormData
): Promise<BuybackActionState> {
  const staff = await getVerifiedStaffContext();
  if (!staff) return { status: 'error', message: 'Unauthorized: staff privileges required.' };

  const buybackRequestId = String(formData.get('buybackRequestId') ?? '').trim();
  const storagePath = String(formData.get('storagePath') ?? '').trim();

  if (
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(buybackRequestId) ||
    !storagePath ||
    !storagePath.startsWith(`${buybackRequestId}/`) ||
    storagePath.includes('..')
  ) {
    return { status: 'error', message: 'Invalid evidence path.' };
  }

  const supabase = await createServerSupabaseClient();
  const { data: insp } = await supabase
    .from('device_inspections')
    .select('id, evidence_paths')
    .eq('buyback_request_id', buybackRequestId)
    .maybeSingle();

  if (!insp) return { status: 'error', message: 'Inspection record not found.' };

  const existingPaths = Array.isArray(insp.evidence_paths)
    ? (insp.evidence_paths as unknown[]).filter((p): p is string => typeof p === 'string')
    : [];
  if (!existingPaths.includes(storagePath)) {
    return { status: 'error', message: 'Evidence file is not attached to this inspection.' };
  }

  const { error: rmErr } = await supabase.storage.from('inspection-evidence').remove([storagePath]);
  if (rmErr) {
    return { status: 'error', message: `Could not delete evidence file: ${rmErr.message}` };
  }

  const nextPaths = existingPaths.filter((p) => p !== storagePath);
  const { error: updErr } = await supabase
    .from('device_inspections')
    .update({ evidence_paths: nextPaths })
    .eq('id', insp.id);

  if (updErr) {
    return { status: 'error', message: `File deleted from storage, but DB update failed: ${updErr.message}` };
  }

  await writeAuditLog({
    actorId: staff.userId,
    action: 'buyback_inspection_evidence_removed',
    entityType: 'buyback_request',
    entityId: buybackRequestId,
    newValues: { total_evidence_count: nextPaths.length },
  });

  revalidatePath(`/admin/buybacks/${buybackRequestId}`);
  revalidatePath(`/admin/inspections/${buybackRequestId}`);
  return { status: 'success', message: 'Inspection evidence removed.' };
}
