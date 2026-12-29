import type {
  CourierAdapter,
  CourierConfigStatus,
  CreateCourierShipmentInput,
  CreateCourierShipmentResult,
  MappedShipmentStatus,
  TrackCourierShipmentResult,
} from '../types';

const DEFAULT_BASE_URL = 'https://portal.packzy.com/api/v1';
const REQUEST_TIMEOUT_MS = 8000;

function readSteadfastEnv() {
  const baseUrl = (process.env.STEADFAST_BASE_URL || DEFAULT_BASE_URL).replace(/\/$/, '');
  const apiKey = (process.env.STEADFAST_API_KEY ?? '').trim();
  const secretKey = (process.env.STEADFAST_SECRET_KEY ?? '').trim();

  const missing: string[] = [];
  if (!apiKey) missing.push('STEADFAST_API_KEY');
  if (!secretKey) missing.push('STEADFAST_SECRET_KEY');

  const mode =
    missing.length > 0
      ? 'unconfigured'
      : (process.env.STEADFAST_MODE ?? 'live').toLowerCase() === 'sandbox'
        ? 'sandbox'
        : 'live';

  return { baseUrl, apiKey, secretKey, missing, mode } as const;
}

export function mapSteadfastStatus(raw: string): MappedShipmentStatus {
  const s = raw.trim().toLowerCase();
  if (s === 'delivered' || s === 'delivered_approval_pending') return 'delivered';
  if (s.includes('cancelled') || s.includes('cancel')) return 'returned';
  if (s.includes('return') || s === 'partial_delivered') return 'returned';
  if (s === 'in_review' || s === 'pending') return 'dispatched';
  if (s.includes('hold') || s === 'unknown') return 'in_transit';
  return 'in_transit';
}

/**
 * Official Steadfast Courier API adapter (Packzy v1).
 * Never fabricates consignment IDs or books real parcels without merchant API keys.
 */
export const steadfastCourierAdapter: CourierAdapter = {
  id: 'steadfast',
  label: 'Steadfast Courier',

  getConfigStatus(): CourierConfigStatus {
    const env = readSteadfastEnv();
    return {
      provider: 'steadfast',
      label: 'Steadfast Courier',
      configured: env.missing.length === 0,
      mode: env.mode,
      missingEnvVars: env.missing,
      baseUrl: env.baseUrl,
    };
  },

  async createShipment(input: CreateCourierShipmentInput): Promise<CreateCourierShipmentResult> {
    const env = readSteadfastEnv();
    if (env.missing.length > 0) {
      return {
        ok: false,
        provider: 'steadfast',
        status: 'unconfigured',
        message: `Steadfast Courier is not configured yet (missing: ${env.missing.join(', ')}). Enter tracking details manually.`,
      };
    }

    try {
      const res = await fetch(`${env.baseUrl}/create_order`, {
        method: 'POST',
        headers: {
          'Api-Key': env.apiKey,
          'Secret-Key': env.secretKey,
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({
          invoice: input.invoice,
          recipient_name: input.recipientName,
          recipient_phone: input.recipientPhone,
          recipient_address: input.recipientAddress,
          cod_amount: Math.max(0, Math.round(input.codAmountBdt)),
          note: input.note ?? '',
        }),
        cache: 'no-store',
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });

      if (!res.ok) {
        return {
          ok: false,
          provider: 'steadfast',
          status: 'failed',
          message: `Steadfast create_order failed with HTTP ${res.status}.`,
        };
      }

      const data = (await res.json()) as {
        status?: number;
        message?: string;
        consignment?: { consignment_id?: string | number; tracking_code?: string };
      };

      if (data.status !== 200 || !data.consignment?.tracking_code) {
        return {
          ok: false,
          provider: 'steadfast',
          status: 'failed',
          message: data.message || 'Steadfast did not return a consignment tracking code.',
        };
      }

      return {
        ok: true,
        provider: 'steadfast',
        status: 'created',
        consignmentId: String(data.consignment.consignment_id ?? ''),
        trackingCode: String(data.consignment.tracking_code),
        message: 'Parcel booked with Steadfast Courier.',
      };
    } catch (err) {
      console.error('Steadfast createShipment error:', err);
      return {
        ok: false,
        provider: 'steadfast',
        status: 'failed',
        message: 'Could not reach Steadfast Courier API.',
      };
    }
  },

  async trackByCode(trackingCode: string): Promise<TrackCourierShipmentResult> {
    const env = readSteadfastEnv();
    if (env.missing.length > 0) {
      return {
        ok: false,
        provider: 'steadfast',
        status: 'unconfigured',
        message: `Steadfast Courier is not configured (missing: ${env.missing.join(', ')}).`,
      };
    }

    try {
      const res = await fetch(
        `${env.baseUrl}/status_by_trackingcode/${encodeURIComponent(trackingCode)}`,
        {
          method: 'GET',
          headers: {
            'Api-Key': env.apiKey,
            'Secret-Key': env.secretKey,
            Accept: 'application/json',
          },
          cache: 'no-store',
          signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
        }
      );

      if (!res.ok) {
        return {
          ok: false,
          provider: 'steadfast',
          status: 'failed',
          message: `Steadfast tracking HTTP ${res.status}.`,
        };
      }

      const data = (await res.json()) as { delivery_status?: string };
      if (!data.delivery_status) {
        return {
          ok: false,
          provider: 'steadfast',
          status: 'failed',
          message: 'Steadfast tracking response missing delivery_status.',
        };
      }

      return {
        ok: true,
        provider: 'steadfast',
        status: 'ok',
        rawStatus: data.delivery_status,
        mappedStatus: mapSteadfastStatus(data.delivery_status),
        message: `Steadfast status: ${data.delivery_status}`,
      };
    } catch (err) {
      console.error('Steadfast trackByCode error:', err);
      return {
        ok: false,
        provider: 'steadfast',
        status: 'failed',
        message: 'Could not fetch tracking status from Steadfast.',
      };
    }
  },
};
