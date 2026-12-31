'use server';

import { revalidatePath } from 'next/cache';
import { isServiceRoleConfigured, isSupabaseConfigured } from '@/lib/supabase/config';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { createAdminSupabaseClient } from '@/lib/supabase/admin';
import { getServerAuthContext } from '@/lib/auth/session';
import { getVerifiedStaffContext } from '@/lib/auth/staff';
import { isMissingPhase4SchemaError } from '@/lib/preferences/validation';
import { writeAuditLog } from '@/lib/server/audit';

async function callOptionalPhase4Rpc(
  admin: ReturnType<typeof createAdminSupabaseClient>,
  fnName: 'earn_order_loyalty_points' | 'reverse_order_benefits_atomic',
  args: Record<string, unknown>
): Promise<void> {
  try {
    const { error } = await admin.rpc(fnName, args);
    if (error && !isMissingPhase4SchemaError(error, fnName)) {
      console.error(`Phase 4 RPC ${fnName} failed:`, error.message);
    }
  } catch (err) {
    console.error(`Phase 4 RPC ${fnName} threw:`, err);
  }
}
import { writeUserNotification } from '@/lib/server/notifications';
import { fieldErrorsFromZod } from '@/lib/server/validation';
import { canTransitionOrderStatus, canTransitionShipmentStatus } from '@/lib/domain/status';
import { validateRefundAmount } from '@/lib/domain/pricing';
import type { OrderStatus } from '@/types/domain';
import {
  REFUND_BALANCE_ENFORCED_DECISIONS,
  calculateRemainingBalanceForDecision,
  calculateRemainingRefundableBdt,
  cancelOrderSchema,
  decideRefundSchema,
  normalizeCartItemsForOrder,
  placeOrderSchema,
  requestRefundSchema,
  updateOrderStatusSchema,
  updatePaymentStatusSchema,
  updateShipmentSchema,
} from './validation';
import { generateOrderNumber } from './order-number';
import { getLiveProductsForCart, type LiveCartValidationItem } from './queries';

export interface OrderActionState {
  status: 'idle' | 'error' | 'success';
  message?: string;
  orderId?: string;
  orderNumber?: string;
  fieldErrors?: Record<string, string>;
}

async function notifyAndAudit(params: {
  actorId: string;
  auditAction: string;
  entityType: string;
  entityId: string;
  oldValues?: Record<string, unknown> | null;
  newValues?: Record<string, unknown> | null;
  notifyUserId?: string | null;
  notifyTitle?: string;
  notifyBody?: string;
  notifyEvent?: string;
}) {
  const ops: Promise<void>[] = [
    writeAuditLog({
      actorId: params.actorId,
      action: params.auditAction,
      entityType: params.entityType,
      entityId: params.entityId,
      oldValues: params.oldValues ?? null,
      newValues: params.newValues ?? null,
    }),
  ];
  if (params.notifyUserId && params.notifyTitle && params.notifyBody) {
    ops.push(
      writeUserNotification({
        userId: params.notifyUserId,
        title: params.notifyTitle,
        body: params.notifyBody,
        eventType: params.notifyEvent ?? 'order_updated',
        entityType: params.entityType,
        entityId: params.entityId,
      })
    );
  }
  await Promise.all(ops);
}

function revalidateOrderPaths(orderId?: string) {
  revalidatePath('/dashboard');
  revalidatePath('/admin');
  revalidatePath('/admin/orders');
  revalidatePath('/admin/refunds');
  revalidatePath('/admin/inventory');
  revalidatePath('/admin/products');
  revalidatePath('/parts');
  revalidatePath('/');
  if (orderId) {
    revalidatePath(`/orders/${orderId}`);
    revalidatePath(`/admin/orders/${orderId}`);
  }
}

export async function revalidateCartAction(
  productIds: string[]
): Promise<LiveCartValidationItem[]> {
  return getLiveProductsForCart(productIds);
}

const ORDER_IDEMPOTENCY_TTL_MS = 5 * 60 * 1000;
const recentOrderTokens = new Map<
  string,
  { orderId: string; orderNumber: string; userId: string; expiresAt: number }
>();

export async function placeOrderAction(
  _prevState: OrderActionState,
  formData: FormData
): Promise<OrderActionState> {
  if (!isSupabaseConfigured()) {
    return { status: 'error', message: 'Supabase is not configured.' };
  }
  const auth = await getServerAuthContext();
  if (!auth.userId) {
    return { status: 'error', message: 'Please sign in before placing an order.' };
  }

  let parsedItems: unknown = [];
  try {
    parsedItems = JSON.parse(String(formData.get('itemsJson') ?? '[]'));
  } catch {
    return { status: 'error', message: 'Invalid cart payload.' };
  }

  const parsed = placeOrderSchema.safeParse({
    customerName: formData.get('customerName'),
    customerPhone: formData.get('customerPhone'),
    customerEmail: String(formData.get('customerEmail') ?? ''),
    division: formData.get('division'),
    district: formData.get('district'),
    area: formData.get('area'),
    streetAddress: formData.get('streetAddress'),
    postalCode: String(formData.get('postalCode') ?? ''),
    deliveryInstructions: String(formData.get('deliveryInstructions') ?? ''),
    paymentMethod: formData.get('paymentMethod'),
    manualReference: String(formData.get('manualReference') ?? ''),
    couponCode: String(formData.get('couponCode') ?? ''),
    loyaltyPointsToRedeem: Number(formData.get('loyaltyPointsToRedeem') ?? 0) || 0,
    submissionToken: String(formData.get('submissionToken') ?? ''),
    policyAccepted: formData.get('policyAccepted') === 'on',
    items: parsedItems,
  });

  if (!parsed.success) {
    return {
      status: 'error',
      message: 'Please review the highlighted checkout fields.',
      fieldErrors: fieldErrorsFromZod(parsed.error.issues),
    };
  }

  const d = parsed.data;
  const now = Date.now();
  for (const [k, v] of recentOrderTokens) {
    if (v.expiresAt <= now) recentOrderTokens.delete(k);
  }
  if (d.submissionToken) {
    const existingOrder = recentOrderTokens.get(d.submissionToken);
    if (existingOrder && existingOrder.userId === auth.userId) {
      return {
        status: 'success',
        orderId: existingOrder.orderId,
        orderNumber: existingOrder.orderNumber,
        message: `Order ${existingOrder.orderNumber} was already placed.`,
      };
    }
  }
  const normalizedItems = normalizeCartItemsForOrder(d.items);

  // Server passes ONLY product_id + quantity; create_order_atomic() calculates authoritative
  // prices, shipping fee (from site_settings), total, locks stock FOR UPDATE, and sets status='pending_confirmation'
  const supabase = await createServerSupabaseClient();
  const shippingAddress = {
    division: d.division,
    district: d.district,
    area: d.area,
    street_address: d.streetAddress,
    postal_code: d.postalCode || '',
  };
  const policySnapshot = {
    accepted_at: new Date().toISOString(),
    payment_method: d.paymentMethod,
    note: 'Testing warranty & return eligibility disclosed per item.',
  };

  const rpcItems = normalizedItems.map((i) => ({
    product_id: i.productId,
    quantity: i.quantity,
  }));

  let orderId: string | null = null;
  let attemptedOrderNumber = '';
  let lastError: string | null = null;

  const cleanCoupon = (d.couponCode ?? '').trim().toUpperCase();
  const redeemPoints = Math.max(0, Math.floor(d.loyaltyPointsToRedeem ?? 0));
  const usesBenefits = Boolean(cleanCoupon) || redeemPoints > 0;

  for (let attempt = 0; attempt < 2; attempt++) {
    attemptedOrderNumber = generateOrderNumber();
    const baseArgs = {
      p_order_number: attemptedOrderNumber,
      p_customer_name: d.customerName,
      p_customer_phone: d.customerPhone,
      p_customer_email: d.customerEmail || auth.email || null,
      p_shipping_address: shippingAddress,
      p_delivery_method: d.paymentMethod === 'cash_pickup' ? 'hub_pickup' : 'standard_courier',
      p_delivery_instructions: d.deliveryInstructions || '',
      p_payment_method: d.paymentMethod,
      p_policy_snapshot: policySnapshot,
      p_items: rpcItems,
      p_manual_reference:
        ['manual_bkash', 'manual_nagad', 'manual_bank_transfer'].includes(d.paymentMethod)
          ? d.manualReference || null
          : null,
    };

    let data: unknown = null;
    let error: { message: string } | null = null;

    if (usesBenefits) {
      const benefitRes = await supabase.rpc('create_order_with_benefits_atomic', {
        ...baseArgs,
        p_idempotency_key: d.submissionToken || null,
        p_coupon_code: cleanCoupon || null,
        p_loyalty_points: redeemPoints,
      });
      data = benefitRes.data;
      error = benefitRes.error;
      if (error && /create_order_with_benefits_atomic|could not find the function/i.test(error.message)) {
        return {
          status: 'error',
          message:
            'Promo codes and loyalty points require applying draft migration 0014 first. Remove the promo/points to place a standard order.',
        };
      }
    } else {
      const stdRes = d.submissionToken
        ? await supabase.rpc('create_order_atomic', {
            ...baseArgs,
            p_idempotency_key: d.submissionToken,
          })
        : await supabase.rpc('create_order_atomic', baseArgs);
      data = stdRes.data;
      error = stdRes.error;

      // Gracefully fall back to 11-arg overload when draft migration 0012 has not been applied yet.
      if (error && d.submissionToken && /p_idempotency_key|could not find the function/i.test(error.message)) {
        const fallback = await supabase.rpc('create_order_atomic', baseArgs);
        data = fallback.data;
        error = fallback.error;
      }
    }

    if (!error && data) {
      orderId = String(data);
      break;
    }
    lastError = error?.message ?? 'Order creation failed.';
    if (!/unique|duplicate/i.test(lastError)) {
      break;
    }
  }

  if (!orderId) {
    return {
      status: 'error',
      message: lastError ?? 'Could not place your order. Please verify stock and try again.',
    };
  }

  // Always read the authoritative database order_number so concurrent/replayed
  // idempotency hits never report a discarded retry order number.
  let orderNumber = attemptedOrderNumber;
  let isIdempotentReplay = false;
  const { data: persistedOrder } = await supabase
    .from('orders')
    .select('order_number')
    .eq('id', orderId)
    .eq('user_id', auth.userId)
    .maybeSingle();

  if (persistedOrder?.order_number) {
    orderNumber = String(persistedOrder.order_number);
    isIdempotentReplay = orderNumber !== attemptedOrderNumber;
  }

  if (d.submissionToken) {
    recentOrderTokens.set(d.submissionToken, {
      orderId,
      orderNumber,
      userId: auth.userId,
      expiresAt: now + ORDER_IDEMPOTENCY_TTL_MS,
    });
  }

  if (isIdempotentReplay) {
    return {
      status: 'success',
      orderId,
      orderNumber,
      message: `Order ${orderNumber} was already placed.`,
    };
  }

  await notifyAndAudit({
    actorId: auth.userId,
    auditAction: 'order_placed',
    entityType: 'order',
    entityId: orderId,
    newValues: { order_number: orderNumber, payment_method: d.paymentMethod },
    notifyUserId: auth.userId,
    notifyTitle: `Order ${orderNumber} received`,
    notifyBody:
      d.paymentMethod === 'cash_on_delivery'
        ? 'Your Cash on Delivery order is pending staff confirmation. Payment remains unpaid until delivery.'
        : 'Your order is pending confirmation and manual payment verification.',
    notifyEvent: 'order_placed',
  });

  revalidateOrderPaths(orderId);
  return {
    status: 'success',
    orderId,
    orderNumber,
    message: `Order ${orderNumber} placed successfully.`,
  };
}

export async function cancelOrderAction(
  _prevState: OrderActionState,
  formData: FormData
): Promise<OrderActionState> {
  if (!isSupabaseConfigured()) return { status: 'error', message: 'Supabase not configured.' };
  const auth = await getServerAuthContext();
  if (!auth.userId) return { status: 'error', message: 'Authentication required.' };

  const parsed = cancelOrderSchema.safeParse({
    orderId: formData.get('orderId'),
    reason: formData.get('reason'),
  });
  if (!parsed.success) {
    return {
      status: 'error',
      message: 'Provide a short cancellation reason (at least 3 characters).',
    };
  }

  const supabase = await createServerSupabaseClient();
  const { error } = await supabase.rpc('cancel_order_atomic', {
    p_order_id: parsed.data.orderId,
    p_reason: parsed.data.reason,
  });

  if (error) {
    const missing = /could not find the function|does not exist/i.test(error.message);
    return {
      status: 'error',
      message: missing
        ? 'Apply supabase/migrations/0007_orders_cancellation_refunds_hardening.sql in Supabase SQL Editor first.'
        : error.message,
    };
  }

  if (isServiceRoleConfigured()) {
    const admin = createAdminSupabaseClient();
    await callOptionalPhase4Rpc(admin, 'reverse_order_benefits_atomic', {
      p_order_id: parsed.data.orderId,
      p_reason: parsed.data.reason,
    });
  }

  await notifyAndAudit({
    actorId: auth.userId,
    auditAction: 'order_cancelled',
    entityType: 'order',
    entityId: parsed.data.orderId,
    newValues: { reason: parsed.data.reason, by_staff: auth.isStaff },
  });

  revalidateOrderPaths(parsed.data.orderId);
  return {
    status: 'success',
    message: 'Order cancelled and deducted stock restored safely.',
  };
}

export async function updateOrderStatusAction(
  _prevState: OrderActionState,
  formData: FormData
): Promise<OrderActionState> {
  const auth = await getVerifiedStaffContext();
  if (!auth) {
    return { status: 'error', message: 'Unauthorized: staff privileges required.' };
  }

  const parsed = updateOrderStatusSchema.safeParse({
    orderId: formData.get('orderId'),
    toStatus: formData.get('toStatus'),
    note: String(formData.get('note') ?? ''),
  });
  if (!parsed.success) {
    return { status: 'error', message: 'Invalid order status update.' };
  }

  const supabase = await createServerSupabaseClient();
  const { data: order } = await supabase
    .from('orders')
    .select('id, order_number, user_id, status')
    .eq('id', parsed.data.orderId)
    .maybeSingle();

  if (!order) return { status: 'error', message: 'Order not found.' };

  if (parsed.data.toStatus === 'cancelled') {
    const { error } = await supabase.rpc('cancel_order_atomic', {
      p_order_id: order.id,
      p_reason: parsed.data.note || 'Cancelled by staff',
    });
    if (error) return { status: 'error', message: error.message };

    if (isServiceRoleConfigured()) {
      const admin = createAdminSupabaseClient();
      await callOptionalPhase4Rpc(admin, 'reverse_order_benefits_atomic', {
        p_order_id: order.id,
        p_reason: parsed.data.note || 'Cancelled by staff',
      });
    }

    await notifyAndAudit({
      actorId: auth.userId,
      auditAction: 'order_cancelled_by_staff',
      entityType: 'order',
      entityId: order.id,
      oldValues: { status: order.status },
      newValues: { status: 'cancelled', note: parsed.data.note || '' },
      notifyUserId: order.user_id,
      notifyTitle: `Order ${order.order_number} cancelled`,
      notifyBody: `Your order was cancelled.${parsed.data.note ? ` Reason: ${parsed.data.note}` : ''}`,
      notifyEvent: 'order_cancelled',
    });

    revalidateOrderPaths(order.id);
    return { status: 'success', message: 'Order cancelled and stock restored atomically.' };
  }

  if (!canTransitionOrderStatus(order.status as OrderStatus, parsed.data.toStatus)) {
    return {
      status: 'error',
      message: `Invalid order transition: ${order.status} → ${parsed.data.toStatus}.`,
    };
  }

  const { error } = await supabase
    .from('orders')
    .update({ status: parsed.data.toStatus })
    .eq('id', order.id);
  if (error) return { status: 'error', message: error.message };

  if (isServiceRoleConfigured()) {
    const admin = createAdminSupabaseClient();
    await admin.from('order_status_history').insert({
      order_id: order.id,
      from_status: order.status,
      to_status: parsed.data.toStatus,
      note: parsed.data.note || `Updated to ${parsed.data.toStatus} by staff.`,
      changed_by: auth.userId,
    });
    if (parsed.data.toStatus === 'delivered') {
      await callOptionalPhase4Rpc(admin, 'earn_order_loyalty_points', { p_order_id: order.id });
    }
  }

  await notifyAndAudit({
    actorId: auth.userId,
    auditAction: 'order_status_updated',
    entityType: 'order',
    entityId: order.id,
    oldValues: { status: order.status },
    newValues: { status: parsed.data.toStatus, note: parsed.data.note || '' },
    notifyUserId: order.user_id,
    notifyTitle: `Order ${order.order_number}: ${parsed.data.toStatus.replace(/_/g, ' ')}`,
    notifyBody:
      parsed.data.note ||
      `Your order status is now ${parsed.data.toStatus.replace(/_/g, ' ')}.`,
    notifyEvent: 'order_status_changed',
  });

  revalidateOrderPaths(order.id);
  return { status: 'success', message: `Order status updated to ${parsed.data.toStatus}.` };
}

export async function updatePaymentStatusAction(
  _prevState: OrderActionState,
  formData: FormData
): Promise<OrderActionState> {
  const auth = await getVerifiedStaffContext();
  if (!auth) {
    return { status: 'error', message: 'Unauthorized: staff privileges required.' };
  }

  const parsed = updatePaymentStatusSchema.safeParse({
    paymentId: formData.get('paymentId'),
    orderId: formData.get('orderId'),
    status: formData.get('status'),
    manualReference: String(formData.get('manualReference') ?? ''),
    notes: String(formData.get('notes') ?? ''),
  });
  if (!parsed.success) {
    return { status: 'error', message: 'Invalid payment update input.' };
  }

  if (parsed.data.status === 'paid' && !auth.isAdmin) {
    return {
      status: 'error',
      message: 'Unauthorized: only administrators can verify and mark payments as Paid.',
    };
  }

  const supabase = await createServerSupabaseClient();
  const { data: existing } = await supabase
    .from('payments')
    .select('id, order_id, status, amount_bdt, manual_reference, orders(order_number, user_id)')
    .eq('id', parsed.data.paymentId)
    .eq('order_id', parsed.data.orderId)
    .maybeSingle();

  if (!existing) {
    return { status: 'error', message: 'Payment record not found for this order.' };
  }

  const paymentOrder = (Array.isArray(existing.orders) ? existing.orders[0] : existing.orders) as {
    order_number?: string;
    user_id?: string | null;
  } | null;

  const updates: Record<string, unknown> = {
    status: parsed.data.status,
    notes: parsed.data.notes ?? '',
    verified_by: auth.userId,
  };
  if (parsed.data.manualReference) {
    updates.manual_reference = parsed.data.manualReference;
  }
  if (parsed.data.status === 'paid' && existing.status !== 'paid') {
    updates.paid_at = new Date().toISOString();
  }

  const { data: updatedPayment, error } = await supabase
    .from('payments')
    .update(updates)
    .eq('id', existing.id)
    .eq('order_id', parsed.data.orderId)
    .select('id')
    .maybeSingle();
  if (error) return { status: 'error', message: error.message };
  if (!updatedPayment) {
    return { status: 'error', message: 'Payment record could not be updated for this order.' };
  }

  const statusChanged = existing.status !== parsed.data.status;
  const orderLabel = paymentOrder?.order_number ?? 'Order';
  const notifyPayment =
    statusChanged && paymentOrder?.user_id
      ? parsed.data.status === 'paid'
        ? {
            userId: paymentOrder.user_id,
            title: `Payment verified (${orderLabel})`,
            body: `Your payment of BDT ${Number(existing.amount_bdt ?? 0)} has been verified by our team.`,
            event: 'payment_verified',
          }
        : parsed.data.status === 'failed'
          ? {
              userId: paymentOrder.user_id,
              title: `Payment verification issue (${orderLabel})`,
              body: `We could not verify your payment reference yet. Please check your order details or contact support.`,
              event: 'payment_status_updated',
            }
        : parsed.data.status === 'cancelled'
          ? {
              userId: paymentOrder.user_id,
              title: `Payment cancelled (${orderLabel})`,
              body: `Your payment record for this order was marked as cancelled.`,
              event: 'payment_status_updated',
            }
          : null
      : null;

  if (parsed.data.status === 'paid' && isServiceRoleConfigured()) {
    const admin = createAdminSupabaseClient();
    await callOptionalPhase4Rpc(admin, 'earn_order_loyalty_points', {
      p_order_id: parsed.data.orderId,
    });
  }

  await notifyAndAudit({
    actorId: auth.userId,
    auditAction: 'payment_status_updated',
    entityType: 'order',
    entityId: parsed.data.orderId,
    oldValues: { status: existing.status },
    newValues: {
      payment_id: existing.id,
      status: parsed.data.status,
      has_manual_reference: Boolean(parsed.data.manualReference || existing.manual_reference),
    },
    notifyUserId: notifyPayment?.userId,
    notifyTitle: notifyPayment?.title,
    notifyBody: notifyPayment?.body,
    notifyEvent: notifyPayment?.event,
  });

  revalidateOrderPaths(parsed.data.orderId);
  return { status: 'success', message: `Payment status saved as "${parsed.data.status}".` };
}

export async function updateShipmentAction(
  _prevState: OrderActionState,
  formData: FormData
): Promise<OrderActionState> {
  const auth = await getVerifiedStaffContext();
  if (!auth) {
    return { status: 'error', message: 'Unauthorized: staff privileges required.' };
  }

  const parsed = updateShipmentSchema.safeParse({
    shipmentId: formData.get('shipmentId'),
    orderId: formData.get('orderId'),
    courierName: String(formData.get('courierName') ?? ''),
    trackingNumber: String(formData.get('trackingNumber') ?? ''),
    status: formData.get('status'),
    notes: String(formData.get('notes') ?? ''),
  });
  if (!parsed.success) {
    return { status: 'error', message: 'Invalid shipment update input.' };
  }

  const supabase = await createServerSupabaseClient();
  const { data: existing } = await supabase
    .from('shipments')
    .select('id, order_id, status, orders(order_number, user_id)')
    .eq('id', parsed.data.shipmentId)
    .eq('order_id', parsed.data.orderId)
    .maybeSingle();

  if (!existing) {
    return { status: 'error', message: 'Shipment record not found for this order.' };
  }

  if (!canTransitionShipmentStatus(existing.status, parsed.data.status)) {
    return {
      status: 'error',
      message: `Invalid delivery status transition: ${existing.status.replace(/_/g, ' ')} → ${parsed.data.status.replace(/_/g, ' ')}.`,
    };
  }

  const shipOrder = (Array.isArray(existing.orders) ? existing.orders[0] : existing.orders) as {
    order_number?: string;
    user_id?: string | null;
  } | null;

  const updates: Record<string, unknown> = {
    courier_name: parsed.data.courierName ?? '',
    tracking_number: parsed.data.trackingNumber ?? '',
    status: parsed.data.status,
    notes: parsed.data.notes ?? '',
    updated_by: auth.userId,
  };
  if (parsed.data.status === 'dispatched') {
    updates.dispatched_at = new Date().toISOString();
  } else if (parsed.data.status === 'delivered') {
    updates.delivered_at = new Date().toISOString();
  }

  const { data: updatedShipment, error } = await supabase
    .from('shipments')
    .update(updates)
    .eq('id', existing.id)
    .eq('order_id', parsed.data.orderId)
    .select('id')
    .maybeSingle();
  if (error) return { status: 'error', message: error.message };
  if (!updatedShipment) {
    return { status: 'error', message: 'Shipment record not found for this order.' };
  }

  if (isServiceRoleConfigured() && (existing.status !== parsed.data.status || parsed.data.notes?.trim())) {
    try {
      const admin = createAdminSupabaseClient();
      await admin.from('shipment_events').insert({
        shipment_id: existing.id,
        order_id: parsed.data.orderId,
        from_status: existing.status,
        to_status: parsed.data.status,
        courier_name: parsed.data.courierName ?? '',
        tracking_number: parsed.data.trackingNumber ?? '',
        note:
          parsed.data.notes?.trim() ||
          `Shipment status updated to ${parsed.data.status.replace(/_/g, ' ')}.`,
        is_customer_visible: true,
        recorded_by: auth.userId,
      });
    } catch (evErr) {
      console.error('Shipment event insert failed:', evErr);
    }
  }

  const statusChanged = existing.status !== parsed.data.status;
  const orderLabel = shipOrder?.order_number ?? 'Order';
  const courierLabel = parsed.data.courierName ? ` via ${parsed.data.courierName}` : '';
  const trackingLabel = parsed.data.trackingNumber
    ? ` (Tracking: ${parsed.data.trackingNumber})`
    : '';
  const notifyShipment =
    statusChanged && shipOrder?.user_id
      ? parsed.data.status === 'dispatched'
        ? {
            userId: shipOrder.user_id,
            title: `Order dispatched (${orderLabel})`,
            body: `Your parcel has been dispatched${courierLabel}${trackingLabel}.`,
            event: 'shipment_dispatched',
          }
        : parsed.data.status === 'delivered'
          ? {
              userId: shipOrder.user_id,
              title: `Order delivered (${orderLabel})`,
              body: `Your parcel has been marked as delivered${courierLabel}. Let us know if you need any support.`,
              event: 'shipment_delivered',
            }
          : null
      : null;

  await notifyAndAudit({
    actorId: auth.userId,
    auditAction: 'shipment_updated',
    entityType: 'order',
    entityId: parsed.data.orderId,
    oldValues: { status: existing.status },
    newValues: {
      courier: parsed.data.courierName,
      tracking: parsed.data.trackingNumber,
      status: parsed.data.status,
    },
    notifyUserId: notifyShipment?.userId,
    notifyTitle: notifyShipment?.title,
    notifyBody: notifyShipment?.body,
    notifyEvent: notifyShipment?.event,
  });

  revalidateOrderPaths(parsed.data.orderId);
  return { status: 'success', message: 'Shipment tracking updated.' };
}

export async function requestRefundAction(
  _prevState: OrderActionState,
  formData: FormData
): Promise<OrderActionState> {
  const auth = await getServerAuthContext();
  if (!auth.userId) return { status: 'error', message: 'Please sign in to request a refund.' };

  const parsed = requestRefundSchema.safeParse({
    orderId: formData.get('orderId'),
    reasonCategory: formData.get('reasonCategory'),
    customerNotes: formData.get('customerNotes'),
    requestedAmountBdt: Number(formData.get('requestedAmountBdt')),
  });
  if (!parsed.success) {
    return {
      status: 'error',
      message: 'Please complete all refund request fields.',
      fieldErrors: fieldErrorsFromZod(parsed.error.issues),
    };
  }

  const supabase = await createServerSupabaseClient();
  const { data: order } = await supabase
    .from('orders')
    .select(
      'id, user_id, order_number, payments(amount_bdt, status), refunds(status, requested_amount_bdt, approved_amount_bdt)'
    )
    .eq('id', parsed.data.orderId)
    .maybeSingle();

  if (!order || order.user_id !== auth.userId) {
    return { status: 'error', message: 'Order not found or unauthorized.' };
  }

  const { paidTotalBdt, remainingBdt } = calculateRemainingRefundableBdt(
    ((order.payments ?? []) as { amount_bdt: number | string; status: string }[]).map((p) => ({
      amountBdt: Number(p.amount_bdt ?? 0),
      status: p.status,
    })),
    (
      (order.refunds ?? []) as {
        status: string;
        requested_amount_bdt: number | string;
        approved_amount_bdt: number | string | null;
      }[]
    ).map((r) => ({
      status: r.status,
      requestedAmountBdt: Number(r.requested_amount_bdt ?? 0),
      approvedAmountBdt:
        r.approved_amount_bdt !== null && r.approved_amount_bdt !== undefined
          ? Number(r.approved_amount_bdt)
          : null,
    }))
  );

  if (paidTotalBdt <= 0) {
    return {
      status: 'error',
      message:
        'No verified paid payment exists on this order yet. Unpaid COD orders should be cancelled instead of refunded.',
    };
  }

  // Application-level pre-check against remaining refundable balance (including pending claims).
  // Database trigger trg_refund_eligibility remains the authoritative concurrency lock.
  const check = validateRefundAmount(parsed.data.requestedAmountBdt, remainingBdt);
  if (!check.valid) {
    return { status: 'error', message: check.reason };
  }

  const { data: created, error } = await supabase
    .from('refunds')
    .insert({
      order_id: order.id,
      requested_by: auth.userId,
      reason_category: parsed.data.reasonCategory,
      customer_notes: parsed.data.customerNotes,
      eligible_max_bdt: remainingBdt,
      requested_amount_bdt: parsed.data.requestedAmountBdt,
      status: 'requested',
    })
    .select('id')
    .single();

  if (error) return { status: 'error', message: error.message };

  await notifyAndAudit({
    actorId: auth.userId,
    auditAction: 'refund_requested',
    entityType: 'refund',
    entityId: created.id,
    newValues: {
      order_id: order.id,
      requested_amount_bdt: parsed.data.requestedAmountBdt,
      reason: parsed.data.reasonCategory,
    },
  });

  revalidateOrderPaths(order.id);
  return { status: 'success', message: 'Refund claim submitted for administrator review.' };
}

export async function decideRefundAction(
  _prevState: OrderActionState,
  formData: FormData
): Promise<OrderActionState> {
  const auth = await getServerAuthContext();
  if (!auth.userId || !auth.isAdmin) {
    return { status: 'error', message: 'Unauthorized: admin privileges required to decide refunds.' };
  }

  const rawApproved = String(formData.get('approvedAmountBdt') ?? '').trim();
  const parsed = decideRefundSchema.safeParse({
    refundId: formData.get('refundId'),
    status: formData.get('status'),
    approvedAmountBdt: rawApproved === '' ? null : Number(rawApproved),
    shippingResponsibility: formData.get('shippingResponsibility'),
    adminNotes: String(formData.get('adminNotes') ?? ''),
  });
  if (!parsed.success) {
    return { status: 'error', message: 'Invalid refund decision input.' };
  }

  const supabase = await createServerSupabaseClient();
  const { data: refund } = await supabase
    .from('refunds')
    .select(
      'id, order_id, requested_by, status, eligible_max_bdt, requested_amount_bdt, orders(order_number, payments(amount_bdt, status), refunds(id, status, requested_amount_bdt, approved_amount_bdt))'
    )
    .eq('id', parsed.data.refundId)
    .maybeSingle();

  if (!refund) return { status: 'error', message: 'Refund claim not found.' };

  const order = (Array.isArray(refund.orders) ? refund.orders[0] : refund.orders) as {
    order_number?: string;
    payments?: { amount_bdt: number | string; status: string }[];
    refunds?: {
      id: string;
      status: string;
      requested_amount_bdt: number | string;
      approved_amount_bdt: number | string | null;
    }[];
  } | null;

  const { paidTotalBdt, remainingBdt } = calculateRemainingBalanceForDecision(
    (order?.payments ?? []).map((p) => ({
      amountBdt: Number(p.amount_bdt ?? 0),
      status: p.status,
    })),
    (order?.refunds ?? []).map((r) => ({
      id: r.id,
      status: r.status,
      requestedAmountBdt: Number(r.requested_amount_bdt ?? 0),
      approvedAmountBdt:
        r.approved_amount_bdt !== null && r.approved_amount_bdt !== undefined
          ? Number(r.approved_amount_bdt)
          : null,
    })),
    refund.id
  );

  // Enforce balance validation before approving, returning, processing, or finalizing a refund.
  // Migration 0007 trigger trg_refund_requires_paid_payment remains the authoritative DB guard.
  if (REFUND_BALANCE_ENFORCED_DECISIONS.has(parsed.data.status)) {
    if (paidTotalBdt <= 0) {
      return {
        status: 'error',
        message:
          parsed.data.status === 'refunded'
            ? 'Blocked: cannot mark a refund as paid when no verified payment exists for this order.'
            : 'Blocked: no verified paid payment exists for this order. Unpaid orders cannot be approved for refund.',
      };
    }

    const effectiveAmountBdt =
      parsed.data.approvedAmountBdt ?? Number(refund.requested_amount_bdt ?? 0);
    const amountCheck = validateRefundAmount(effectiveAmountBdt, remainingBdt);
    if (!amountCheck.valid) {
      return { status: 'error', message: amountCheck.reason };
    }
  }

  const updates: Record<string, unknown> = {
    status: parsed.data.status,
    approved_amount_bdt: parsed.data.approvedAmountBdt,
    shipping_responsibility: parsed.data.shippingResponsibility,
    admin_notes: parsed.data.adminNotes ?? '',
    decided_by: auth.userId,
    decided_at: new Date().toISOString(),
  };
  if (parsed.data.status === 'refunded') {
    updates.refunded_at = new Date().toISOString();
  }

  const { error } = await supabase
    .from('refunds')
    .update(updates)
    .eq('id', refund.id);
  if (error) return { status: 'error', message: error.message };

  // Reverse coupon & loyalty benefits only when cumulative refunded amount covers the full
  // verified paid balance (prevents partial refunds from wiping full-order discounts/points).
  if (parsed.data.status === 'refunded' && isServiceRoleConfigured()) {
    const priorRefundedPaisa = (order?.refunds ?? [])
      .filter((r) => r.id !== refund.id && r.status === 'refunded')
      .reduce(
        (sum, r) => sum + Math.round(Number(r.approved_amount_bdt ?? r.requested_amount_bdt ?? 0) * 100),
        0
      );
    const currentRefundPaisa = Math.round(
      Number(parsed.data.approvedAmountBdt ?? refund.requested_amount_bdt ?? 0) * 100
    );
    const paidPaisa = Math.round(paidTotalBdt * 100);
    if (paidPaisa > 0 && priorRefundedPaisa + currentRefundPaisa >= paidPaisa - 1) {
      const admin = createAdminSupabaseClient();
      await callOptionalPhase4Rpc(admin, 'reverse_order_benefits_atomic', {
        p_order_id: refund.order_id,
        p_reason: 'Full order refund completed',
      });
    }
  }

  await notifyAndAudit({
    actorId: auth.userId,
    auditAction: `refund_${parsed.data.status}`,
    entityType: 'refund',
    entityId: refund.id,
    oldValues: { status: refund.status },
    newValues: {
      status: parsed.data.status,
      approved_amount_bdt: parsed.data.approvedAmountBdt,
      has_admin_notes: Boolean(parsed.data.adminNotes?.trim()),
    },
    notifyUserId: refund.requested_by,
    notifyTitle: `Refund update (${order?.order_number ?? 'Order'})`,
    notifyBody: `Your refund claim status was updated to ${parsed.data.status.replace(/_/g, ' ')}.`,
    notifyEvent: 'refund_updated',
  });

  revalidateOrderPaths(refund.order_id);
  return { status: 'success', message: `Refund updated to "${parsed.data.status.replace(/_/g, ' ')}".` };
}
