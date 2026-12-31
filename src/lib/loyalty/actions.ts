'use server';

import crypto from 'node:crypto';
import { revalidatePath } from 'next/cache';
import { getVerifiedStaffContext } from '@/lib/auth/staff';
import { isMissingPhase4SchemaError } from '@/lib/preferences/validation';
import { writeAuditLog } from '@/lib/server/audit';
import { writeUserNotification } from '@/lib/server/notifications';
import { createAdminSupabaseClient } from '@/lib/supabase/admin';
import { isServiceRoleConfigured } from '@/lib/supabase/config';
import { adminAdjustLoyaltySchema } from './rules';

export interface LoyaltyActionState {
  status: 'idle' | 'error' | 'success';
  message?: string;
}

export async function adminAdjustLoyaltyPointsAction(
  _prevState: LoyaltyActionState,
  formData: FormData
): Promise<LoyaltyActionState> {
  const staff = await getVerifiedStaffContext();
  if (!staff || !staff.isAdmin || !isServiceRoleConfigured()) {
    return { status: 'error', message: 'Unauthorized: admin privileges required.' };
  }

  const parsed = adminAdjustLoyaltySchema.safeParse({
    userEmail: formData.get('userEmail'),
    pointsDelta: Number(formData.get('pointsDelta')),
    reason: formData.get('reason'),
  });
  if (!parsed.success) {
    return { status: 'error', message: parsed.error.issues[0]?.message ?? 'Invalid adjustment.' };
  }

  const admin = createAdminSupabaseClient();
  const { data: profile, error: profErr } = await admin
    .from('profiles')
    .select('id, email')
    .eq('email', parsed.data.userEmail.toLowerCase())
    .maybeSingle();

  if (profErr || !profile) {
    return { status: 'error', message: 'Customer account not found for that email.' };
  }

  const { data: existingAcc, error: accErr } = await admin
    .from('loyalty_accounts')
    .select('points_balance, lifetime_earned, lifetime_redeemed')
    .eq('user_id', profile.id)
    .maybeSingle();

  if (accErr && isMissingPhase4SchemaError(accErr, 'loyalty_accounts')) {
    return { status: 'error', message: 'Apply draft migration 0014 before adjusting points.' };
  }

  const currentBal = Number(existingAcc?.points_balance ?? 0);
  const nextBal = currentBal + parsed.data.pointsDelta;
  if (nextBal < 0) {
    return {
      status: 'error',
      message: `Cannot deduct ${Math.abs(parsed.data.pointsDelta)} points; balance is ${currentBal}.`,
    };
  }

  const { error: upsertErr } = await admin.from('loyalty_accounts').upsert(
    {
      user_id: profile.id,
      points_balance: nextBal,
      lifetime_earned:
        Number(existingAcc?.lifetime_earned ?? 0) + Math.max(0, parsed.data.pointsDelta),
      lifetime_redeemed: Number(existingAcc?.lifetime_redeemed ?? 0),
    },
    { onConflict: 'user_id' }
  );
  if (upsertErr) return { status: 'error', message: upsertErr.message };

  const { error: ledgerErr } = await admin.from('loyalty_ledger').insert({
    user_id: profile.id,
    entry_type: 'admin_adjustment',
    points_delta: parsed.data.pointsDelta,
    bdt_equivalent: Math.abs(parsed.data.pointsDelta),
    reason: parsed.data.reason,
    reference_key: `admin_adj:${crypto.randomUUID()}`,
    created_by: staff.userId,
  });
  if (ledgerErr) return { status: 'error', message: ledgerErr.message };

  await Promise.all([
    writeAuditLog({
      actorId: staff.userId,
      action: 'loyalty_points_adjusted',
      entityType: 'loyalty_account',
      entityId: profile.id,
      oldValues: { points_balance: currentBal },
      newValues: { points_balance: nextBal, delta: parsed.data.pointsDelta },
    }),
    writeUserNotification({
      userId: profile.id,
      title: `Loyalty balance updated (${parsed.data.pointsDelta > 0 ? '+' : ''}${parsed.data.pointsDelta} pts)`,
      body: parsed.data.reason,
      eventType: 'loyalty_adjusted',
      entityType: 'account',
      entityId: profile.id,
    }),
  ]);

  revalidatePath('/admin/coupons');
  revalidatePath('/dashboard');
  return {
    status: 'success',
    message: `Adjusted balance for ${profile.email} to ${nextBal} points.`,
  };
}
