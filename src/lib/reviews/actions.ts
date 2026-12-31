'use server';

import { revalidatePath } from 'next/cache';
import { getServerAuthContext } from '@/lib/auth/session';
import { getVerifiedStaffContext } from '@/lib/auth/staff';
import { isMissingPhase4SchemaError } from '@/lib/preferences/validation';
import { writeAuditLog } from '@/lib/server/audit';
import {
  enforceRateLimit,
  formatRateLimitError,
  RATE_LIMIT_RULES,
} from '@/lib/server/rate-limit';
import { fieldErrorsFromZod } from '@/lib/server/validation';
import { createAdminSupabaseClient } from '@/lib/supabase/admin';
import { isServiceRoleConfigured, isSupabaseConfigured } from '@/lib/supabase/config';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { adminModerateReviewSchema, submitReviewSchema } from './validation';

export interface ReviewActionState {
  status: 'idle' | 'error' | 'success';
  message?: string;
  fieldErrors?: Record<string, string>;
}

export async function submitProductReviewAction(
  _prevState: ReviewActionState,
  formData: FormData
): Promise<ReviewActionState> {
  if (!isSupabaseConfigured()) {
    return { status: 'error', message: 'Supabase is not configured.' };
  }
  const auth = await getServerAuthContext();
  if (!auth.userId) {
    return { status: 'error', message: 'Please sign in to submit a verified review.' };
  }

  const rl = await enforceRateLimit(RATE_LIMIT_RULES.reviewSubmit, auth.userId);
  if (!rl.allowed) {
    return { status: 'error', message: formatRateLimitError(rl.retryAfterSeconds) };
  }

  const parsed = submitReviewSchema.safeParse({
    orderId: formData.get('orderId'),
    productId: formData.get('productId'),
    rating: Number(formData.get('rating')),
    title: String(formData.get('title') ?? ''),
    body: String(formData.get('body') ?? ''),
  });

  if (!parsed.success) {
    return {
      status: 'error',
      message: parsed.error.issues[0]?.message ?? 'Please review the highlighted fields.',
      fieldErrors: fieldErrorsFromZod(parsed.error.issues),
    };
  }

  const supabase = await createServerSupabaseClient();
  const { data: reviewId, error } = await supabase.rpc('submit_product_review', {
    p_order_id: parsed.data.orderId,
    p_product_id: parsed.data.productId,
    p_rating: parsed.data.rating,
    p_title: parsed.data.title,
    p_body: parsed.data.body,
  });

  if (error) {
    if (isMissingPhase4SchemaError(error, 'submit_product_review')) {
      return {
        status: 'error',
        message: 'Verified reviews unlock after applying draft migration 0014.',
      };
    }
    return {
      status: 'error',
      message:
        error.code === '23505'
          ? 'You have already submitted a review for this delivered order item.'
          : error.message,
    };
  }

  await writeAuditLog({
    actorId: auth.userId,
    action: 'product_review_submitted',
    entityType: 'product_review',
    entityId: String(reviewId),
    newValues: { product_id: parsed.data.productId, rating: parsed.data.rating, status: 'pending' },
  });

  revalidatePath('/admin/reviews');
  return {
    status: 'success',
    message: 'Thank you! Your verified review has been submitted for moderation before publishing.',
  };
}

export async function adminModerateReviewAction(
  _prevState: ReviewActionState,
  formData: FormData
): Promise<ReviewActionState> {
  const staff = await getVerifiedStaffContext();
  if (!staff || !staff.isAdmin || !isServiceRoleConfigured()) {
    return { status: 'error', message: 'Unauthorized: admin privileges required.' };
  }

  const parsed = adminModerateReviewSchema.safeParse({
    reviewId: formData.get('reviewId'),
    status: formData.get('status'),
    adminNotes: String(formData.get('adminNotes') ?? ''),
  });
  if (!parsed.success) {
    return { status: 'error', message: 'Invalid moderation input.' };
  }

  const admin = createAdminSupabaseClient();
  const { data: updated, error } = await admin
    .from('product_reviews')
    .update({
      status: parsed.data.status,
      admin_notes: parsed.data.adminNotes ?? '',
      moderated_by: staff.userId,
      moderated_at: new Date().toISOString(),
    })
    .eq('id', parsed.data.reviewId)
    .select('id, product_id')
    .maybeSingle();

  if (error || !updated) {
    return { status: 'error', message: error?.message ?? 'Review not found.' };
  }

  await writeAuditLog({
    actorId: staff.userId,
    action: `product_review_${parsed.data.status}`,
    entityType: 'product_review',
    entityId: updated.id,
    newValues: {
      status: parsed.data.status,
      has_admin_notes: Boolean(parsed.data.adminNotes?.trim()),
    },
  });

  revalidatePath('/admin/reviews');
  revalidatePath('/parts');
  return {
    status: 'success',
    message: `Review marked as ${parsed.data.status}.`,
  };
}
