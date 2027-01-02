import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getVerifiedStaffContext } from '@/lib/auth/staff';
import { getAdminNotificationsSnapshot } from '@/lib/admin/notifications';
import { createAdminRealmSupabaseClient } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

const markReadSchema = z.object({
  id: z.string().uuid().optional(),
  markAll: z.boolean().optional(),
  category: z
    .enum([
      'order',
      'part_request',
      'buyback',
      'repair',
      'message',
      'partner',
      'dispute',
      'seller',
    ])
    .optional(),
});

export async function GET() {
  const staff = await getVerifiedStaffContext();
  if (!staff) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const snapshot = await getAdminNotificationsSnapshot();
  return NextResponse.json(snapshot, {
    headers: { 'Cache-Control': 'no-store' },
  });
}

export async function PATCH(request: Request) {
  const staff = await getVerifiedStaffContext();
  if (!staff) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 });
  }

  const parsed = markReadSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid notification payload.' }, { status: 400 });
  }

  const supabase = await createAdminRealmSupabaseClient();
  const now = new Date().toISOString();

  let query = supabase
    .from('admin_notifications')
    .update({ is_read: true, read_at: now, read_by: staff.userId })
    .eq('is_read', false);

  if (parsed.data.id) {
    query = query.eq('id', parsed.data.id);
  } else if (parsed.data.category) {
    query = query.eq('category', parsed.data.category);
  } else if (!parsed.data.markAll) {
    return NextResponse.json({ error: 'Specify id, category, or markAll.' }, { status: 400 });
  }

  const { error } = await query;
  if (error) {
    return NextResponse.json(
      { error: error.message || 'Could not mark notifications read.' },
      { status: 500 }
    );
  }

  const snapshot = await getAdminNotificationsSnapshot();
  return NextResponse.json(snapshot, { headers: { 'Cache-Control': 'no-store' } });
}
