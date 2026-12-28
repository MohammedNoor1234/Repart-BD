import type { BuybackStatus } from '@/types/domain';

export type InspectionStageFilter = 'all' | 'received' | 'inspecting' | 'ready' | 'flagged';
export type InspectionSort = 'oldest' | 'newest';
export type ReceiptMethodFilter = '' | 'pickup' | 'dropoff' | 'courier';

export interface InspectionQueueRow {
  id: string;
  referenceCode: string;
  categoryId: string;
  categoryName: string;
  brandName: string;
  modelName: string;
  conditionSummary: string;
  faultDescription: string;
  powersOn: boolean;
  pickupPreference: 'pickup' | 'dropoff' | 'courier';
  expectedPriceBdt: number | null;
  status: Extract<BuybackStatus, 'received' | 'inspecting'>;
  contactName: string;
  contactPhone: string;
  createdAt: string;
  updatedAt: string;
  receivedAt: string | null;
  receiptMethod: 'pickup' | 'dropoff' | 'courier' | null;
  packageCondition: string | null;
  trackingReference: string | null;
  inspection: {
    id: string;
    inspectedAt: string;
    receivedCondition: string;
    powerStatus: string;
    ownershipVerified: boolean;
    batterySafetyOk: boolean;
    hasRestrictedIdentifier: boolean;
  } | null;
  readyForFinalOffer: boolean;
  isFlagged: boolean;
}

export interface InspectionQueueSummary {
  totalActive: number;
  awaitingInspection: number;
  currentlyInspecting: number;
  readyForFinalOffer: number;
  flaggedCount: number;
}

export interface InspectionFilterParams {
  q: string;
  stage: InspectionStageFilter;
  category: string;
  method: ReceiptMethodFilter;
  sort: InspectionSort;
}

const VALID_STAGES: ReadonlySet<InspectionStageFilter> = new Set([
  'all',
  'received',
  'inspecting',
  'ready',
  'flagged',
]);

const VALID_METHODS: ReadonlySet<ReceiptMethodFilter> = new Set([
  '',
  'pickup',
  'dropoff',
  'courier',
]);

export function normalizeInspectionFilters(raw: {
  q?: string;
  stage?: string;
  category?: string;
  method?: string;
  sort?: string;
}): InspectionFilterParams {
  const stageCandidate = (raw.stage ?? 'all').trim().toLowerCase() as InspectionStageFilter;
  const methodCandidate = (raw.method ?? '').trim().toLowerCase() as ReceiptMethodFilter;
  const sortCandidate = (raw.sort ?? 'oldest').trim().toLowerCase();

  return {
    q: (raw.q ?? '').trim().slice(0, 100),
    stage: VALID_STAGES.has(stageCandidate) ? stageCandidate : 'all',
    category: (raw.category ?? '').trim(),
    method: VALID_METHODS.has(methodCandidate) ? methodCandidate : '',
    sort: sortCandidate === 'newest' ? 'newest' : 'oldest',
  };
}

export function computeInspectionSummary(rows: InspectionQueueRow[]): InspectionQueueSummary {
  let awaitingInspection = 0;
  let currentlyInspecting = 0;
  let readyForFinalOffer = 0;
  let flaggedCount = 0;

  for (const row of rows) {
    if (row.status === 'received') awaitingInspection += 1;
    if (row.status === 'inspecting') currentlyInspecting += 1;
    if (row.readyForFinalOffer) readyForFinalOffer += 1;
    if (row.isFlagged) flaggedCount += 1;
  }

  return {
    totalActive: rows.length,
    awaitingInspection,
    currentlyInspecting,
    readyForFinalOffer,
    flaggedCount,
  };
}

export function filterAndSortInspections(
  rows: InspectionQueueRow[],
  filters: InspectionFilterParams
): InspectionQueueRow[] {
  const qLower = filters.q.toLowerCase();

  const filtered = rows.filter((row) => {
    if (filters.stage === 'received' && row.status !== 'received') return false;
    if (filters.stage === 'inspecting' && row.status !== 'inspecting') return false;
    if (filters.stage === 'ready' && !row.readyForFinalOffer) return false;
    if (filters.stage === 'flagged' && !row.isFlagged) return false;

    if (filters.category && row.categoryId !== filters.category) return false;

    if (filters.method) {
      const effectiveMethod = row.receiptMethod ?? row.pickupPreference;
      if (effectiveMethod !== filters.method) return false;
    }

    if (qLower) {
      const hay = [
        row.referenceCode,
        row.brandName,
        row.modelName,
        row.categoryName,
        row.contactName,
        row.contactPhone,
        row.trackingReference ?? '',
      ]
        .join(' ')
        .toLowerCase();
      if (!hay.includes(qLower)) return false;
    }

    return true;
  });

  return filtered.sort((a, b) => {
    const tA = new Date(a.receivedAt ?? a.createdAt).getTime();
    const tB = new Date(b.receivedAt ?? b.createdAt).getTime();
    return filters.sort === 'newest' ? tB - tA : tA - tB;
  });
}

export function buildInspectionsUrl(
  base: InspectionFilterParams,
  overrides: Partial<InspectionFilterParams>
): string {
  const next: InspectionFilterParams = { ...base, ...overrides };
  const params = new URLSearchParams();
  if (next.stage !== 'all') params.set('stage', next.stage);
  if (next.q) params.set('q', next.q);
  if (next.category) params.set('category', next.category);
  if (next.method) params.set('method', next.method);
  if (next.sort !== 'oldest') params.set('sort', next.sort);
  const qs = params.toString();
  return qs ? `/admin/inspections?${qs}` : '/admin/inspections';
}

export function formatWaitDuration(fromIso: string | null, nowMs = Date.now()): string {
  if (!fromIso) return 'Receipt date pending';
  const started = new Date(fromIso).getTime();
  if (!Number.isFinite(started)) return 'Receipt date pending';
  const diffHours = Math.max(0, Math.floor((nowMs - started) / 3_600_000));
  if (diffHours < 1) return '< 1h at hub';
  if (diffHours < 24) return `${diffHours}h at hub`;
  const days = Math.floor(diffHours / 24);
  return `${days}d at hub`;
}

export function hasActiveInspectionFilters(filters: InspectionFilterParams): boolean {
  return Boolean(
    filters.q ||
      filters.stage !== 'all' ||
      filters.category ||
      filters.method ||
      filters.sort !== 'oldest'
  );
}
