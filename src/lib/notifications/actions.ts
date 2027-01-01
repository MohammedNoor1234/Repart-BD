'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { getServerAuthContext } from '@/lib/auth/session';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { createServerSupabaseClient } from '@/lib/supabase/server';

export interface NotificationActionState {
  status: 'idle' | 'error' | 'success';
  message?: string;
  updatedCount?: number;
}

const notificationIdSchema = z.string().uuid();

/**
 * Marks a single notification owned by the authenticated user as read.
 * Enforces ownership both in the query predicate and via PostgreSQL RLS
 * policy `"Users update own notifications"` (migration 0002).
 */
export async function markNotificationReadAction(
  notificationId: string
): Promise<NotificationActionState> {
  if (!isSupabaseConfigured()) {
    return { status: 'error', message: 'Supabase is not configured.' };
  }

  const parsed = notificationIdSchema.safeParse(notificationId);
  if (!parsed.success) {
    return { status: 'error', message: 'Invalid notification identifier.' };
  }

  const auth = await getServerAuthContext();
  if (!auth.userId) {
    return { status: 'error', message: 'Authentication required.' };
  }

  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase
    .from('notifications')
    .update({ is_read: true })
    .eq('id', parsed.data)
    .eq('user_id', auth.userId)
    .eq('is_read', false)
    .select('id');

  if (error) {
    return { status: 'error', message: error.message || 'Could not mark notification as read.' };
  }

  revalidatePath('/dashboard');
  revalidatePath('/');
  return {
    status: 'success',
    updatedCount: data?.length ?? 0,
    message: data && data.length > 0 ? 'Marked as read.' : 'Notification was already read.',
  };
}

/**
 * Marks all unread notifications belonging to the authenticated user as read.
 * Strictly user-scoped (never uses service_role).
 */
export async function markAllNotificationsReadAction(): Promise<NotificationActionState> {
  if (!isSupabaseConfigured()) {
    return { status: 'error', message: 'Supabase is not configured.' };
  }

  const auth = await getServerAuthContext();
  if (!auth.userId) {
    return { status: 'error', message: 'Authentication required.' };
  }

  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase
    .from('notifications')
    .update({ is_read: true })
    .eq('user_id', auth.userId)
    .eq('is_read', false)
    .select('id');

  if (error) {
    return { status: 'error', message: error.message || 'Could not update notifications.' };
  }

  const count = data?.length ?? 0;
  revalidatePath('/dashboard');
  revalidatePath('/');
  return {
    status: 'success',
    updatedCount: count,
    message:
      count > 0
        ? `Marked ${count} notification${count === 1 ? '' : 's'} as read.`
        : 'All notifications are already read.',
  };
}
