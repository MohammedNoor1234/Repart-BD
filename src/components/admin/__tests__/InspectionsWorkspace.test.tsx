import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const actionMocks = vi.hoisted(() => ({
  saveDeviceInspectionAction: vi.fn(),
  uploadInspectionEvidenceAction: vi.fn(),
  removeInspectionEvidenceAction: vi.fn(),
}));

vi.mock('@/lib/buyback/actions', () => ({
  saveDeviceInspectionAction: actionMocks.saveDeviceInspectionAction,
  uploadInspectionEvidenceAction: actionMocks.uploadInspectionEvidenceAction,
  removeInspectionEvidenceAction: actionMocks.removeInspectionEvidenceAction,
}));

import { DeviceInspectionForm } from '@/components/admin/DeviceInspectionForm';
import { InspectionQueueTable } from '@/components/admin/InspectionQueueTable';
import {
  buildInspectionsUrl,
  computeInspectionSummary,
  filterAndSortInspections,
  formatWaitDuration,
  hasActiveInspectionFilters,
  normalizeInspectionFilters,
  type InspectionQueueRow,
} from '@/lib/buyback/inspections';

const SAMPLE_ROWS: InspectionQueueRow[] = [
  {
    id: '11111111-1111-4111-8111-111111111111',
    referenceCode: 'RPB-261220-AAAA',
    categoryId: 'cat-phone',
    categoryName: 'Smartphones',
    brandName: 'Samsung',
    modelName: 'Galaxy S22',
    conditionSummary: 'Cracked screen',
    faultDescription: 'Display shattered, touch works partially.',
    powersOn: true,
    pickupPreference: 'courier',
    expectedPriceBdt: 9500,
    status: 'received',
    contactName: 'Tariq Hasan',
    contactPhone: '01711111111',
    createdAt: '2026-12-20T08:00:00Z',
    updatedAt: '2026-12-21T08:00:00Z',
    receivedAt: '2026-12-21T08:00:00Z',
    receiptMethod: 'courier',
    packageCondition: 'Intact',
    trackingReference: 'TRK-101',
    inspection: null,
    readyForFinalOffer: false,
    isFlagged: false,
  },
  {
    id: '22222222-2222-4222-8222-222222222222',
    referenceCode: 'RPB-261222-BBBB',
    categoryId: 'cat-laptop',
    categoryName: 'Laptops',
    brandName: 'Lenovo',
    modelName: 'ThinkPad T480',
    conditionSummary: 'Dead motherboard',
    faultDescription: 'No power after liquid spill.',
    powersOn: false,
    pickupPreference: 'dropoff',
    expectedPriceBdt: 12000,
    status: 'inspecting',
    contactName: 'Nadia Rahman',
    contactPhone: '01822222222',
    createdAt: '2026-12-22T08:00:00Z',
    updatedAt: '2026-12-23T10:00:00Z',
    receivedAt: '2026-12-23T08:00:00Z',
    receiptMethod: 'dropoff',
    packageCondition: 'Sealed',
    trackingReference: null,
    inspection: {
      id: 'insp-1',
      inspectedAt: '2026-12-23T10:00:00Z',
      receivedCondition: 'Liquid residue on board',
      powerStatus: 'No power',
      ownershipVerified: true,
      batterySafetyOk: true,
      hasRestrictedIdentifier: true,
    },
    readyForFinalOffer: true,
    isFlagged: false,
  },
  {
    id: '33333333-3333-4333-8333-333333333333',
    referenceCode: 'RPB-261224-CCCC',
    categoryId: 'cat-laptop',
    categoryName: 'Laptops',
    brandName: 'HP',
    modelName: 'Pavilion 15',
    conditionSummary: 'Swollen battery',
    faultDescription: 'Battery bulges slightly.',
    powersOn: false,
    pickupPreference: 'pickup',
    expectedPriceBdt: 7000,
    status: 'inspecting',
    contactName: 'Arif Karim',
    contactPhone: '01933333333',
    createdAt: '2026-12-24T08:00:00Z',
    updatedAt: '2026-12-24T12:00:00Z',
    receivedAt: '2026-12-24T09:00:00Z',
    receiptMethod: 'pickup',
    packageCondition: 'Boxed',
    trackingReference: null,
    inspection: {
      id: 'insp-2',
      inspectedAt: '2026-12-24T12:00:00Z',
      receivedCondition: 'Chasis lifted near trackpad',
      powerStatus: 'No power',
      ownershipVerified: false,
      batterySafetyOk: false,
      hasRestrictedIdentifier: false,
    },
    readyForFinalOffer: true,
    isFlagged: true,
  },
];

describe('Inspection workspace pure helpers', () => {
  it('normalizes invalid query params safely', () => {
    const normalized = normalizeInspectionFilters({
      q: '  thinkpad ',
      stage: 'bogus',
      method: 'teleport',
      sort: 'random',
    });
    expect(normalized).toEqual({
      q: 'thinkpad',
      stage: 'all',
      category: '',
      method: '',
      sort: 'oldest',
    });
    expect(hasActiveInspectionFilters(normalized)).toBe(true);
    expect(hasActiveInspectionFilters(normalizeInspectionFilters({}))).toBe(false);
  });

  it('computes accurate summary KPIs across active records', () => {
    expect(computeInspectionSummary(SAMPLE_ROWS)).toEqual({
      totalActive: 3,
      awaitingInspection: 1,
      currentlyInspecting: 2,
      readyForFinalOffer: 2,
      flaggedCount: 1,
    });
  });

  it('filters by stage, category, method, search, and sorts FIFO/LIFO', () => {
    expect(
      filterAndSortInspections(SAMPLE_ROWS, normalizeInspectionFilters({ stage: 'received' })).map(
        (r) => r.referenceCode
      )
    ).toEqual(['RPB-261220-AAAA']);

    expect(
      filterAndSortInspections(SAMPLE_ROWS, normalizeInspectionFilters({ stage: 'flagged' })).map(
        (r) => r.referenceCode
      )
    ).toEqual(['RPB-261224-CCCC']);

    expect(
      filterAndSortInspections(SAMPLE_ROWS, normalizeInspectionFilters({ q: 'TRK-101' })).map(
        (r) => r.referenceCode
      )
    ).toEqual(['RPB-261220-AAAA']);

    expect(
      filterAndSortInspections(
        SAMPLE_ROWS,
        normalizeInspectionFilters({ category: 'cat-laptop', sort: 'newest' })
      ).map((r) => r.referenceCode)
    ).toEqual(['RPB-261224-CCCC', 'RPB-261222-BBBB']);

    expect(
      filterAndSortInspections(SAMPLE_ROWS, normalizeInspectionFilters({ method: 'dropoff' })).map(
        (r) => r.referenceCode
      )
    ).toEqual(['RPB-261222-BBBB']);
  });

  it('builds clean query URLs and formats wait durations', () => {
    const base = normalizeInspectionFilters({ q: 'lenovo', stage: 'inspecting', sort: 'newest' });
    expect(buildInspectionsUrl(base, { stage: 'all', q: '' })).toBe(
      '/admin/inspections?sort=newest'
    );
    const now = new Date('2026-12-23T12:00:00Z').getTime();
    expect(formatWaitDuration('2026-12-23T11:45:00Z', now)).toBe('< 1h at hub');
    expect(formatWaitDuration('2026-12-23T08:00:00Z', now)).toBe('4h at hub');
    expect(formatWaitDuration('2026-12-21T08:00:00Z', now)).toBe('2d at hub');
  });
});

describe('InspectionQueueTable', () => {
  it('links awaiting rows to /admin/inspections/[id] and shows safety/offer cues', () => {
    render(
      <InspectionQueueTable
        title="Active Bench"
        subtitle="Test queue"
        badgeLabel="active"
        badgeTone="sage"
        rows={SAMPLE_ROWS}
        emptyTitle="Empty"
        emptyDescription="Nothing here"
        nowMs={new Date('2026-12-25T08:00:00Z').getTime()}
      />
    );

    expect(screen.getByRole('link', { name: /Start Inspection/i })).toHaveAttribute(
      'href',
      `/admin/inspections/${SAMPLE_ROWS[0].id}`
    );
    expect(screen.getAllByRole('link', { name: /Open Bench/i })[0]).toHaveAttribute(
      'href',
      `/admin/inspections/${SAMPLE_ROWS[1].id}`
    );
    expect(screen.getAllByRole('link', { name: /Issue Final Offer/i })[0]).toHaveAttribute(
      'href',
      `/admin/buybacks/${SAMPLE_ROWS[1].id}#quotations`
    );
    expect(screen.getByText('Owned')).toBeInTheDocument();
    expect(screen.getByText('Unverified')).toBeInTheDocument();
    expect(screen.getByText('Battery risk')).toBeInTheDocument();
  });

  it('renders empty state with reset link when filtered to zero rows', () => {
    render(
      <InspectionQueueTable
        title="Awaiting"
        subtitle="None waiting"
        badgeLabel="received"
        badgeTone="red"
        rows={[]}
        emptyTitle="No matching devices"
        emptyDescription="Try clearing filters."
        resetHref="/admin/inspections"
      />
    );

    expect(screen.getByText('No matching devices')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Clear filters' })).toHaveAttribute(
      'href',
      '/admin/inspections'
    );
  });
});

describe('DeviceInspectionForm', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    actionMocks.saveDeviceInspectionAction.mockResolvedValue({
      status: 'success',
      message: 'Restricted inspection record saved.',
    });
  });

  it('renders expanded bench fields and submits through saveDeviceInspectionAction', async () => {
    render(
      <DeviceInspectionForm
        buybackRequestId={SAMPLE_ROWS[0].id}
        inspection={null}
        variant="bench"
      />
    );

    expect(screen.getByLabelText(/Physical damage observed/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Missing components/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Ownership verification notes/i)).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/Received condition/i), {
      target: { value: 'Screen cracked, body clean' },
    });
    fireEvent.change(screen.getByLabelText(/Power status/i), {
      target: { value: 'Powers on' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Save Inspection Record/i }));

    await waitFor(() => {
      expect(actionMocks.saveDeviceInspectionAction).toHaveBeenCalledTimes(1);
      expect(screen.getByText('Restricted inspection record saved.')).toBeInTheDocument();
    });
  });
});
