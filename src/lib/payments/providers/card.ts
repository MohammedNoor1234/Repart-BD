import type { PaymentGatewayStatus, PaymentProviderAdapter } from '../types';

const REQUIRED_ENV_VARS = ['SSLCOMMERZ_STORE_ID', 'SSLCOMMERZ_STORE_PASSWORD'] as const;

/**
 * Integration-ready Bangladesh card payment adapter (SSLCommerz / Visa / Mastercard / Amex).
 * Explicitly fails closed as `unconfigured` until verified merchant onboarding keys exist.
 * Never simulates a live payment or marks an order paid from a client redirect.
 */
export const cardPaymentAdapter: PaymentProviderAdapter = {
  id: 'card',
  label: 'Card Payments (SSLCommerz)',

  getConfigStatus(): PaymentGatewayStatus {
    const missingEnvVars = REQUIRED_ENV_VARS.filter((k) => !(process.env[k] ?? '').trim());
    return {
      provider: 'card',
      label: 'Card Payments (SSLCommerz)',
      configured: false,
      mode: 'unconfigured',
      missingEnvVars: missingEnvVars.length > 0 ? [...missingEnvVars] : ['ADAPTER_NOT_ENABLED'],
      baseUrl:
        process.env.SSLCOMMERZ_MODE === 'live'
          ? 'https://securepay.sslcommerz.com'
          : 'https://sandbox.sslcommerz.com',
    };
  },

  async initiatePayment() {
    return {
      ok: false,
      provider: 'card',
      mode: 'unconfigured',
      status: 'unconfigured',
      message:
        'Automated card payments require merchant onboarding (SSLCOMMERZ_STORE_ID / SSLCOMMERZ_STORE_PASSWORD). Use Cash on Delivery or manual bank/MFS verification.',
    };
  },

  async verifyPayment(input) {
    return {
      ok: false,
      provider: 'card',
      status: 'unconfigured',
      providerPaymentId: input.providerPaymentId,
      message: 'Card payment verification is unavailable until merchant credentials are enabled.',
    };
  },
};
