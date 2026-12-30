import { unstable_noStore as noStore } from 'next/cache';
import { getServerAuthContext } from '@/lib/auth/session';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { isMissingMessagingTableError, type ThreadEntityType } from './validation';

export interface ConversationMessageRow {
  id: string;
  threadId: string;
  senderRole: 'customer' | 'staff';
  body: string;
  isReadByCustomer: boolean;
  isReadByStaff: boolean;
  createdAt: string;
}

export interface ConversationThreadView {
  id: string;
  userId: string;
  entityType: ThreadEntityType;
  entityId: string | null;
  entityReference: string | null;
  subject: string;
  status: 'open' | 'closed';
  lastMessageAt: string;
  unreadCount: number;
  messages: ConversationMessageRow[];
  customerName?: string;
}

export interface MessagingLoadResult {
  configured: boolean;
  migrationPending: boolean;
  error: string | null;
  threads: ConversationThreadView[];
}

export async function getCustomerConversationThreads(
  userId: string
): Promise<MessagingLoadResult> {
  noStore();
  if (!isSupabaseConfigured()) {
    return { configured: false, migrationPending: false, error: null, threads: [] };
  }

  const supabase = await createServerSupabaseClient();
  const { data: threadRows, error: threadErr } = await supabase
    .from('conversation_threads')
    .select('id, user_id, entity_type, entity_id, entity_reference, subject, status, last_message_at')
    .eq('user_id', userId)
    .order('last_message_at', { ascending: false })
    .limit(30);

  if (threadErr) {
    if (isMissingMessagingTableError(threadErr)) {
      return { configured: true, migrationPending: true, error: null, threads: [] };
    }
    return { configured: true, migrationPending: false, error: threadErr.message, threads: [] };
  }

  const ids = (threadRows ?? []).map((t) => String(t.id));
  if (ids.length === 0) {
    return { configured: true, migrationPending: false, error: null, threads: [] };
  }

  const { data: msgRows, error: msgErr } = await supabase
    .from('conversation_messages')
    .select('id, thread_id, sender_role, body, is_read_by_customer, is_read_by_staff, created_at')
    .in('thread_id', ids)
    .order('created_at', { ascending: true });

  if (msgErr) {
    return { configured: true, migrationPending: false, error: msgErr.message, threads: [] };
  }

  const msgMap = new Map<string, ConversationMessageRow[]>();
  for (const m of msgRows ?? []) {
    const row: ConversationMessageRow = {
      id: String(m.id),
      threadId: String(m.thread_id),
      senderRole: m.sender_role === 'staff' ? 'staff' : 'customer',
      body: String(m.body),
      isReadByCustomer: Boolean(m.is_read_by_customer),
      isReadByStaff: Boolean(m.is_read_by_staff),
      createdAt: String(m.created_at),
    };
    const arr = msgMap.get(row.threadId) ?? [];
    arr.push(row);
    msgMap.set(row.threadId, arr);
  }

  return {
    configured: true,
    migrationPending: false,
    error: null,
    threads: (threadRows ?? []).map((t) => {
      const messages = msgMap.get(String(t.id)) ?? [];
      return {
        id: String(t.id),
        userId: String(t.user_id),
        entityType: (t.entity_type as ThreadEntityType) ?? 'general',
        entityId: t.entity_id ? String(t.entity_id) : null,
        entityReference: t.entity_reference ? String(t.entity_reference) : null,
        subject: String(t.subject),
        status: t.status === 'closed' ? 'closed' : 'open',
        lastMessageAt: String(t.last_message_at),
        unreadCount: messages.filter((m) => m.senderRole === 'staff' && !m.isReadByCustomer).length,
        messages,
      };
    }),
  };
}

export async function getAdminConversationThreads(): Promise<MessagingLoadResult> {
  noStore();
  if (!isSupabaseConfigured()) {
    return { configured: false, migrationPending: false, error: null, threads: [] };
  }

  const auth = await getServerAuthContext();
  if (!auth.userId || !auth.isStaff) {
    return { configured: true, migrationPending: false, error: 'Staff access required.', threads: [] };
  }

  const supabase = await createServerSupabaseClient();
  const { data: threadRows, error: threadErr } = await supabase
    .from('conversation_threads')
    .select(
      'id, user_id, entity_type, entity_id, entity_reference, subject, status, last_message_at, profiles(full_name)'
    )
    .order('last_message_at', { ascending: false })
    .limit(50);

  if (threadErr) {
    if (isMissingMessagingTableError(threadErr)) {
      return { configured: true, migrationPending: true, error: null, threads: [] };
    }
    return { configured: true, migrationPending: false, error: threadErr.message, threads: [] };
  }

  const ids = (threadRows ?? []).map((t) => String(t.id));
  if (ids.length === 0) {
    return { configured: true, migrationPending: false, error: null, threads: [] };
  }

  const { data: msgRows, error: msgErr } = await supabase
    .from('conversation_messages')
    .select('id, thread_id, sender_role, body, is_read_by_customer, is_read_by_staff, created_at')
    .in('thread_id', ids)
    .order('created_at', { ascending: true });

  if (msgErr) {
    return { configured: true, migrationPending: false, error: msgErr.message, threads: [] };
  }

  const msgMap = new Map<string, ConversationMessageRow[]>();
  for (const m of msgRows ?? []) {
    const row: ConversationMessageRow = {
      id: String(m.id),
      threadId: String(m.thread_id),
      senderRole: m.sender_role === 'staff' ? 'staff' : 'customer',
      body: String(m.body),
      isReadByCustomer: Boolean(m.is_read_by_customer),
      isReadByStaff: Boolean(m.is_read_by_staff),
      createdAt: String(m.created_at),
    };
    const arr = msgMap.get(row.threadId) ?? [];
    arr.push(row);
    msgMap.set(row.threadId, arr);
  }

  return {
    configured: true,
    migrationPending: false,
    error: null,
    threads: (threadRows ?? []).map((t) => {
      const messages = msgMap.get(String(t.id)) ?? [];
      const prof = t.profiles as { full_name?: string } | { full_name?: string }[] | null;
      const customerName = Array.isArray(prof)
        ? prof[0]?.full_name
        : prof?.full_name;
      return {
        id: String(t.id),
        userId: String(t.user_id),
        entityType: (t.entity_type as ThreadEntityType) ?? 'general',
        entityId: t.entity_id ? String(t.entity_id) : null,
        entityReference: t.entity_reference ? String(t.entity_reference) : null,
        subject: String(t.subject),
        status: t.status === 'closed' ? 'closed' : 'open',
        lastMessageAt: String(t.last_message_at),
        unreadCount: messages.filter((m) => m.senderRole === 'customer' && !m.isReadByStaff).length,
        messages,
        customerName: customerName || 'Customer',
      };
    }),
  };
}
