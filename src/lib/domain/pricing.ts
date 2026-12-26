import type { ShippingRules } from '@/types/domain';

export const DEFAULT_SHIPPING_RULES: ShippingRules = {
  dhakaFlatBdt: 70,
  outsideDhakaFlatBdt: 130,
  freeShippingThresholdBdt: 5000,
};

/** Converts BDT amount to integer paisa to avoid IEEE-754 floating-point drift. */
export function toPaisa(bdt: number): number {
  if (!Number.isFinite(bdt)) {
    throw new Error('Invalid monetary amount');
  }
  return Math.round(bdt * 100);
}

export function fromPaisa(paisa: number): number {
  return Math.round(paisa) / 100;
}

export function formatBdt(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return `৳${safe.toLocaleString('en-BD', {
    minimumFractionDigits: safe % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
}

export interface CartLineInput {
  unitPriceBdt: number;
  quantity: number;
  availableStock: number;
}

export function calculateSubtotalBdt(items: CartLineInput[]): number {
  let subtotalPaisa = 0;

  for (const item of items) {
    if (!Number.isInteger(item.quantity) || item.quantity <= 0) {
      throw new Error('Item quantity must be a positive integer');
    }
    if (item.unitPriceBdt < 0) {
      throw new Error('Item price cannot be negative');
    }
    if (item.quantity > item.availableStock) {
      throw new Error(`Requested quantity (${item.quantity}) exceeds available stock (${item.availableStock})`);
    }
    subtotalPaisa += toPaisa(item.unitPriceBdt) * item.quantity;
  }

  return fromPaisa(subtotalPaisa);
}

export function calculateDeliveryFeeBdt(
  subtotalBdt: number,
  district: string,
  rules: ShippingRules = DEFAULT_SHIPPING_RULES
): number {
  if (subtotalBdt <= 0) {
    return 0;
  }
  if (subtotalBdt >= rules.freeShippingThresholdBdt) {
    return 0;
  }
  const normalized = district.trim().toLowerCase();
  const isDhaka = normalized === 'dhaka' || normalized === 'dhaka metro';
  return isDhaka ? rules.dhakaFlatBdt : rules.outsideDhakaFlatBdt;
}

export function calculateOrderTotals(
  items: CartLineInput[],
  district: string,
  rules: ShippingRules = DEFAULT_SHIPPING_RULES
): { subtotalBdt: number; deliveryFeeBdt: number; totalBdt: number } {
  const subtotalBdt = calculateSubtotalBdt(items);
  const deliveryFeeBdt = calculateDeliveryFeeBdt(subtotalBdt, district, rules);
  const totalBdt = fromPaisa(toPaisa(subtotalBdt) + toPaisa(deliveryFeeBdt));
  return { subtotalBdt, deliveryFeeBdt, totalBdt };
}

export function validateRefundAmount(requestedBdt: number, eligibleMaxBdt: number): {
  valid: boolean;
  reason?: string;
} {
  if (!Number.isFinite(requestedBdt) || requestedBdt <= 0) {
    return { valid: false, reason: 'Refund amount must be greater than zero.' };
  }
  if (eligibleMaxBdt <= 0) {
    return { valid: false, reason: 'No refundable balance remains on this order.' };
  }
  if (toPaisa(requestedBdt) > toPaisa(eligibleMaxBdt)) {
    return {
      valid: false,
      reason: `Refund amount (${formatBdt(requestedBdt)}) cannot exceed eligible paid amount (${formatBdt(eligibleMaxBdt)}).`,
    };
  }
  return { valid: true };
}
