'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { getVerifiedStaffContext } from '@/lib/auth/staff';
import {
  detectCourierProviderFromName,
  getCourierAdapter,
  isCourierProvider,
} from '@/lib/couriers/service';
import { canTransitionShipmentStatus } from '@/lib/domain/status';
import { writeAuditLog } from '@/lib/server/audit';
import { writeUserNotification } from '@/lib/server/notifications';
import { createAdminSupabaseClient } from '@/lib/supabase/admin';
import { isServiceRoleConfigured } from '@/lib/supabase/config';
import { createServerSupabaseClient } from '@/lib/supabase/server';

export interface LogisticsActionState {
  status: 'idle' | 'error' | 'success';
  message?: string;
}

const dispatchSchema = z.object({
  orderId: z.string().uuid(),
  shipmentId: z.string().uuid(),
  provider: z.enum(['steadfast', 'pathao']),
  itemWeightKg: z.number().finite().min(0.1).max(30).default(0.5),
  note: z.string().trim().max(300).optional().or(z.literal('')),
});

const syncSchema = z.object({
  orderId: z.string().uuid(),
  shipmentId: z.string().uuid(),
});

/**
 * Staff-only courier parcel booking via Steadfast or Pathao adapter.
 * Guards against duplicate booking and honestly reports unconfigured merchant keys.
 */
export async function dispatchOrderWithCourierAction(
  _prevState: LogisticsActionState,
  formData: FormData
): Promise<LogisticsActionState> {
  const staff = await getVerifiedStaffContext();
  if (!staff) {
    return { status: 'error', message: 'Unauthorized: staff privileges required.' };
  }

  const parsed = dispatchSchema.safeParse({
    orderId: formData.get('orderId'),
    shipmentId: formData.get('shipmentId'),
    provider: formData.get('provider'),
    itemWeightKg: Number(formData.get('itemWeightKg') ?? 0.5),
    note: String(formData.get('note') ?? ''),
  });
  if (!parsed.success || !isCourierProvider(parsed.data.provider)) {
    return { status: 'error', message: 'Invalid courier dispatch details.' };
  }

  const adapter = getCourierAdapter(parsed.data.provider);
  const cfg = adapter.getConfigStatus();
  if (!cfg.configured) {
    return {
      status: 'error',
      message: `${cfg.label} is not configured yet (missing: ${cfg.missingEnvVars.join(', ')}). Use manual tracking fields below.`,
    };
  }

  const supabase = await createServerSupabaseClient();
  const [orderRes, shipRes] = await Promise.all([
    supabase
      .from('orders')
      .select(
        'id, user_id, order_number, customer_name, customer_phone, shipping_address_snapshot, total_bdt, status, payments(payment_method, status)'
      )
      .eq('id', parsed.data.orderId)
      .maybeSingle(),
    supabase
      .from('shipments')
      .select('id, order_id, tracking_number, status, notes')
      .eq('id', parsed.data.shipmentId)
      .eq('order_id', parsed.data.orderId)
      .maybeSingle(),
  ]);

  if (!orderRes.data || !shipRes.data) {
    return { status: 'error', message: 'Order or shipment record not found.' };
  }
  if (orderRes.data.status === 'cancelled' || orderRes.data.status === 'refunded') {
    return {
      status: 'error',
      message: `Cannot book courier for an order in status "${orderRes.data.status}".`,
    };
  }
  if (shipRes.data.tracking_number?.trim()) {
    return {
      status: 'error',
      message: `Parcel already has tracking number ${shipRes.data.tracking_number}. Use Sync Status instead to prevent duplicate bookings.`,
    };
  }

  const addr = (orderRes.data.shipping_address_snapshot ?? {}) as Record<string, string>;
  const fullAddress = [addr.street_address, addr.area, addr.district, addr.division]
    .filter(Boolean)
    .join(', ');

  const payments = (Array.isArray(orderRes.data.payments) ? orderRes.data.payments : []) as {
    payment_method: string;
    status: string;
  }[];
  const primaryPayment = payments[0] ?? null;
  const codAmountBdt =
    primaryPayment?.status === 'paid' ? 0 : Number(orderRes.data.total_bdt ?? 0);

  const booking = await adapter.createShipment({
    invoice: orderRes.data.order_number,
    recipientName: orderRes.data.customer_name,
    recipientPhone: orderRes.data.customer_phone,
    recipientAddress: fullAddress || 'Dhaka, Bangladesh',
    codAmountBdt,
    itemWeightKg: parsed.data.itemWeightKg,
    note: parsed.data.note ?? '',
  });

  if (!booking.ok || !booking.trackingCode) {
    return { status: 'error', message: booking.message };
  }

  const dispatchedAt = new Date().toISOString();
  const nextNote = [
    shipRes.data.notes?.trim(),
    `Booked via ${cfg.label} (${cfg.mode}) CID:${booking.consignmentId ?? booking.trackingCode}`,
  ]
    .filter(Boolean)
    .join(' | ');

  const { error } = await supabase
    .from('shipments')
    .update({
      courier_name: cfg.label,
      tracking_number: booking.trackingCode,
      status: 'dispatched',
      dispatched_at: dispatchedAt,
      notes: nextNote,
      updated_by: staff.userId,
    })
    .eq('id', shipRes.data.id)
    .eq('order_id', orderRes.data.id);

  if (error) {
    return { status: 'error', message: `Parcel booked (${booking.trackingCode}), but DB update failed: ${error.message}` };
  }

  if (isServiceRoleConfigured()) {
    try {
      const admin = createAdminSupabaseClient();
      await admin.from('shipment_events').insert({
        shipment_id: shipRes.data.id,
        order_id: orderRes.data.id,
        from_status: shipRes.data.status,
        to_status: 'dispatched',
        courier_name: cfg.label,
        tracking_number: booking.trackingCode,
        note: `Booked parcel with ${cfg.label} (${cfg.mode}).`,
        is_customer_visible: true,
        recorded_by: staff.userId,
      });
    } catch (evErr) {
      console.error('Shipment dispatch event insert failed:', evErr);
    }
  }

  await Promise.all([
    writeAuditLog({
      actorId: staff.userId,
      action: 'courier_shipment_booked',
      entityType: 'order',
      entityId: orderRes.data.id,
      newValues: {
        provider: parsed.data.provider,
        mode: cfg.mode,
        tracking_code: booking.trackingCode,
        cod_amount_bdt: codAmountBdt,
      },
    }),
    writeUserNotification({
      userId: orderRes.data.user_id,
      title: `Order dispatched (${orderRes.data.order_number})`,
      body: `Your parcel was booked with ${cfg.label} (Tracking: ${booking.trackingCode}).`,
      eventType: 'shipment_dispatched',
      entityType: 'order',
      entityId: orderRes.data.id,
    }),
  ]);

  revalidatePath(`/admin/orders/${orderRes.data.id}`);
  revalidatePath(`/orders/${orderRes.data.id}`);
  revalidatePath('/admin/orders');
  return {
    status: 'success',
    message: `Booked with ${cfg.label}. Tracking code: ${booking.trackingCode}`,
  };
}

/**
 * Staff-only live status sync against Steadfast/Pathao courier APIs.
 */
export async function syncShipmentTrackingAction(
  _prevState: LogisticsActionState,
  formData: FormData
): Promise<LogisticsActionState> {
  const staff = await getVerifiedStaffContext();
  if (!staff) {
    return { status: 'error', message: 'Unauthorized: staff privileges required.' };
  }

  const parsed = syncSchema.safeParse({
    orderId: formData.get('orderId'),
    shipmentId: formData.get('shipmentId'),
  });
  if (!parsed.success) {
    return { status: 'error', message: 'Invalid shipment sync request.' };
  }

  const supabase = await createServerSupabaseClient();
  const [shipRes, orderRes] = await Promise.all([
    supabase
      .from('shipments')
      .select('id, order_id, courier_name, tracking_number, status')
      .eq('id', parsed.data.shipmentId)
      .eq('order_id', parsed.data.orderId)
      .maybeSingle(),
    supabase
      .from('orders')
      .select('id, user_id, order_number')
      .eq('id', parsed.data.orderId)
      .maybeSingle(),
  ]);

  if (!shipRes.data || !orderRes.data) {
    return { status: 'error', message: 'Shipment or order not found.' };
  }

  const provider = detectCourierProviderFromName(shipRes.data.courier_name ?? '');
  if (!provider) {
    return {
      status: 'error',
      message: 'Set courier name to "Steadfast" or "Pathao" to enable API tracking sync.',
    };
  }
  if (!shipRes.data.tracking_number?.trim()) {
    return { status: 'error', message: 'Add a tracking / consignment code first.' };
  }

  const adapter = getCourierAdapter(provider);
  const track = await adapter.trackByCode(shipRes.data.tracking_number.trim());
  if (!track.ok || !track.mappedStatus) {
    return { status: 'error', message: track.message };
  }

  if (!canTransitionShipmentStatus(shipRes.data.status, track.mappedStatus)) {
    return {
      status: 'error',
      message: `Blocked invalid courier transition: ${shipRes.data.status} → ${track.mappedStatus}.`,
    };
  }

  const statusChanged = shipRes.data.status !== track.mappedStatus;
  if (!statusChanged) {
    return {
      status: 'success',
      message: `Shipment is already up to date (${track.mappedStatus}).`,
    };
  }

  const updates: Record<string, unknown> = {
    status: track.mappedStatus,
    updated_by: staff.userId,
  };
  if (track.mappedStatus === 'delivered') {
    updates.delivered_at = new Date().toISOString();
  }

  const { error } = await supabase
    .from('shipments')
    .update(updates)
    .eq('id', shipRes.data.id)
    .eq('order_id', orderRes.data.id);

  if (error) return { status: 'error', message: error.message };

  if (isServiceRoleConfigured()) {
    try {
      const admin = createAdminSupabaseClient();
      await admin.from('shipment_events').insert({
        shipment_id: shipRes.data.id,
        order_id: orderRes.data.id,
        from_status: shipRes.data.status,
        to_status: track.mappedStatus,
        courier_name: shipRes.data.courier_name ?? '',
        tracking_number: shipRes.data.tracking_number ?? '',
        note: `Courier sync update: ${track.rawStatus ?? track.mappedStatus}.`,
        is_customer_visible: true,
        recorded_by: staff.userId,
      });
    } catch (evErr) {
      console.error('Shipment sync event insert failed:', evErr);
    }
  }

  if (track.mappedStatus === 'dispatched' || track.mappedStatus === 'delivered') {
    await writeUserNotification({
      userId: orderRes.data.user_id,
      title:
        track.mappedStatus === 'delivered'
          ? `Order delivered (${orderRes.data.order_number})`
          : `Order dispatched (${orderRes.data.order_number})`,
      body: `Courier update (${shipRes.data.courier_name}): ${track.rawStatus ?? track.mappedStatus}.`,
      eventType: track.mappedStatus === 'delivered' ? 'shipment_delivered' : 'shipment_dispatched',
      entityType: 'order',
      entityId: orderRes.data.id,
    });
  }

  await writeAuditLog({
    actorId: staff.userId,
    action: 'courier_tracking_synced',
    entityType: 'order',
    entityId: orderRes.data.id,
    oldValues: { status: shipRes.data.status },
    newValues: { status: track.mappedStatus, provider, raw_status: track.rawStatus },
  });

  revalidatePath(`/admin/orders/${orderRes.data.id}`);
  revalidatePath(`/orders/${orderRes.data.id}`);
  return { status: 'success', message: `Synced: ${track.rawStatus} → ${track.mappedStatus}` };
}
