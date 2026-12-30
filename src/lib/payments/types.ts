export type OnlinePaymentProviderId = 'bkash' | 'nagad' | 'card';

export type PaymentGatewayMode = 'sandbox' | 'live' | 'unconfigured';

export interface PaymentGatewayStatus {
  provider: OnlinePaymentProviderId;
  label: string;
  configured: boolean;
  mode: PaymentGatewayMode;
  missingEnvVars: string[];
  baseUrl: string;
}

export interface InitiatePaymentInput {
  orderId: string;
  orderNumber: string;
  amountBdt: number;
  currency: 'BDT';
  customerPhone: string;
  callbackUrl: string;
  idempotencyKey: string;
}

export interface InitiatePaymentResult {
  ok: boolean;
  provider: OnlinePaymentProviderId;
  mode: PaymentGatewayMode;
  status: 'redirect_required' | 'unconfigured' | 'failed';
  providerPaymentId?: string;
  redirectUrl?: string;
  message: string;
}

export interface VerifyPaymentInput {
  providerPaymentId: string;
  orderNumber: string;
  expectedAmountBdt: number;
}

export interface VerifyPaymentResult {
  ok: boolean;
  provider: OnlinePaymentProviderId;
  status: 'paid' | 'pending' | 'failed' | 'unconfigured';
  providerPaymentId: string;
  transactionId?: string;
  amountBdt?: number;
  currency?: string;
  message: string;
  rawStatus?: string;
}

export interface PaymentProviderAdapter {
  readonly id: OnlinePaymentProviderId;
  readonly label: string;
  getConfigStatus(): PaymentGatewayStatus;
  initiatePayment(input: InitiatePaymentInput): Promise<InitiatePaymentResult>;
  verifyPayment(input: VerifyPaymentInput): Promise<VerifyPaymentResult>;
}
