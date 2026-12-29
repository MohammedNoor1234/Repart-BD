import type {
  CourierAdapter,
  CourierConfigStatus,
  CreateCourierShipmentInput,
  CreateCourierShipmentResult,
  MappedShipmentStatus,
  TrackCourierShipmentResult,
} from '../types';

const DEFAULT_SANDBOX_BASE_URL = 'https://courier-api-sandbox.pathao.com';
const REQUEST_TIMEOUT_MS = 8000;

function readPathaoEnv() {
  const baseUrl = (process.env.PATHAO_BASE_URL || DEFAULT_SANDBOX_BASE_URL).replace(/\/$/, '');
  const clientId = (process.env.PATHAO_CLIENT_ID ?? '').trim();
  const clientSecret = (process.env.PATHAO_CLIENT_SECRET ?? '').trim();
  const username = (process.env.PATHAO_USERNAME ?? '').trim();
  const password = (process.env.PATHAO_PASSWORD ?? '').trim();
  const storeIdRaw = (process.env.PATHAO_STORE_ID ?? '').trim();
  const storeId = storeIdRaw ? Number.parseInt(storeIdRaw, 10) : NaN;

  const missing: string[] = [];
  if (!clientId) missing.push('PATHAO_CLIENT_ID');
  if (!clientSecret) missing.push('PATHAO_CLIENT_SECRET');
  if (!username) missing.push('PATHAO_USERNAME');
  if (!password) missing.push('PATHAO_PASSWORD');
  if (!Number.isInteger(storeId) || storeId <= 0) missing.push('PATHAO_STORE_ID');

  const mode =
    missing.length > 0
      ? 'unconfigured'
      : (process.env.PATHAO_MODE ?? 'sandbox').toLowerCase() === 'live'
        ? 'live'
        : 'sandbox';

  return { baseUrl, clientId, clientSecret, username, password, storeId, missing, mode } as const;
}

async function issuePathaoToken(env: ReturnType<typeof readPathaoEnv>): Promise<string> {
  const res = await fetch(`${env.baseUrl}/aladdin/api/v1/issue-token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({
      client_id: env.clientId,
      client_secret: env.clientSecret,
      grant_type: 'password',
      username: env.username,
      password: env.password,
    }),
    cache: 'no-store',
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });

  if (!res.ok) {
    throw new Error(`Pathao issue-token HTTP ${res.status}`);
  }
  const data = (await res.json()) as { access_token?: string };
  if (!data.access_token) {
    throw new Error('Pathao did not return an access_token.');
  }
  return data.access_token;
}

export function mapPathaoStatus(raw: string): MappedShipmentStatus {
  const s = raw.trim().toLowerCase();
  if (s === 'delivered') return 'delivered';
  if (s.includes('return') || s.includes('paid_return')) return 'returned';
  if (s.includes('fail') || s.includes('cancel')) return 'failed';
  if (s === 'pending' || s === 'pickup_requested' || s === 'assigned_for_pickup') {
    return 'dispatched';
  }
  return 'in_transit';
}

/**
 * Official Pathao Courier Merchant API (Aladdin v1) adapter.
 * Defaults to sandbox endpoint; never fabricates tokens or books real parcels without keys.
 */
export const pathaoCourierAdapter: CourierAdapter = {
  id: 'pathao',
  label: 'Pathao Courier',

  getConfigStatus(): CourierConfigStatus {
    const env = readPathaoEnv();
    return {
      provider: 'pathao',
      label: 'Pathao Courier',
      configured: env.missing.length === 0,
      mode: env.mode,
      missingEnvVars: env.missing,
      baseUrl: env.baseUrl,
    };
  },

  async createShipment(input: CreateCourierShipmentInput): Promise<CreateCourierShipmentResult> {
    const env = readPathaoEnv();
    if (env.missing.length > 0) {
      return {
        ok: false,
        provider: 'pathao',
        status: 'unconfigured',
        message: `Pathao Courier is not configured yet (missing: ${env.missing.join(', ')}). Enter tracking details manually.`,
      };
    }

    try {
      const token = await issuePathaoToken(env);
      const res = await fetch(`${env.baseUrl}/aladdin/api/v1/orders`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({
          store_id: env.storeId,
          merchant_order_id: input.invoice,
          recipient_name: input.recipientName,
          recipient_phone: input.recipientPhone,
          recipient_address: input.recipientAddress,
          delivery_type: 48,
          item_type: 2,
          special_instruction: input.note ?? '',
          item_quantity: 1,
          item_weight: String(input.itemWeightKg ?? 0.5),
          item_description: input.itemDescription ?? 'Tested electronic spare parts',
          amount_to_collect: Math.max(0, Math.round(input.codAmountBdt)),
        }),
        cache: 'no-store',
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });

      if (!res.ok) {
        return {
          ok: false,
          provider: 'pathao',
          status: 'failed',
          message: `Pathao order creation failed with HTTP ${res.status}.`,
        };
      }

      const body = (await res.json()) as {
        message?: string;
        data?: { consignment_id?: string };
      };
      const consignmentId = body.data?.consignment_id;
      if (!consignmentId) {
        return {
          ok: false,
          provider: 'pathao',
          status: 'failed',
          message: body.message || 'Pathao did not return a consignment_id.',
        };
      }

      return {
        ok: true,
        provider: 'pathao',
        status: 'created',
        consignmentId: String(consignmentId),
        trackingCode: String(consignmentId),
        message: 'Parcel booked with Pathao Courier.',
      };
    } catch (err) {
      console.error('Pathao createShipment error:', err);
      return {
        ok: false,
        provider: 'pathao',
        status: 'failed',
        message: 'Could not reach Pathao Courier API.',
      };
    }
  },

  async trackByCode(trackingCode: string): Promise<TrackCourierShipmentResult> {
    const env = readPathaoEnv();
    if (env.missing.length > 0) {
      return {
        ok: false,
        provider: 'pathao',
        status: 'unconfigured',
        message: `Pathao Courier is not configured (missing: ${env.missing.join(', ')}).`,
      };
    }

    try {
      const token = await issuePathaoToken(env);
      const res = await fetch(
        `${env.baseUrl}/aladdin/api/v1/orders/${encodeURIComponent(trackingCode)}/info`,
        {
          method: 'GET',
          headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' },
          cache: 'no-store',
          signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
        }
      );

      if (!res.ok) {
        return {
          ok: false,
          provider: 'pathao',
          status: 'failed',
          message: `Pathao tracking HTTP ${res.status}.`,
        };
      }

      const body = (await res.json()) as {
        data?: { order_status?: string; order_status_slug?: string };
      };
      const rawStatus = body.data?.order_status_slug || body.data?.order_status;
      if (!rawStatus) {
        return {
          ok: false,
          provider: 'pathao',
          status: 'failed',
          message: 'Pathao tracking response missing order_status.',
        };
      }

      return {
        ok: true,
        provider: 'pathao',
        status: 'ok',
        rawStatus,
        mappedStatus: mapPathaoStatus(rawStatus),
        message: `Pathao status: ${rawStatus}`,
      };
    } catch (err) {
      console.error('Pathao trackByCode error:', err);
      return {
        ok: false,
        provider: 'pathao',
        status: 'failed',
        message: 'Could not fetch tracking status from Pathao.',
      };
    }
  },
};
