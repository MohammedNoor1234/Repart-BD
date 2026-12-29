import crypto from 'node:crypto';
import type {
  InitiatePaymentInput,
  InitiatePaymentResult,
  PaymentGatewayMode,
  PaymentGatewayStatus,
  PaymentProviderAdapter,
  VerifyPaymentInput,
  VerifyPaymentResult,
} from '../types';

const DEFAULT_SANDBOX_BASE_URL =
  'https://sandboxapi.nagad.com.bd/remote-payment-gateway-1.0/api/dfs/check-out';
const REQUEST_TIMEOUT_MS = 8000;

interface NagadEnv {
  baseUrl: string;
  merchantId: string;
  privateKeyPem: string;
  publicKeyPem: string;
  clientIp: string;
  mode: PaymentGatewayMode;
  missing: string[];
}

function normalizePem(raw: string, label: 'PRIVATE KEY' | 'PUBLIC KEY'): string {
  const unescaped = raw.replace(/\\n/g, '\n').trim();
  if (!unescaped) return '';
  if (unescaped.includes('BEGIN ')) return unescaped;
  return `-----BEGIN ${label}-----\n${unescaped}\n-----END ${label}-----`;
}

function readNagadEnv(): NagadEnv {
  const baseUrl = (process.env.NAGAD_BASE_URL || DEFAULT_SANDBOX_BASE_URL).replace(/\/$/, '');
  const merchantId = (process.env.NAGAD_MERCHANT_ID ?? '').trim();
  const privateKeyPem = normalizePem(process.env.NAGAD_PRIVATE_KEY ?? '', 'PRIVATE KEY');
  const publicKeyPem = normalizePem(process.env.NAGAD_PUBLIC_KEY ?? '', 'PUBLIC KEY');

  const missing: string[] = [];
  if (!merchantId) missing.push('NAGAD_MERCHANT_ID');
  if (!privateKeyPem) missing.push('NAGAD_PRIVATE_KEY');
  if (!publicKeyPem) missing.push('NAGAD_PUBLIC_KEY');

  const rawMode = (process.env.NAGAD_MODE ?? 'sandbox').trim().toLowerCase();
  const mode: PaymentGatewayMode =
    missing.length > 0 ? 'unconfigured' : rawMode === 'live' ? 'live' : 'sandbox';
  // Configurable egress/client IP header for Nagad; keep 127.0.0.1 default for sandbox until verified.
  const clientIp = (process.env.NAGAD_CLIENT_IP ?? '').trim() || '127.0.0.1';

  return { baseUrl, merchantId, privateKeyPem, publicKeyPem, clientIp, mode, missing };
}

function formatNagadTimestamp(now = new Date()): string {
  const bst = new Date(now.getTime() + 6 * 60 * 60 * 1000);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${bst.getUTCFullYear()}${pad(bst.getUTCMonth() + 1)}${pad(bst.getUTCDate())}${pad(
    bst.getUTCHours()
  )}${pad(bst.getUTCMinutes())}${pad(bst.getUTCSeconds())}`;
}

function encryptWithPublicKey(payload: string, publicKeyPem: string): string {
  const encrypted = crypto.publicEncrypt(
    { key: publicKeyPem, padding: crypto.constants.RSA_PKCS1_PADDING },
    Buffer.from(payload, 'utf8')
  );
  return encrypted.toString('base64');
}

function decryptWithPrivateKey(cipherBase64: string, privateKeyPem: string): string {
  const decrypted = crypto.privateDecrypt(
    { key: privateKeyPem, padding: crypto.constants.RSA_PKCS1_PADDING },
    Buffer.from(cipherBase64, 'base64')
  );
  return decrypted.toString('utf8');
}

function signPayload(payload: string, privateKeyPem: string): string {
  const signer = crypto.createSign('RSA-SHA256');
  signer.update(payload, 'utf8');
  signer.end();
  return signer.sign(privateKeyPem, 'base64');
}

/**
 * Official Nagad Remote Payment Gateway (1.0) adapter using RSA-SHA256 signing.
 * Defaults to sandbox endpoint; never fabricates keys, signatures, or paid states.
 */
export const nagadPaymentAdapter: PaymentProviderAdapter = {
  id: 'nagad',
  label: 'Nagad Merchant Gateway',

  getConfigStatus(): PaymentGatewayStatus {
    const env = readNagadEnv();
    return {
      provider: 'nagad',
      label: 'Nagad Merchant Gateway',
      configured: env.missing.length === 0,
      mode: env.mode,
      missingEnvVars: env.missing,
      baseUrl: env.baseUrl,
    };
  },

  async initiatePayment(input: InitiatePaymentInput): Promise<InitiatePaymentResult> {
    const env = readNagadEnv();
    if (env.missing.length > 0) {
      return {
        ok: false,
        provider: 'nagad',
        mode: 'unconfigured',
        status: 'unconfigured',
        message: `Nagad gateway is not configured yet (missing: ${env.missing.join(', ')}). Use manual Nagad verification or Cash on Delivery.`,
      };
    }

    try {
      const dateTime = formatNagadTimestamp();
      const challenge = crypto.randomBytes(20).toString('hex');
      const initSensitive = JSON.stringify({
        merchantId: env.merchantId,
        datetime: dateTime,
        orderId: input.orderNumber,
        challenge,
      });

      const initRes = await fetch(
        `${env.baseUrl}/initialize/${encodeURIComponent(env.merchantId)}/${encodeURIComponent(input.orderNumber)}`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
            'X-KM-Api-Version': 'v-0.2.0',
            'X-KM-IP-V4': env.clientIp,
            'X-KM-Client-Type': 'PC_WEB',
          },
          body: JSON.stringify({
            dateTime,
            sensitiveData: encryptWithPublicKey(initSensitive, env.publicKeyPem),
            signature: signPayload(initSensitive, env.privateKeyPem),
          }),
          cache: 'no-store',
          signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
        }
      );

      if (!initRes.ok) {
        return {
          ok: false,
          provider: 'nagad',
          mode: env.mode,
          status: 'failed',
          message: `Nagad initialize failed with HTTP ${initRes.status}.`,
        };
      }

      const initData = (await initRes.json()) as {
        sensitiveData?: string;
        message?: string;
      };
      if (!initData.sensitiveData) {
        return {
          ok: false,
          provider: 'nagad',
          mode: env.mode,
          status: 'failed',
          message: initData.message || 'Nagad initialize response missing sensitiveData.',
        };
      }

      const decoded = JSON.parse(
        decryptWithPrivateKey(initData.sensitiveData, env.privateKeyPem)
      ) as { paymentReferenceId?: string; challenge?: string };

      if (!decoded.paymentReferenceId || !decoded.challenge) {
        return {
          ok: false,
          provider: 'nagad',
          mode: env.mode,
          status: 'failed',
          message: 'Nagad initialize payload missing paymentReferenceId.',
        };
      }

      const completeSensitive = JSON.stringify({
        merchantId: env.merchantId,
        orderId: input.orderNumber,
        amount: input.amountBdt.toFixed(2),
        currencyCode: '050',
        challenge: decoded.challenge,
      });

      const completeRes = await fetch(
        `${env.baseUrl}/complete/${encodeURIComponent(decoded.paymentReferenceId)}`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
            'X-KM-Api-Version': 'v-0.2.0',
            'X-KM-IP-V4': env.clientIp,
            'X-KM-Client-Type': 'PC_WEB',
          },
          body: JSON.stringify({
            sensitiveData: encryptWithPublicKey(completeSensitive, env.publicKeyPem),
            signature: signPayload(completeSensitive, env.privateKeyPem),
            merchantCallbackURL: input.callbackUrl,
          }),
          cache: 'no-store',
          signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
        }
      );

      if (!completeRes.ok) {
        return {
          ok: false,
          provider: 'nagad',
          mode: env.mode,
          status: 'failed',
          message: `Nagad complete request failed with HTTP ${completeRes.status}.`,
        };
      }

      const completeData = (await completeRes.json()) as {
        callBackUrl?: string;
        status?: string;
        message?: string;
      };

      if (!completeData.callBackUrl) {
        return {
          ok: false,
          provider: 'nagad',
          mode: env.mode,
          status: 'failed',
          message: completeData.message || 'Nagad did not return a checkout redirect URL.',
        };
      }

      return {
        ok: true,
        provider: 'nagad',
        mode: env.mode,
        status: 'redirect_required',
        providerPaymentId: decoded.paymentReferenceId,
        redirectUrl: completeData.callBackUrl,
        message: 'Redirecting to Nagad checkout.',
      };
    } catch (err) {
      console.error('Nagad initiatePayment error:', err);
      return {
        ok: false,
        provider: 'nagad',
        mode: env.mode,
        status: 'failed',
        message: 'Could not initialize Nagad payment. Check RSA keys or try manual Nagad.',
      };
    }
  },

  async verifyPayment(input: VerifyPaymentInput): Promise<VerifyPaymentResult> {
    const env = readNagadEnv();
    if (env.missing.length > 0) {
      return {
        ok: false,
        provider: 'nagad',
        status: 'unconfigured',
        providerPaymentId: input.providerPaymentId,
        message: `Nagad gateway is not configured (missing: ${env.missing.join(', ')}).`,
      };
    }

    try {
      const res = await fetch(
        `${env.baseUrl}/verify/payment/${encodeURIComponent(input.providerPaymentId)}`,
        {
          method: 'GET',
          headers: { Accept: 'application/json' },
          cache: 'no-store',
          signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
        }
      );

      if (!res.ok) {
        return {
          ok: false,
          provider: 'nagad',
          status: 'failed',
          providerPaymentId: input.providerPaymentId,
          message: `Nagad verification HTTP ${res.status}.`,
        };
      }

      const data = (await res.json()) as {
        status?: string;
        orderId?: string;
        amount?: string;
        issuerPaymentRefNo?: string;
        paymentRefId?: string;
        message?: string;
      };

      const rawStatus = data.status ?? 'UNKNOWN';
      const paidAmount = data.amount !== undefined ? Number(data.amount) : NaN;

      if (rawStatus !== 'Success' || !data.issuerPaymentRefNo) {
        const pending = rawStatus === 'OrderInitiated' || rawStatus === 'InProgress';
        return {
          ok: false,
          provider: 'nagad',
          status: pending ? 'pending' : 'failed',
          providerPaymentId: input.providerPaymentId,
          rawStatus,
          message: data.message || `Nagad payment status is ${rawStatus}.`,
        };
      }

      if (data.orderId && data.orderId !== input.orderNumber) {
        return {
          ok: false,
          provider: 'nagad',
          status: 'failed',
          providerPaymentId: input.providerPaymentId,
          rawStatus,
          message: 'Nagad orderId did not match this order.',
        };
      }

      if (
        !Number.isFinite(paidAmount) ||
        Math.round(paidAmount * 100) !== Math.round(input.expectedAmountBdt * 100)
      ) {
        return {
          ok: false,
          provider: 'nagad',
          status: 'failed',
          providerPaymentId: input.providerPaymentId,
          amountBdt: Number.isFinite(paidAmount) ? paidAmount : undefined,
          rawStatus,
          message: 'Nagad verified amount did not match the order total.',
        };
      }

      return {
        ok: true,
        provider: 'nagad',
        status: 'paid',
        providerPaymentId: input.providerPaymentId,
        transactionId: data.issuerPaymentRefNo,
        amountBdt: paidAmount,
        currency: 'BDT',
        rawStatus,
        message: 'Nagad payment verified with merchant API.',
      };
    } catch (err) {
      console.error('Nagad verifyPayment error:', err);
      return {
        ok: false,
        provider: 'nagad',
        status: 'failed',
        providerPaymentId: input.providerPaymentId,
        message: 'Could not verify Nagad payment with merchant API.',
      };
    }
  },
};
