import { describe, expect, it } from 'vitest';
import { normalizeBdPhoneDigits, toTelHref, toWhatsAppHref } from '../phone';

describe('Bangladesh phone & WhatsApp link formatting', () => {
  it('normalizes local 013-019 numbers to international 880 digits', () => {
    expect(normalizeBdPhoneDigits('01412345678')).toBe('8801412345678');
    expect(normalizeBdPhoneDigits('016 1234-5678')).toBe('8801612345678');
    expect(normalizeBdPhoneDigits('+8801912345678')).toBe('8801912345678');
    expect(normalizeBdPhoneDigits('8801812345678')).toBe('8801812345678');
  });

  it('builds tel: and wa.me links with encoded context messages', () => {
    expect(toTelHref('01412345678')).toBe('tel:+8801412345678');
    expect(toWhatsAppHref('01612345678')).toBe('https://wa.me/8801612345678');
    expect(toWhatsAppHref('01712345678', 'Hello RPB-261230-ABCD')).toBe(
      'https://wa.me/8801712345678?text=Hello%20RPB-261230-ABCD'
    );
  });

  it('returns null for empty or invalid phone inputs without fabricating numbers', () => {
    expect(normalizeBdPhoneDigits('')).toBeNull();
    expect(toTelHref('12345')).toBeNull();
    expect(toWhatsAppHref(null)).toBeNull();
  });
});
