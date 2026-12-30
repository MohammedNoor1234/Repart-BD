export type AnalyticsRange = '7d' | '30d' | '90d' | 'all';

export type AnalyticsCsvDataset =
  | 'orders'
  | 'revenue'
  | 'buybacks'
  | 'repairs'
  | 'inventory'
  | 'recovery';

export const ANALYTICS_RANGE_OPTIONS: { value: AnalyticsRange; label: string; days: number | null }[] = [
  { value: '7d', label: '7 Days', days: 7 },
  { value: '30d', label: '30 Days', days: 30 },
  { value: '90d', label: '90 Days', days: 90 },
  { value: 'all', label: 'All Time', days: null },
];

export const ANALYTICS_DATASETS: { value: AnalyticsCsvDataset; label: string }[] = [
  { value: 'orders', label: 'Orders Summary' },
  { value: 'revenue', label: 'Revenue & Payments' },
  { value: 'buybacks', label: 'Buybacks' },
  { value: 'repairs', label: 'Repairs' },
  { value: 'inventory', label: 'Inventory Movements' },
  { value: 'recovery', label: 'Recovery & E-Waste' },
];

export function parseAnalyticsRange(input: string | null | undefined): AnalyticsRange {
  if (input === '7d' || input === '30d' || input === '90d' || input === 'all') return input;
  return '30d';
}

export function getRangeStartIso(range: AnalyticsRange, now = new Date()): string | null {
  const opt = ANALYTICS_RANGE_OPTIONS.find((o) => o.value === range);
  if (!opt || opt.days === null) return null;
  return new Date(now.getTime() - opt.days * 24 * 60 * 60 * 1000).toISOString();
}

export function getRangeLabel(range: AnalyticsRange): string {
  return ANALYTICS_RANGE_OPTIONS.find((o) => o.value === range)?.label ?? '30 Days';
}

export interface CountBucket {
  key: string;
  label: string;
  count: number;
  amountBdt?: number;
}

export interface TrendPoint {
  date: string;
  orders: number;
  paidRevenueBdt: number;
  repairs: number;
}

export interface AnalyticsSourceRows {
  orders: { id: string; status: string; total_bdt: number | string; created_at: string }[];
  payments: { id: string; payable_type: string; status: string; amount_bdt: number | string; created_at: string }[];
  buybacks: { id: string; status: string; expected_price_bdt: number | string | null; created_at: string }[];
  quotations: { id: string; stage: string; status: string; offered_amount_bdt: number | string; created_at: string }[];
  repairs: { id: string; status: string; final_cost_bdt: number | string | null; estimated_cost_bdt: number | string | null; created_at: string }[];
  products: { id: string; stock_qty: number; min_stock_threshold: number; status: string; price_bdt: number | string }[];
  movements: { id: string; movement_type: string; quantity_delta: number; created_at: string }[];
  recoveryRecords: { id: string; acquisition_cost_bdt: number | string; recovery_labor_cost_bdt: number | string; recovery_date: string }[];
  recoveredComponents: { id: string; quantity: number; allocated_cost_bdt: number | string; added_to_inventory: boolean; created_at: string }[];
}

export interface AdminAnalyticsSummary {
  range: AnalyticsRange;
  rangeLabel: string;
  generatedAt: string;
  orders: {
    total: number;
    completed: number;
    cancelled: number;
    byStatus: CountBucket[];
  };
  revenue: {
    paidOrderRevenueBdt: number;
    pendingUnverifiedBdt: number;
    refundedFailedBdt: number;
    recordedOrderValueExcludingCancelledBdt: number;
    byPaymentStatus: CountBucket[];
  };
  buybacks: {
    total: number;
    completed: number;
    acceptedFinalQuoteValueBdt: number;
    expectedValueSubmittedBdt: number;
    byStatus: CountBucket[];
  };
  repairs: {
    total: number;
    completed: number;
    pendingActive: number;
    cancelledRejected: number;
    completedRepairValueBdt: number;
    byStatus: CountBucket[];
  };
  inventory: {
    totalProducts: number;
    publishedProducts: number;
    lowStockItems: number;
    outOfStockItems: number;
    totalUnitsInStock: number;
    inventoryRetailValueBdt: number;
    movementsByType: CountBucket[];
  };
  recovery: {
    totalRecoveryRecords: number;
    totalRecoveredComponentUnits: number;
    unitsAddedToInventory: number;
    totalAcquisitionCostBdt: number;
    totalLaborCostBdt: number;
    totalAllocatedComponentValueBdt: number;
  };
  trends: TrendPoint[];
}

function toPaisa(value: number | string | null | undefined): number {
  const n = Number(value ?? 0);
  return Number.isFinite(n) ? Math.round(n * 100) : 0;
}

function fromPaisa(paisa: number): number {
  return Math.round(paisa) / 100;
}

function labelize(raw: string): string {
  return raw
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (m) => m.toUpperCase());
}

function dateKey(iso: string): string {
  if (!iso || iso.length < 10) return 'unknown';
  return iso.slice(0, 10);
}

function countByKey(keys: string[], amountsPaisa?: Map<string, number>): CountBucket[] {
  const counts = new Map<string, number>();
  for (const k of keys) {
    counts.set(k, (counts.get(k) ?? 0) + 1);
  }
  return Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([key, count]) => ({
      key,
      label: labelize(key),
      count,
      ...(amountsPaisa ? { amountBdt: fromPaisa(amountsPaisa.get(key) ?? 0) } : {}),
    }));
}

export function buildAdminAnalyticsSummary(
  rows: AnalyticsSourceRows,
  range: AnalyticsRange,
  now = new Date()
): AdminAnalyticsSummary {
  const ordersCompleted = rows.orders.filter((o) => o.status === 'delivered').length;
  const ordersCancelled = rows.orders.filter((o) => o.status === 'cancelled').length;
  const orderValueByStatus = new Map<string, number>();
  let recordedOrderExclCancelledPaisa = 0;

  for (const o of rows.orders) {
    const p = toPaisa(o.total_bdt);
    orderValueByStatus.set(o.status, (orderValueByStatus.get(o.status) ?? 0) + p);
    if (o.status !== 'cancelled' && o.status !== 'refunded') {
      recordedOrderExclCancelledPaisa += p;
    }
  }

  // Payments scoped strictly to order payments (buyback payouts excluded from store revenue).
  const orderPayments = rows.payments.filter((p) => p.payable_type === 'order');
  let paidPaisa = 0;
  let pendingUnverifiedPaisa = 0;
  let refundedFailedPaisa = 0;
  const paymentValueByStatus = new Map<string, number>();

  for (const p of orderPayments) {
    const amt = toPaisa(p.amount_bdt);
    paymentValueByStatus.set(p.status, (paymentValueByStatus.get(p.status) ?? 0) + amt);
    if (p.status === 'paid') paidPaisa += amt;
    else if (p.status === 'pending' || p.status === 'processing' || p.status === 'unpaid') {
      pendingUnverifiedPaisa += amt;
    } else {
      refundedFailedPaisa += amt;
    }
  }

  const buybacksCompleted = rows.buybacks.filter(
    (b) => b.status === 'completed' || b.status === 'converted_to_inventory'
  ).length;
  let expectedBuybackPaisa = 0;
  for (const b of rows.buybacks) {
    if (b.expected_price_bdt !== null && b.expected_price_bdt !== undefined) {
      expectedBuybackPaisa += toPaisa(b.expected_price_bdt);
    }
  }
  let acceptedFinalQuotePaisa = 0;
  for (const q of rows.quotations) {
    if (q.status === 'accepted') {
      acceptedFinalQuotePaisa += toPaisa(q.offered_amount_bdt);
    }
  }

  const repairsCompleted = rows.repairs.filter((r) => r.status === 'completed').length;
  const repairsCancelledRejected = rows.repairs.filter(
    (r) => r.status === 'cancelled' || r.status === 'rejected'
  ).length;
  const repairsPendingActive = rows.repairs.length - repairsCompleted - repairsCancelledRejected;
  let completedRepairPaisa = 0;
  for (const r of rows.repairs) {
    if (r.status === 'completed') {
      completedRepairPaisa += toPaisa(r.final_cost_bdt ?? r.estimated_cost_bdt ?? 0);
    }
  }

  let publishedProducts = 0;
  let lowStockItems = 0;
  let outOfStockItems = 0;
  let totalUnitsInStock = 0;
  let retailValuePaisa = 0;
  for (const p of rows.products) {
    const qty = Math.max(0, Number(p.stock_qty ?? 0));
    const min = Math.max(0, Number(p.min_stock_threshold ?? 0));
    if (p.status === 'published') publishedProducts += 1;
    if (qty === 0) outOfStockItems += 1;
    else if (qty <= min) lowStockItems += 1;
    totalUnitsInStock += qty;
    retailValuePaisa += toPaisa(p.price_bdt) * qty;
  }

  const movementDeltas = new Map<string, number>();
  for (const m of rows.movements) {
    movementDeltas.set(m.movement_type, (movementDeltas.get(m.movement_type) ?? 0) + Number(m.quantity_delta ?? 0));
  }
  const movementCounts = new Map<string, number>();
  for (const m of rows.movements) {
    movementCounts.set(m.movement_type, (movementCounts.get(m.movement_type) ?? 0) + 1);
  }
  const movementsByType: CountBucket[] = Array.from(movementCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([key, count]) => ({
      key,
      label: `${labelize(key)} (net ${movementDeltas.get(key) ?? 0})`,
      count,
    }));

  let totalAcquisitionPaisa = 0;
  let totalLaborPaisa = 0;
  for (const r of rows.recoveryRecords) {
    totalAcquisitionPaisa += toPaisa(r.acquisition_cost_bdt);
    totalLaborPaisa += toPaisa(r.recovery_labor_cost_bdt);
  }
  let totalRecoveredUnits = 0;
  let unitsAddedToInventory = 0;
  let totalAllocatedPaisa = 0;
  for (const c of rows.recoveredComponents) {
    const qty = Math.max(0, Number(c.quantity ?? 0));
    totalRecoveredUnits += qty;
    if (c.added_to_inventory) unitsAddedToInventory += qty;
    totalAllocatedPaisa += toPaisa(c.allocated_cost_bdt) * qty;
  }

  const trendMap = new Map<string, { orders: number; paidPaisa: number; repairs: number }>();
  const touchDay = (day: string) => {
    if (!trendMap.has(day)) trendMap.set(day, { orders: 0, paidPaisa: 0, repairs: 0 });
    return trendMap.get(day)!;
  };
  for (const o of rows.orders) {
    const d = dateKey(o.created_at);
    if (d !== 'unknown') touchDay(d).orders += 1;
  }
  for (const p of orderPayments) {
    if (p.status === 'paid') {
      const d = dateKey(p.created_at);
      if (d !== 'unknown') touchDay(d).paidPaisa += toPaisa(p.amount_bdt);
    }
  }
  for (const r of rows.repairs) {
    const d = dateKey(r.created_at);
    if (d !== 'unknown') touchDay(d).repairs += 1;
  }

  const trends: TrendPoint[] = Array.from(trendMap.entries())
    .sort((a, b) => a[0].localeCompare(b[0]))
    .slice(-30)
    .map(([date, val]) => ({
      date,
      orders: val.orders,
      paidRevenueBdt: fromPaisa(val.paidPaisa),
      repairs: val.repairs,
    }));

  return {
    range,
    rangeLabel: getRangeLabel(range),
    generatedAt: now.toISOString(),
    orders: {
      total: rows.orders.length,
      completed: ordersCompleted,
      cancelled: ordersCancelled,
      byStatus: countByKey(rows.orders.map((o) => o.status), orderValueByStatus),
    },
    revenue: {
      paidOrderRevenueBdt: fromPaisa(paidPaisa),
      pendingUnverifiedBdt: fromPaisa(pendingUnverifiedPaisa),
      refundedFailedBdt: fromPaisa(refundedFailedPaisa),
      recordedOrderValueExcludingCancelledBdt: fromPaisa(recordedOrderExclCancelledPaisa),
      byPaymentStatus: countByKey(orderPayments.map((p) => p.status), paymentValueByStatus),
    },
    buybacks: {
      total: rows.buybacks.length,
      completed: buybacksCompleted,
      acceptedFinalQuoteValueBdt: fromPaisa(acceptedFinalQuotePaisa),
      expectedValueSubmittedBdt: fromPaisa(expectedBuybackPaisa),
      byStatus: countByKey(rows.buybacks.map((b) => b.status)),
    },
    repairs: {
      total: rows.repairs.length,
      completed: repairsCompleted,
      pendingActive: repairsPendingActive,
      cancelledRejected: repairsCancelledRejected,
      completedRepairValueBdt: fromPaisa(completedRepairPaisa),
      byStatus: countByKey(rows.repairs.map((r) => r.status)),
    },
    inventory: {
      totalProducts: rows.products.length,
      publishedProducts,
      lowStockItems,
      outOfStockItems,
      totalUnitsInStock,
      inventoryRetailValueBdt: fromPaisa(retailValuePaisa),
      movementsByType,
    },
    recovery: {
      totalRecoveryRecords: rows.recoveryRecords.length,
      totalRecoveredComponentUnits: totalRecoveredUnits,
      unitsAddedToInventory,
      totalAcquisitionCostBdt: fromPaisa(totalAcquisitionPaisa),
      totalLaborCostBdt: fromPaisa(totalLaborPaisa),
      totalAllocatedComponentValueBdt: fromPaisa(totalAllocatedPaisa),
    },
    trends,
  };
}

/**
 * Escapes CSV fields per RFC 4180 and neutralizes spreadsheet formula injection
 * (`=`, `+`, `-`, `@`, `\t`, `\r` prefixes) by prefixing a single quote.
 */
export function escapeCsvCell(raw: string | number | boolean | null | undefined): string {
  const str = raw === null || raw === undefined ? '' : String(raw);
  const neutralized = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  if (/[",\r\n]/.test(neutralized)) {
    return `"${neutralized.replace(/"/g, '""')}"`;
  }
  return neutralized;
}

export function buildAnalyticsCsv(
  summary: AdminAnalyticsSummary,
  dataset: AnalyticsCsvDataset
): string {
  const lines: string[] = [];
  const pushRow = (cols: (string | number | boolean | null | undefined)[]) => {
    lines.push(cols.map(escapeCsvCell).join(','));
  };

  pushRow(['dataset', 'period', 'metric_or_group', 'count', 'amount_bdt']);

  if (dataset === 'orders') {
    pushRow(['orders', summary.rangeLabel, 'total_orders', summary.orders.total, summary.revenue.recordedOrderValueExcludingCancelledBdt]);
    pushRow(['orders', summary.rangeLabel, 'completed_delivered', summary.orders.completed, '']);
    pushRow(['orders', summary.rangeLabel, 'cancelled', summary.orders.cancelled, '']);
    for (const b of summary.orders.byStatus) {
      pushRow(['orders_by_status', summary.rangeLabel, b.key, b.count, b.amountBdt ?? 0]);
    }
  } else if (dataset === 'revenue') {
    pushRow(['revenue', summary.rangeLabel, 'paid_order_revenue', '', summary.revenue.paidOrderRevenueBdt]);
    pushRow(['revenue', summary.rangeLabel, 'pending_unverified_payments', '', summary.revenue.pendingUnverifiedBdt]);
    pushRow(['revenue', summary.rangeLabel, 'refunded_or_failed_payments', '', summary.revenue.refundedFailedBdt]);
    for (const b of summary.revenue.byPaymentStatus) {
      pushRow(['payments_by_status', summary.rangeLabel, b.key, b.count, b.amountBdt ?? 0]);
    }
  } else if (dataset === 'buybacks') {
    pushRow(['buybacks', summary.rangeLabel, 'total_requests', summary.buybacks.total, summary.buybacks.expectedValueSubmittedBdt]);
    pushRow(['buybacks', summary.rangeLabel, 'completed_or_converted', summary.buybacks.completed, summary.buybacks.acceptedFinalQuoteValueBdt]);
    for (const b of summary.buybacks.byStatus) {
      pushRow(['buybacks_by_status', summary.rangeLabel, b.key, b.count, '']);
    }
  } else if (dataset === 'repairs') {
    pushRow(['repairs', summary.rangeLabel, 'total_bookings', summary.repairs.total, '']);
    pushRow(['repairs', summary.rangeLabel, 'completed', summary.repairs.completed, summary.repairs.completedRepairValueBdt]);
    pushRow(['repairs', summary.rangeLabel, 'active_pending', summary.repairs.pendingActive, '']);
    pushRow(['repairs', summary.rangeLabel, 'cancelled_or_rejected', summary.repairs.cancelledRejected, '']);
    for (const b of summary.repairs.byStatus) {
      pushRow(['repairs_by_status', summary.rangeLabel, b.key, b.count, '']);
    }
  } else if (dataset === 'inventory') {
    pushRow(['inventory', summary.rangeLabel, 'total_products', summary.inventory.totalProducts, summary.inventory.inventoryRetailValueBdt]);
    pushRow(['inventory', summary.rangeLabel, 'published_products', summary.inventory.publishedProducts, '']);
    pushRow(['inventory', summary.rangeLabel, 'low_stock_items', summary.inventory.lowStockItems, '']);
    pushRow(['inventory', summary.rangeLabel, 'out_of_stock_items', summary.inventory.outOfStockItems, '']);
    pushRow(['inventory', summary.rangeLabel, 'total_units_in_stock', summary.inventory.totalUnitsInStock, '']);
    for (const b of summary.inventory.movementsByType) {
      pushRow(['inventory_movements', summary.rangeLabel, b.label, b.count, '']);
    }
  } else {
    pushRow(['recovery', summary.rangeLabel, 'recovery_records', summary.recovery.totalRecoveryRecords, summary.recovery.totalAcquisitionCostBdt]);
    pushRow(['recovery', summary.rangeLabel, 'recovery_labor_cost', '', summary.recovery.totalLaborCostBdt]);
    pushRow(['recovery', summary.rangeLabel, 'recovered_component_units', summary.recovery.totalRecoveredComponentUnits, summary.recovery.totalAllocatedComponentValueBdt]);
    pushRow(['recovery', summary.rangeLabel, 'units_added_to_inventory', summary.recovery.unitsAddedToInventory, '']);
  }

  return `${lines.join('\r\n')}\r\n`;
}

export function isAnalyticsCsvDataset(value: string | null | undefined): value is AnalyticsCsvDataset {
  return ANALYTICS_DATASETS.some((d) => d.value === value);
}
