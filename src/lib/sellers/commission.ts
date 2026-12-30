/**
 * Pure paisa-exact commission & seller earnings calculator.
 * Keeps all financial math server-controlled and auditable without float drift.
 */
export interface SellerEarningBreakdown {
  grossAmountBdt: number;
  commissionRatePct: number;
  commissionBdt: number;
  netEarningBdt: number;
}

export function calculateSellerEarning(
  grossAmountBdt: number,
  commissionRatePct: number
): SellerEarningBreakdown {
  const safeGross = Number.isFinite(grossAmountBdt) ? Math.max(0, grossAmountBdt) : 0;
  const safeRate = Number.isFinite(commissionRatePct)
    ? Math.min(50, Math.max(0, commissionRatePct))
    : 10;

  const grossPaisa = Math.round(safeGross * 100);
  const commissionPaisa = Math.round((grossPaisa * safeRate) / 100);
  const netPaisa = Math.max(0, grossPaisa - commissionPaisa);

  return {
    grossAmountBdt: grossPaisa / 100,
    commissionRatePct: Math.round(safeRate * 100) / 100,
    commissionBdt: commissionPaisa / 100,
    netEarningBdt: netPaisa / 100,
  };
}

export interface PayoutSummary {
  totalGrossBdt: number;
  totalCommissionBdt: number;
  pendingPayoutBdt: number;
  approvedPayoutBdt: number;
  paidPayoutBdt: number;
  heldPayoutBdt: number;
}

export function summarizeSellerPayouts(
  rows: readonly {
    grossAmountBdt: number;
    commissionBdt: number;
    netEarningBdt: number;
    status: string;
  }[]
): PayoutSummary {
  let grossP = 0;
  let commP = 0;
  let pendingP = 0;
  let approvedP = 0;
  let paidP = 0;
  let heldP = 0;

  for (const r of rows) {
    grossP += Math.round(r.grossAmountBdt * 100);
    commP += Math.round(r.commissionBdt * 100);
    const netP = Math.round(r.netEarningBdt * 100);
    if (r.status === 'paid') paidP += netP;
    else if (r.status === 'approved') approvedP += netP;
    else if (r.status === 'held') heldP += netP;
    else pendingP += netP;
  }

  return {
    totalGrossBdt: grossP / 100,
    totalCommissionBdt: commP / 100,
    pendingPayoutBdt: pendingP / 100,
    approvedPayoutBdt: approvedP / 100,
    paidPayoutBdt: paidP / 100,
    heldPayoutBdt: heldP / 100,
  };
}
