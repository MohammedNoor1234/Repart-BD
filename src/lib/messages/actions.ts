'use server';

import { revalidatePath } from 'next/cache';
import { getServerAuthContext } from '@/lib/auth/session';
import { getVerifiedStaffContext } from '@/lib/auth/staff';
import { writeAuditLog } from '@/lib/server/audit';
import { writeUserNotification } from '@/lib/server/notifications';
import {
  RATE_LIMIT_RULES,
  enforceRateLimit,
  formatRateLimitError,
} from '@/lib/server/rate-limit';
import { fieldErrorsFromZod } from '@/lib/server/validation';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import {
  createThreadSchema,
  isMissingMessagingTableError,
  markThreadReadSchema,
  replyMessageSchema,
  resolveVerifiedThreadEntity,
} from './validation';

export interface MessageActionState {
  status: 'idle' | 'error' | 'success';
  message?: string;
  fieldErrors?: Record<string, string>;
}

/**
 * Creates a customer-owned conversation thread optionally linked to one of the caller's own
 * orders or buyback requests. Strictly prevents IDOR by verifying entity ownership server-side.
 */
export async function createConversationThreadAction(
  _prevState: MessageActionState,
  formData: FormData
): Promise<MessageActionState> {
  if (!isSupabaseConfigured()) {
    return { status: 'error', message: 'Supabase is not configured.' };
  }
  const auth = await getServerAuthContext();
  if (!auth.userId) {
    return { status: 'error', message: 'Please sign in to send a message.' };
  }

  const limit = await enforceRateLimit(RATE_LIMIT_RULES.contactSubmit, auth.userId);
  if (!limit.allowed) {
    return { status: 'error', message: formatRateLimitError(limit.retryAfterSeconds) };
  }

  const parsed = createThreadSchema.safeParse({
    entityType: formData.get('entityType') ?? 'general',
    entityId: String(formData.get('entityId') ?? ''),
    entityReference: String(formData.get('entityReference') ?? ''),
    subject: formData.get('subject'),
    body: formData.get('body'),
  });
  if (!parsed.success) {
    return {
      status: 'error',
      message: 'Please review the message fields.',
      fieldErrors: fieldErrorsFromZod(parsed.error.issues),
    };
  }

  const supabase = await createServerSupabaseClient();
  let verifiedReference: string | null = null;

  // Never trust client-provided entityReference; resolve strictly after ownership verification.
  if (parsed.data.entityType === 'order' && parsed.data.entityId) {
    const { data: order } = await supabase
      .from('orders')
      .select('id, user_id, order_number')
      .eq('id', parsed.data.entityId)
      .maybeSingle();
    if (!order || order.user_id !== auth.userId) {
      return { status: 'error', message: 'Referenced order not found in your account.' };
    }
    verifiedReference = String(order.order_number);
  } else if (parsed.data.entityType === 'buyback' && parsed.data.entityId) {
    const { data: bb } = await supabase
      .from('buyback_requests')
      .select('id, user_id, reference_code')
      .eq('id', parsed.data.entityId)
      .maybeSingle();
    if (!bb || bb.user_id !== auth.userId) {
      return { status: 'error', message: 'Referenced buyback request not found in your account.' };
    }
    verifiedReference = String(bb.reference_code);
  }

  const resolved = resolveVerifiedThreadEntity({
    entityType: parsed.data.entityType,
    entityId: parsed.data.entityId,
    verifiedReference,
  });

  const nowIso = new Date().toISOString();
  const { data: thread, error: tErr } = await supabase
    .from('conversation_threads')
    .insert({
      user_id: auth.userId,
      entity_type: resolved.entityType,
      entity_id: resolved.entityId,
      entity_reference: resolved.entityReference,
      subject: parsed.data.subject,
      status: 'open',
      last_message_at: nowIso,
    })
    .select('id')
    .single();

  if (tErr) {
    if (isMissingMessagingTableError(tErr)) {
      return {
        status: 'error',
        message: 'Two-way messaging requires migration 0011_customer_messages.sql to be approved and applied.',
      };
    }
    return { status: 'error', message: tErr.message || 'Could not start conversation.' };
  }

  const { error: mErr } = await supabase.from('conversation_messages').insert({
    thread_id: thread.id,
    sender_id: auth.userId,
    sender_role: 'customer',
    body: parsed.data.body,
    is_read_by_customer: true,
    is_read_by_staff: false,
  });

  if (mErr) {
    return { status: 'error', message: mErr.message || 'Thread created, but message failed to save.' };
  }

  revalidatePath('/dashboard');
  revalidatePath('/admin/messages');
  return { status: 'success', message: 'Message sent to the RePart BD team.' };
}

export async function postCustomerReplyAction(
  _prevState: MessageActionState,
  formData: FormData
): Promise<MessageActionState> {
  if (!isSupabaseConfigured()) {
    return { status: 'error', message: 'Supabase is not configured.' };
  }
  const auth = await getServerAuthContext();
  if (!auth.userId) {
    return { status: 'error', message: 'Please sign in to reply.' };
  }

  const limit = await enforceRateLimit(RATE_LIMIT_RULES.contactSubmit, auth.userId);
  if (!limit.allowed) {
    return { status: 'error', message: formatRateLimitError(limit.retryAfterSeconds) };
  }

  const parsed = replyMessageSchema.safeParse({
    threadId: formData.get('threadId'),
    body: formData.get('body'),
  });
  if (!parsed.success) {
    return { status: 'error', message: parsed.error.issues[0]?.message ?? 'Invalid reply.' };
  }

  const supabase = await createServerSupabaseClient();
  const { data: thread, error: tErr } = await supabase
    .from('conversation_threads')
    .select('id, user_id, status')
    .eq('id', parsed.data.threadId)
    .maybeSingle();

  if (tErr && isMissingMessagingTableError(tErr)) {
    return {
      status: 'error',
      message: 'Two-way messaging requires migration 0011_customer_messages.sql to be approved and applied.',
    };
  }
  if (!thread || thread.user_id !== auth.userId) {
    return { status: 'error', message: 'Conversation not found or unauthorized.' };
  }
  if (thread.status !== 'open') {
    return { status: 'error', message: 'This conversation is closed.' };
  }

  const { error: mErr } = await supabase.from('conversation_messages').insert({
    thread_id: thread.id,
    sender_id: auth.userId,
    sender_role: 'customer',
    body: parsed.data.body,
    is_read_by_customer: true,
    is_read_by_staff: false,
  });

  if (mErr) return { status: 'error', message: mErr.message };

  // Mark prior staff replies read strictly via scoped SECURITY DEFINER RPC.
  // Trigger trg_touch_conversation_thread_on_message bumps last_message_at automatically.
  await supabase.rpc('mark_thread_messages_read', { p_thread_id: thread.id });

  revalidatePath('/dashboard');
  revalidatePath('/admin/messages');
  return { status: 'success', message: 'Reply sent.' };
}

/**
 * Allows an authenticated customer (own thread) or staff member to mark ONLY their own
 * side's unread indicator via the scoped SECURITY DEFINER RPC in migration 0011.
 */
export async function markConversationReadAction(
  _prevState: MessageActionState,
  formData: FormData
): Promise<MessageActionState> {
  if (!isSupabaseConfigured()) {
    return { status: 'error', message: 'Supabase is not configured.' };
  }
  const auth = await getServerAuthContext();
  if (!auth.userId) {
    return { status: 'error', message: 'Please sign in to update message status.' };
  }

  const parsed = markThreadReadSchema.safeParse({
    threadId: formData.get('threadId'),
  });
  if (!parsed.success) {
    return { status: 'error', message: 'Invalid conversation identifier.' };
  }

  const supabase = await createServerSupabaseClient();
  const { error } = await supabase.rpc('mark_thread_messages_read', {
    p_thread_id: parsed.data.threadId,
  });

  if (error) {
    if (isMissingMessagingTableError(error)) {
      return {
        status: 'error',
        message: 'Two-way messaging requires migration 0011_customer_messages.sql to be approved and applied.',
      };
    }
    return { status: 'error', message: error.message || 'Could not mark messages as read.' };
  }

  revalidatePath('/dashboard');
  revalidatePath('/admin/messages');
  return { status: 'success', message: 'Marked as read.' };
}

export async function postStaffReplyAction(
  _prevState: MessageActionState,
  formData: FormData
): Promise<MessageActionState> {
  if (!isSupabaseConfigured()) {
    return { status: 'error', message: 'Supabase is not configured.' };
  }
  const staff = await getVerifiedStaffContext();
  if (!staff) {
    return { status: 'error', message: 'Unauthorized: staff privileges required.' };
  }

  const parsed = replyMessageSchema.safeParse({
    threadId: formData.get('threadId'),
    body: formData.get('body'),
  });
  if (!parsed.success) {
    return { status: 'error', message: parsed.error.issues[0]?.message ?? 'Invalid reply.' };
  }

  const supabase = await createServerSupabaseClient();
  const { data: thread, error: tErr } = await supabase
    .from('conversation_threads')
    .select('id, user_id, subject')
    .eq('id', parsed.data.threadId)
    .maybeSingle();

  if (tErr && isMissingMessagingTableError(tErr)) {
    return {
      status: 'error',
      message: 'Two-way messaging requires migration 0011_customer_messages.sql to be approved and applied.',
    };
  }
  if (!thread) {
    return { status: 'error', message: 'Conversation not found.' };
  }

  const { error: mErr } = await supabase.from('conversation_messages').insert({
    thread_id: thread.id,
    sender_id: staff.userId,
    sender_role: 'staff',
    body: parsed.data.body,
    is_read_by_customer: false,
    is_read_by_staff: true,
  });
  if (mErr) return { status: 'error', message: mErr.message };

  // Trigger bumps last_message_at; scoped RPC flips ONLY is_read_by_staff for staff callers.
  await supabase.rpc('mark_thread_messages_read', { p_thread_id: thread.id });

  await writeUserNotification({
    userId: String(thread.user_id),
    title: 'New reply from RePart BD Support',
    body: `Our team replied to "${String(thread.subject)}". Refresh your Dashboard Messages tab to read it.`,
    eventType: 'support_reply',
    entityType: 'conversation_thread',
    entityId: String(thread.id),
  });

  await writeAuditLog({
    actorId: staff.userId,
    action: 'conversation_staff_reply',
    entityType: 'conversation_thread',
    entityId: String(thread.id),
    newValues: { sender_role: 'staff' },
  });

  revalidatePath('/dashboard');
  revalidatePath('/admin/messages');
  return { status: 'success', message: 'Reply sent to customer.' };
}
