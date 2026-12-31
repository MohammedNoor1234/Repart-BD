import { afterEach, describe, expect, it, vi } from 'vitest';
import { getManualMfsConfig } from '@/lib/payments/manual-mfs';

describe('getManualMfsConfig (env-only manual bKash/Nagad QR)', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('defaults to unconfigured with zero hardcoded personal numbers', () => {
    vi.stubEnv('NEXT_PUBLIC_BKASH_MANUAL_NUMBER', '');
    vi.stubEnv('NEXT_PUBLIC_BKASH_QR_URL', '');
    vi.stubEnv('NEXT_PUBLIC_NAGAD_MANUAL_NUMBER', '');
    vi.stubEnv('NEXT_PUBLIC_NAGAD_QR_URL', '');

    const cfg = getManualMfsConfig();
    expect(cfg.bkash.configured).toBe(false);
    expect(cfg.bkash.number).toBeNull();
    expect(cfg.bkash.qrImageUrl).toBeNull();
    expect(cfg.nagad.configured).toBe(false);
  });

  it('accepts valid Bangladeshi numbers and HTTPS QR URLs while rejecting unsafe URLs', () => {
    vi.stubEnv('NEXT_PUBLIC_BKASH_MANUAL_NUMBER', '01700000000');
    vi.stubEnv('NEXT_PUBLIC_BKASH_MANUAL_TYPE', 'Send Money (Personal)');
    vi.stubEnv('NEXT_PUBLIC_BKASH_QR_URL', 'https://example.supabase.co/storage/v1/object/public/public-assets/bkash-qr.png');
    vi.stubEnv('NEXT_PUBLIC_NAGAD_MANUAL_NUMBER', 'invalid-num');
    vi.stubEnv('NEXT_PUBLIC_NAGAD_QR_URL', 'javascript:alert(1)');

    const cfg = getManualMfsConfig();
    expect(cfg.bkash.configured).toBe(true);
    expect(cfg.bkash.number).toBe('01700000000');
    expect(cfg.bkash.qrImageUrl).toContain('https://example.supabase.co/');
    expect(cfg.nagad.configured).toBe(false);
    expect(cfg.nagad.number).toBeNull();
    expect(cfg.nagad.qrImageUrl).toBeNull();
  });
});
