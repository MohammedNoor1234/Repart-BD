export interface ManualMfsWalletConfig {
  provider: 'bkash' | 'nagad';
  label: string;
  number: string | null;
  accountType: string;
  qrImageUrl: string | null;
  configured: boolean;
}

export interface ManualMfsConfig {
  bkash: ManualMfsWalletConfig;
  nagad: ManualMfsWalletConfig;
  bankInfo: string | null;
}

function sanitizeQrUrl(raw: string | undefined): string | null {
  const value = (raw ?? '').trim();
  if (!value) return null;
  if (value.startsWith('/') && !value.startsWith('//')) return value;
  try {
    const parsed = new URL(value);
    if (parsed.protocol === 'https:') return parsed.toString();
  } catch {
    return null;
  }
  return null;
}

function sanitizeWalletNumber(raw: string | undefined): string | null {
  const value = (raw ?? '').trim();
  if (!value) return null;
  return /^(?:\+?88)?01[3-9][0-9]{8}$/.test(value) ? value : null;
}

/**
 * Reads manual bKash/Nagad QR & wallet details strictly from environment variables.
 * Never hardcodes personal phone numbers or QR assets into the repository.
 */
export function getManualMfsConfig(): ManualMfsConfig {
  const bkashNumber = sanitizeWalletNumber(process.env.NEXT_PUBLIC_BKASH_MANUAL_NUMBER);
  const bkashQr = sanitizeQrUrl(process.env.NEXT_PUBLIC_BKASH_QR_URL);
  const bkashType =
    (process.env.NEXT_PUBLIC_BKASH_MANUAL_TYPE ?? '').trim() || 'Send Money (Personal)';

  const nagadNumber = sanitizeWalletNumber(process.env.NEXT_PUBLIC_NAGAD_MANUAL_NUMBER);
  const nagadQr = sanitizeQrUrl(process.env.NEXT_PUBLIC_NAGAD_QR_URL);
  const nagadType =
    (process.env.NEXT_PUBLIC_NAGAD_MANUAL_TYPE ?? '').trim() || 'Send Money (Personal)';

  const bankRaw = (process.env.NEXT_PUBLIC_BANK_MANUAL_INFO ?? '').trim();

  return {
    bkash: {
      provider: 'bkash',
      label: 'bKash',
      number: bkashNumber,
      accountType: bkashType.slice(0, 60),
      qrImageUrl: bkashQr,
      configured: Boolean(bkashNumber || bkashQr),
    },
    nagad: {
      provider: 'nagad',
      label: 'Nagad',
      number: nagadNumber,
      accountType: nagadType.slice(0, 60),
      qrImageUrl: nagadQr,
      configured: Boolean(nagadNumber || nagadQr),
    },
    bankInfo: bankRaw ? bankRaw.slice(0, 260) : null,
  };
}
