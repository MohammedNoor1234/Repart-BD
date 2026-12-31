import { isSupabaseConfigured } from '@/lib/supabase/config';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { sanitizePostgrestSearch } from '@/lib/supabase/search';
import { buildPublicStorageUrl } from '@/lib/supabase/storage';
import { getServerAuthContext } from '@/lib/auth/session';
import { DEFAULT_SHIPPING_RULES } from '@/lib/domain/pricing';
import type {
  ConditionGrade,
  OrderStatus,
  PaymentMethod,
  RefundStatus,
  ShippingRules,
  TestStatus,
} from '@/types/domain';

export async function getShippingRules(): Promise<ShippingRules> {
  if (!isSupabaseConfigured()) return DEFAULT_SHIPPING_RULES;
  try {
    const supabase = await createServerSupabaseClient();
    const { data } = await supabase
      .from('site_settings')
      .select('value')
      .eq('key', 'shipping_rules')
      .maybeSingle();
    const val = (data?.value ?? null) as Record<string, unknown> | null;
    if (!val) return DEFAULT_SHIPPING_RULES;
    return {
      dhakaFlatBdt: Number(val.dhaka_flat_bdt ?? DEFAULT_SHIPPING_RULES.dhakaFlatBdt),
      outsideDhakaFlatBdt: Number(
        val.outside_dhaka_flat_bdt ?? DEFAULT_SHIPPING_RULES.outsideDhakaFlatBdt
      ),
      freeShippingThresholdBdt: Number(
        val.free_shipping_threshold_bdt ?? DEFAULT_SHIPPING_RULES.freeShippingThresholdBdt
      ),
    };
  } catch {
    return DEFAULT_SHIPPING_RULES;
  }
}

export interface LiveCartValidationItem {
  productId: string;
  sku: string;
  slug: string;
  name: string;
  priceBdt: number;
  stockQty: number;
  status: string;
  available: boolean;
  primaryImageUrl: string | null;
  conditionGrade: ConditionGrade;
  testStatus: TestStatus;
}

export async function getLiveProductsForCart(
  productIds: string[]
): Promise<LiveCartValidationItem[]> {
  if (!isSupabaseConfigured() || productIds.length === 0) return [];
  const validIds = productIds.filter((id) => /^[0-9a-f-]{36}$/i.test(id)).slice(0, 50);
  if (validIds.length === 0) return [];

  const supabase = await createServerSupabaseClient();
  const { data } = await supabase
    .from('products')
    .select(
      'id, sku, slug, name, price_bdt, stock_qty, status, condition_grade, test_status, product_images(storage_path, is_primary)'
    )
    .in('id', validIds);

  return (data ?? []).map((p) => {
    const imgs = (p.product_images ?? []) as { storage_path: string; is_primary: boolean }[];
    const primary = imgs.find((i) => i.is_primary) ?? imgs[0];
    return {
      productId: p.id,
      sku: p.sku,
      slug: p.slug,
      name: p.name,
      priceBdt: Number(p.price_bdt),
      stockQty: Number(p.stock_qty ?? 0),
      status: p.status,
      available: p.status === 'published' && Number(p.stock_qty ?? 0) > 0,
      primaryImageUrl: primary ? buildPublicStorageUrl('product-images', primary.storage_path) : null,
      conditionGrade: p.condition_grade as ConditionGrade,
      testStatus: p.test_status as TestStatus,
    };
  });
}

export interface OrderSummaryRow {
  id: string;
  orderNumber: string;
  customerName: string;
  customerPhone: string;
  subtotalBdt: number;
  deliveryFeeBdt: number;
  totalBdt: number;
  status: OrderStatus;
  paymentMethod: PaymentMethod | null;
  paymentStatus: string | null;
  itemCount: number;
  createdAt: string;
}

export interface OrderDetailData {
  id: string;
  orderNumber: string;
  userId: string;
  customerName: string;
  customerPhone: string;
  customerEmail: string | null;
  shippingAddress: {
    division?: string;
    district?: string;
    area?: string;
    street_address?: string;
    postal_code?: string;
  };
  deliveryMethod: string;
  deliveryInstructions: string;
  subtotalBdt: number;
  couponCode: string | null;
  discountBdt: number;
  loyaltyPointsRedeemed: number;
  loyaltyDiscountBdt: number;
  deliveryFeeBdt: number;
  totalBdt: number;
  status: OrderStatus;
  createdAt: string;
  updatedAt: string;
  items: {
    id: string;
    productId: string;
    skuSnapshot: string;
    nameSnapshot: string;
    conditionGradeSnapshot: ConditionGrade;
    testStatusSnapshot: TestStatus;
    unitPriceBdt: number;
    quantity: number;
    lineTotalBdt: number;
  }[];
  payment: {
    id: string;
    paymentMethod: PaymentMethod;
    amountBdt: number;
    status: string;
    manualReference: string | null;
    paidAt: string | null;
    notes: string;
  } | null;
  shipment: {
    id: string;
    courierName: string;
    trackingNumber: string;
    status: string;
    chargedToCustomerBdt: number;
    notes: string;
    dispatchedAt: string | null;
    deliveredAt: string | null;
  } | null;
  history: {
    id: string;
    fromStatus: OrderStatus | null;
    toStatus: OrderStatus;
    note: string;
    createdAt: string;
  }[];
  refunds: {
    id: string;
    reasonCategory: string;
    customerNotes: string;
    eligibleMaxBdt: number;
    requestedAmountBdt: number;
    approvedAmountBdt: number | null;
    status: RefundStatus;
    shippingResponsibility: string;
    adminNotes: string;
    createdAt: string;
    refundedAt: string | null;
  }[];
  paidTotalBdt: number;
  refundableBalanceBdt: number;
}

export async function getCustomerOrders(userId: string): Promise<OrderSummaryRow[]> {
  if (!isSupabaseConfigured()) return [];
  const supabase = await createServerSupabaseClient();
  const { data } = await supabase
    .from('orders')
    .select(
      'id, order_number, customer_name, customer_phone, subtotal_bdt, delivery_fee_bdt, total_bdt, status, created_at, payments(payment_method, status), order_items(quantity)'
    )
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(50);

  return mapOrderSummaryRows((data ?? []) as Record<string, unknown>[]);
}

export async function getAdminOrders(filters: {
  q?: string;
  status?: string;
  paymentStatus?: string;
}): Promise<OrderSummaryRow[]> {
  if (!isSupabaseConfigured()) return [];
  const auth = await getServerAuthContext();
  if (!auth.userId || !auth.isStaff) return [];

  const supabase = await createServerSupabaseClient();
  let query = supabase
    .from('orders')
    .select(
      'id, order_number, customer_name, customer_phone, subtotal_bdt, delivery_fee_bdt, total_bdt, status, created_at, payments(payment_method, status), order_items(quantity)'
    )
    .order('created_at', { ascending: false })
    .limit(100);

  if (filters.status) {
    query = query.eq('status', filters.status);
  }
  if (filters.q) {
    const safe = sanitizePostgrestSearch(filters.q);
    if (safe) {
      query = query.or(
        `order_number.ilike.%${safe}%,customer_name.ilike.%${safe}%,customer_phone.ilike.%${safe}%`
      );
    }
  }

  const { data } = await query;
  const rows = mapOrderSummaryRows((data ?? []) as Record<string, unknown>[]);
  if (filters.paymentStatus) {
    return rows.filter((r) => (r.paymentStatus ?? 'pending') === filters.paymentStatus);
  }
  return rows;
}

function mapOrderSummaryRows(rows: Record<string, unknown>[]): OrderSummaryRow[] {
  return rows.map((r) => {
    const payments = (Array.isArray(r.payments) ? r.payments : []) as {
      payment_method: PaymentMethod;
      status: string;
    }[];
    const items = (Array.isArray(r.order_items) ? r.order_items : []) as { quantity: number }[];
    const pay = payments[0] ?? null;
    return {
      id: String(r.id),
      orderNumber: String(r.order_number),
      customerName: String(r.customer_name ?? ''),
      customerPhone: String(r.customer_phone ?? ''),
      subtotalBdt: Number(r.subtotal_bdt ?? 0),
      deliveryFeeBdt: Number(r.delivery_fee_bdt ?? 0),
      totalBdt: Number(r.total_bdt ?? 0),
      status: String(r.status) as OrderStatus,
      paymentMethod: pay?.payment_method ?? null,
      paymentStatus: pay?.status ?? null,
      itemCount: items.reduce((sum, i) => sum + Number(i.quantity ?? 0), 0),
      createdAt: String(r.created_at),
    };
  });
}

async function fetchOrderDetail(orderId: string): Promise<OrderDetailData | null> {
  if (!/^[0-9a-f-]{36}$/i.test(orderId)) return null;
  const supabase = await createServerSupabaseClient();

  const { data: order } = await supabase
    .from('orders')
    .select('*')
    .eq('id', orderId)
    .maybeSingle();

  if (!order) return null;

  const [itemsRes, payRes, shipRes, histRes, refRes] = await Promise.all([
    supabase.from('order_items').select('*').eq('order_id', orderId),
    supabase.from('payments').select('*').eq('order_id', orderId).order('created_at', { ascending: false }),
    supabase.from('shipments').select('*').eq('order_id', orderId).order('created_at', { ascending: false }),
    supabase
      .from('order_status_history')
      .select('id, from_status, to_status, note, created_at')
      .eq('order_id', orderId)
      .order('created_at', { ascending: false }),
    supabase
      .from('refunds')
      .select('*')
      .eq('order_id', orderId)
      .order('created_at', { ascending: false }),
  ]);

  const payments = payRes.data ?? [];
  const pay = payments[0] ?? null;
  const ship = (shipRes.data ?? [])[0] ?? null;
  const refunds = refRes.data ?? [];

  const paidTotalBdt = payments
    .filter((p) => p.status === 'paid')
    .reduce((sum, p) => sum + Number(p.amount_bdt ?? 0), 0);

  const priorRefunded = refunds
    .filter((r) =>
      ['approved', 'return_in_progress', 'refund_processing', 'refunded'].includes(r.status)
    )
    .reduce((sum, r) => sum + Number(r.approved_amount_bdt ?? r.requested_amount_bdt ?? 0), 0);

  return {
    id: order.id,
    orderNumber: order.order_number,
    userId: order.user_id,
    customerName: order.customer_name,
    customerPhone: order.customer_phone,
    customerEmail: order.customer_email,
    shippingAddress: (order.shipping_address_snapshot ?? {}) as OrderDetailData['shippingAddress'],
    deliveryMethod: order.delivery_method,
    deliveryInstructions: order.delivery_instructions ?? '',
    subtotalBdt: Number(order.subtotal_bdt),
    couponCode: order.coupon_code ? String(order.coupon_code) : null,
    discountBdt: Number(order.discount_bdt ?? 0),
    loyaltyPointsRedeemed: Number(order.loyalty_points_redeemed ?? 0),
    loyaltyDiscountBdt: Number(order.loyalty_discount_bdt ?? 0),
    deliveryFeeBdt: Number(order.delivery_fee_bdt),
    totalBdt: Number(order.total_bdt),
    status: order.status as OrderStatus,
    createdAt: order.created_at,
    updatedAt: order.updated_at,
    items: (itemsRes.data ?? []).map((i) => ({
      id: i.id,
      productId: i.product_id,
      skuSnapshot: i.sku_snapshot,
      nameSnapshot: i.name_snapshot,
      conditionGradeSnapshot: i.condition_grade_snapshot as ConditionGrade,
      testStatusSnapshot: i.test_status_snapshot as TestStatus,
      unitPriceBdt: Number(i.unit_price_bdt),
      quantity: Number(i.quantity),
      lineTotalBdt: Number(i.line_total_bdt),
    })),
    payment: pay
      ? {
          id: pay.id,
          paymentMethod: pay.payment_method as PaymentMethod,
          amountBdt: Number(pay.amount_bdt),
          status: pay.status,
          manualReference: pay.manual_reference,
          paidAt: pay.paid_at,
          notes: pay.notes ?? '',
        }
      : null,
    shipment: ship
      ? {
          id: ship.id,
          courierName: ship.courier_name ?? '',
          trackingNumber: ship.tracking_number ?? '',
          status: ship.status,
          chargedToCustomerBdt: Number(ship.charged_to_customer_bdt ?? 0),
          notes: ship.notes ?? '',
          dispatchedAt: ship.dispatched_at,
          deliveredAt: ship.delivered_at,
        }
      : null,
    history: (histRes.data ?? []).map((h) => ({
      id: h.id,
      fromStatus: h.from_status as OrderStatus | null,
      toStatus: h.to_status as OrderStatus,
      note: h.note ?? '',
      createdAt: h.created_at,
    })),
    refunds: refunds.map((r) => ({
      id: r.id,
      reasonCategory: r.reason_category,
      customerNotes: r.customer_notes ?? '',
      eligibleMaxBdt: Number(r.eligible_max_bdt),
      requestedAmountBdt: Number(r.requested_amount_bdt),
      approvedAmountBdt: r.approved_amount_bdt !== null ? Number(r.approved_amount_bdt) : null,
      status: r.status as RefundStatus,
      shippingResponsibility: r.shipping_responsibility,
      adminNotes: r.admin_notes ?? '',
      createdAt: r.created_at,
      refundedAt: r.refunded_at,
    })),
    paidTotalBdt,
    refundableBalanceBdt: Math.max(0, Math.round((paidTotalBdt - priorRefunded) * 100) / 100),
  };
}

export async function getCustomerOrderById(
  orderId: string,
  userId: string
): Promise<OrderDetailData | null> {
  if (!isSupabaseConfigured()) return null;
  const detail = await fetchOrderDetail(orderId);
  if (!detail || detail.userId !== userId) return null;
  return detail;
}

export async function getAdminOrderById(orderId: string): Promise<OrderDetailData | null> {
  if (!isSupabaseConfigured()) return null;
  const auth = await getServerAuthContext();
  if (!auth.userId || !auth.isStaff) return null;
  return fetchOrderDetail(orderId);
}

export interface AdminRefundRow {
  id: string;
  orderId: string;
  orderNumber: string;
  customerName: string;
  reasonCategory: string;
  customerNotes: string;
  eligibleMaxBdt: number;
  requestedAmountBdt: number;
  approvedAmountBdt: number | null;
  shippingResponsibility: 'business' | 'customer' | 'shared';
  status: RefundStatus;
  adminNotes: string;
  orderPaidTotalBdt: number;
  createdAt: string;
  refundedAt: string | null;
}

export async function getAdminRefunds(): Promise<AdminRefundRow[]> {
  if (!isSupabaseConfigured()) return [];
  const auth = await getServerAuthContext();
  if (!auth.userId || !auth.isStaff) return [];

  const supabase = await createServerSupabaseClient();
  const { data } = await supabase
    .from('refunds')
    .select(
      '*, orders(order_number, customer_name, payments(amount_bdt, status))'
    )
    .order('created_at', { ascending: false })
    .limit(100);

  return (data ?? []).map((r) => {
    const order = (Array.isArray(r.orders) ? r.orders[0] : r.orders) as {
      order_number?: string;
      customer_name?: string;
      payments?: { amount_bdt: number | string; status: string }[];
    } | null;
    const paidTotal = (order?.payments ?? [])
      .filter((p) => p.status === 'paid')
      .reduce((sum, p) => sum + Number(p.amount_bdt ?? 0), 0);

    return {
      id: r.id,
      orderId: r.order_id,
      orderNumber: order?.order_number ?? 'Order',
      customerName: order?.customer_name ?? 'Customer',
      reasonCategory: r.reason_category,
      customerNotes: r.customer_notes ?? '',
      eligibleMaxBdt: Number(r.eligible_max_bdt),
      requestedAmountBdt: Number(r.requested_amount_bdt),
      approvedAmountBdt: r.approved_amount_bdt !== null ? Number(r.approved_amount_bdt) : null,
      shippingResponsibility: r.shipping_responsibility as 'business' | 'customer' | 'shared',
      status: r.status as RefundStatus,
      adminNotes: r.admin_notes ?? '',
      orderPaidTotalBdt: paidTotal,
      createdAt: r.created_at,
      refundedAt: r.refunded_at,
    };
  });
}
