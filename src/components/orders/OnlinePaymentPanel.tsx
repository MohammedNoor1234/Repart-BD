'use client';

import { useState } from 'react';
import { Loader2, ShieldCheck, Smartphone } from 'lucide-react';
import type { OnlinePaymentProviderId, PaymentGatewayStatus } from '@/lib/payments/types';

interface Props {
  orderId: string;
  paymentStatus: string | undefined;
  orderStatus: string;
  gatewayStatuses: PaymentGatewayStatus[];
  callbackParam?: string;
}

const CALLBACK_MESSAGES: Record<string, { tone: 'success' | 'error' | 'info'; text: string }> = {
  verified: {
    tone: 'success',
    text: 'Payment was verified directly with the payment gateway and your order is confirmed.',
  },
  pending: {
    tone: 'info',
    text: 'The payment gateway still shows this transaction as pending. Refresh in a moment.',
  },
  cancelled: {
    tone: 'info',
    text: 'Online payment was cancelled before completion. You can try again or keep manual verification.',
  },
  unconfigured: {
    tone: 'error',
    text: 'This payment gateway is not configured on the server yet. Manual verification or COD remains available.',
  },
  failed: {
    tone: 'error',
    text: 'We could not verify this payment with the gateway. Your order has not been marked paid.',
  },
};

export function OnlinePaymentPanel({
  orderId,
  paymentStatus,
  orderStatus,
  gatewayStatuses,
  callbackParam,
}: Props) {
  const [loadingProvider, setLoadingProvider] = useState<OnlinePaymentProviderId | null>(null);
  const [feedback, setFeedback] = useState<{ tone: 'error' | 'info'; text: string } | null>(null);

  const callbackInfo = callbackParam ? CALLBACK_MESSAGES[callbackParam] : undefined;
  const eligible =
    paymentStatus !== 'paid' && orderStatus !== 'cancelled' && orderStatus !== 'refunded';

  async function startPayment(provider: OnlinePaymentProviderId) {
    setLoadingProvider(provider);
    setFeedback(null);
    try {
      const res = await fetch('/api/payments/initiate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderId, provider }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        redirectUrl?: string;
        message?: string;
        error?: string;
      };

      if (!res.ok || !data.ok) {
        setFeedback({
          tone: 'error',
          text: data.message || data.error || 'Could not start online payment.',
        });
        return;
      }

      if (data.redirectUrl) {
        window.location.href = data.redirectUrl;
        return;
      }

      setFeedback({
        tone: 'info',
        text: data.message || 'Order is already verified as paid.',
      });
    } catch {
      setFeedback({ tone: 'error', text: 'Network error while reaching the payment service.' });
    } finally {
      setLoadingProvider(null);
    }
  }

  return (
    <div className="space-y-3 rounded-3xl border border-[#E8E3DC] bg-white p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-sm font-semibold text-[#171717]">
          <Smartphone className="h-4 w-4 text-[#A83D42]" aria-hidden="true" />
          <span>Online Mobile Wallet Checkout</span>
        </h2>
        <span className="inline-flex items-center gap-1 rounded-full border border-[#E8E3DC] bg-[#F8F6F2] px-2.5 py-0.5 font-mono text-[10px] text-[#77736F]">
          <ShieldCheck className="h-3 w-3" aria-hidden="true" />
          Server-verified
        </span>
      </div>

      {callbackInfo && (
        <div
          role="status"
          className={`rounded-2xl border px-4 py-3 text-xs ${
            callbackInfo.tone === 'success'
              ? 'border-[#849B83]/45 bg-[#849B83]/15 text-[#2F4430]'
              : callbackInfo.tone === 'error'
                ? 'border-[#A83D42]/35 bg-[#A83D42]/10 text-[#8E2F34]'
                : 'border-[#E8E3DC] bg-[#F8F6F2] text-[#242323]'
          }`}
        >
          {callbackInfo.text}
        </div>
      )}

      {feedback && (
        <div
          role="alert"
          className={`rounded-2xl border px-4 py-3 text-xs ${
            feedback.tone === 'error'
              ? 'border-[#A83D42]/35 bg-[#A83D42]/10 text-[#8E2F34]'
              : 'border-[#E8E3DC] bg-[#F8F6F2] text-[#242323]'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {!eligible ? (
        <p className="text-xs text-[#77736F]">
          {paymentStatus === 'paid'
            ? 'Payment is already verified as paid.'
            : 'Online checkout is unavailable for cancelled or refunded orders.'}
        </p>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {gatewayStatuses.map((gw) => (
            <div
              key={gw.provider}
              className="flex flex-col justify-between gap-2.5 rounded-2xl border border-[#E8E3DC] bg-[#F8F6F2]/55 p-4 text-xs"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <strong className="text-[#171717]">{gw.label}</strong>
                  <span
                    className={`rounded-full px-2 py-0.5 font-mono text-[9.5px] uppercase ${
                      gw.mode === 'live'
                        ? 'bg-[#849B83]/20 text-[#2F4430]'
                        : gw.mode === 'sandbox'
                          ? 'bg-[#171717]/10 text-[#171717]'
                          : 'bg-[#E8E3DC] text-[#77736F]'
                    }`}
                  >
                    {gw.mode === 'unconfigured' ? 'Setup Required' : gw.mode}
                  </span>
                </div>
                <p className="mt-1 text-[11px] text-[#77736F]">
                  {gw.configured
                    ? 'Redirect to the official gateway. Payment is only marked paid after server-side verification.'
                    : 'Merchant API credentials are not configured yet. Use manual verification or COD.'}
                </p>
              </div>
              <button
                type="button"
                disabled={!gw.configured || loadingProvider !== null}
                onClick={() => startPayment(gw.provider)}
                className="inline-flex items-center justify-center gap-1.5 rounded-full bg-[#171717] px-4 py-2 text-xs font-medium text-[#F8F6F2] transition-colors hover:bg-[#A83D42] disabled:cursor-not-allowed disabled:opacity-45"
              >
                {loadingProvider === gw.provider && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                <span>{gw.configured ? `Pay with ${gw.provider === 'bkash' ? 'bKash' : 'Nagad'}` : 'Gateway Not Configured'}</span>
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
