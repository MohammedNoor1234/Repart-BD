import { pathaoCourierAdapter } from './providers/pathao';
import { steadfastCourierAdapter } from './providers/steadfast';
import type { CourierAdapter, CourierConfigStatus, CourierProviderId } from './types';

const COURIER_ADAPTERS: Record<CourierProviderId, CourierAdapter> = {
  steadfast: steadfastCourierAdapter,
  pathao: pathaoCourierAdapter,
};

export function isCourierProvider(value: string): value is CourierProviderId {
  return value === 'steadfast' || value === 'pathao';
}

export function getCourierAdapter(provider: CourierProviderId): CourierAdapter {
  return COURIER_ADAPTERS[provider];
}

/**
 * Safe courier configuration status for admin controls (names of missing env vars only).
 */
export function getCourierStatuses(): CourierConfigStatus[] {
  return [steadfastCourierAdapter.getConfigStatus(), pathaoCourierAdapter.getConfigStatus()];
}

export function detectCourierProviderFromName(courierName: string): CourierProviderId | null {
  const normalized = courierName.trim().toLowerCase();
  if (normalized.includes('steadfast')) return 'steadfast';
  if (normalized.includes('pathao')) return 'pathao';
  return null;
}
