import type {
  InitiatePaymentInput,
  InitiatePaymentResult,
  PaymentGatewayMode,
  PaymentGatewayStatus,
  PaymentProviderAdapter,
  VerifyPaymentInput,
  VerifyPaymentResult,
} from '../types';

const DEFAULT_SANDBOX_BASE_URL = 'https://tokenized.sandbox.bka.sh/v1.2.0-beta';
const REQUEST_TIMEOUT_MS = 8000;

interface BkashEnv {
  baseUrl: string;
  appKey: string;
  appSecret: string;
  username: string;
  password: string;
  mode: PaymentGatewayMode;
  missing: string[];
}

function readBkashEnv(): BkashEnv {
  const baseUrl = (process.env.BKASH_BASE_URL || DEFAULT_SANDBOX_BASE_URL).replace(/\/$/, '');
  const appKey = (process.env.BKASH_APP_KEY ?? '').trim();
  const appSecret = (process.env.BKASH_APP_SECRET ?? '').trim();
  const username = (process.env.BKASH_USERNAME ?? '').trim();
  const password = (process.env.BKASH_PASSWORD ?? '').trim();

  const missing: string[] = [];
  if (!appKey) missing.push('BKASH_APP_KEY');
  if (!appSecret) missing.push('BKASH_APP_SECRET');
  if (!username) missing.push('BKASH_USERNAME');
  if (!password) missing.push('BKASH_PASSWORD');

  const rawMode = (process.env.BKASH_MODE ?? 'sandbox').trim().toLowerCase();
  const mode: PaymentGatewayMode =
    missing.length > 0 ? 'unconfigured' : rawMode === 'live' ? 'live' : 'sandbox';

  return { baseUrl, appKey, appSecret, username, password, mode, missing };
}

async function grantBkashToken(env: BkashEnv): Promise<string> {
  const res = await fetch(`${env.baseUrl}/tokenized/checkout/token/grant`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      username: env.username,
      password: env.password,
    },
    body: JSON.stringify({
      app_key: env.appKey,
      app_secret: env.appSecret,
    }),
    cache: 'no-store',
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });

  if (!res.ok) {
    throw new Error(`bKash token grant HTTP ${res.status}`);
  }

  const data = (await res.json()) as { id_token?: string; statusMessage?: string };
  if (!data.id_token) {
    throw new Error(data.statusMessage || 'bKash did not return an id_token.');
  }
  return data.id_token;
}

/**
 * Official bKash Tokenized Checkout API (v1.2.0-beta) adapter.
 * Defaults to sandbox endpoint; never fabricates credentials or successful payments.
 */
export const bkashPaymentAdapter: PaymentProviderAdapter = {
  id: 'bkash',
  label: 'bKash Tokenized Checkout',

  getConfigStatus(): PaymentGatewayStatus {
    const env = readBkashEnv();
    return {
      provider: 'bkash',
      label: 'bKash Tokenized Checkout',
      configured: env.missing.length === 0,
      mode: env.mode,
      missingEnvVars: env.missing,
      baseUrl: env.baseUrl,
    };
  },

  async initiatePayment(input: InitiatePaymentInput): Promise<InitiatePaymentResult> {
    const env = readBkashEnv();
    if (env.missing.length > 0) {
      return {
        ok: false,
        provider: 'bkash',
        mode: 'unconfigured',
        status: 'unconfigured',
        message: `bKash gateway is not configured yet (missing: ${env.missing.join(', ')}). Use manual bKash verification or Cash on Delivery.`,
      };
    }

    try {
      const idToken = await grantBkashToken(env);
      const res = await fetch(`${env.baseUrl}/tokenized/checkout/create`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          authorization: idToken,
          'x-app-key': env.appKey,
        },
        body: JSON.stringify({
          mode: '0011',
          payerReference: input.customerPhone,
          callbackURL: input.callbackUrl,
          amount: input.amountBdt.toFixed(2),
          currency: 'BDT',
          intent: 'sale',
          merchantInvoiceNumber: input.orderNumber,
        }),
        cache: 'no-store',
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });

      if (!res.ok) {
        return {
          ok: false,
          provider: 'bkash',
          mode: env.mode,
          status: 'failed',
          message: `bKash create payment failed with HTTP ${res.status}.`,
        };
      }

      const data = (await res.json()) as {
        paymentID?: string;
        bkashURL?: string;
        statusCode?: string;
        statusMessage?: string;
      };

      if (data.statusCode !== '0000' || !data.paymentID || !data.bkashURL) {
        return {
          ok: false,
          provider: 'bkash',
          mode: env.mode,
          status: 'failed',
          message: data.statusMessage || 'bKash declined payment initialization.',
        };
      }

      return {
        ok: true,
        provider: 'bkash',
        mode: env.mode,
        status: 'redirect_required',
        providerPaymentId: data.paymentID,
        redirectUrl: data.bkashURL,
        message: 'Redirecting to bKash checkout.',
      };
    } catch (err) {
      console.error('bKash initiatePayment error:', err);
      return {
        ok: false,
        provider: 'bkash',
        mode: env.mode,
        status: 'failed',
        message: 'Could not reach bKash gateway. Please try again or choose manual payment.',
      };
    }
  },

  async verifyPayment(input: VerifyPaymentInput): Promise<VerifyPaymentResult> {
    const env = readBkashEnv();
    if (env.missing.length > 0) {
      return {
        ok: false,
        provider: 'bkash',
        status: 'unconfigured',
        providerPaymentId: input.providerPaymentId,
        message: `bKash gateway is not configured (missing: ${env.missing.join(', ')}).`,
      };
    }

    try {
      const idToken = await grantBkashToken(env);
      // Execute first; if already executed/completed, fall back to query payment status API.
      const execRes = await fetch(`${env.baseUrl}/tokenized/checkout/execute`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          authorization: idToken,
          'x-app-key': env.appKey,
        },
        body: JSON.stringify({ paymentID: input.providerPaymentId }),
        cache: 'no-store',
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });

      let payload: {
        paymentID?: string;
        trxID?: string;
        amount?: string;
        currency?: string;
        transactionStatus?: string;
        merchantInvoiceNumber?: string;
        statusCode?: string;
        statusMessage?: string;
      } = execRes.ok ? ((await execRes.json()) as Record<string, string>) : {};

      if (payload.transactionStatus !== 'Completed') {
        const queryRes = await fetch(`${env.baseUrl}/tokenized/checkout/payment/status`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
            authorization: idToken,
            'x-app-key': env.appKey,
          },
          body: JSON.stringify({ paymentID: input.providerPaymentId }),
          cache: 'no-store',
          signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
        });
        if (queryRes.ok) {
          payload = (await queryRes.json()) as typeof payload;
        }
      }

      const rawStatus = payload.transactionStatus ?? payload.statusCode ?? 'UNKNOWN';
      const paidAmount = payload.amount !== undefined ? Number(payload.amount) : NaN;
      const currency = payload.currency ?? '';

      if (payload.transactionStatus !== 'Completed' || !payload.trxID) {
        const pending =
          payload.transactionStatus === 'Initiated' ||
          payload.transactionStatus === 'Authorized';
        return {
          ok: false,
          provider: 'bkash',
          status: pending ? 'pending' : 'failed',
          providerPaymentId: input.providerPaymentId,
          rawStatus,
          message: payload.statusMessage || `bKash payment status is ${rawStatus}.`,
        };
      }

      if (
        currency.toUpperCase() !== 'BDT' ||
        !Number.isFinite(paidAmount) ||
        Math.round(paidAmount * 100) !== Math.round(input.expectedAmountBdt * 100)
      ) {
        return {
          ok: false,
          provider: 'bkash',
          status: 'failed',
          providerPaymentId: input.providerPaymentId,
          transactionId: payload.trxID,
          amountBdt: Number.isFinite(paidAmount) ? paidAmount : undefined,
          currency,
          rawStatus,
          message: 'bKash amount or currency did not match the order total.',
        };
      }

      if (
        payload.merchantInvoiceNumber &&
        payload.merchantInvoiceNumber !== input.orderNumber
      ) {
        return {
          ok: false,
          provider: 'bkash',
          status: 'failed',
          providerPaymentId: input.providerPaymentId,
          transactionId: payload.trxID,
          rawStatus,
          message: 'bKash invoice number did not match this order.',
        };
      }

      return {
        ok: true,
        provider: 'bkash',
        status: 'paid',
        providerPaymentId: input.providerPaymentId,
        transactionId: payload.trxID,
        amountBdt: paidAmount,
        currency: 'BDT',
        rawStatus,
        message: 'bKash payment verified with merchant API.',
      };
    } catch (err) {
      console.error('bKash verifyPayment error:', err);
      return {
        ok: false,
        provider: 'bkash',
        status: 'failed',
        providerPaymentId: input.providerPaymentId,
        message: 'Could not verify bKash payment with merchant API.',
      };
    }
  },
};
