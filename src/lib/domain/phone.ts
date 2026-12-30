/**
 * Helpers for formatting Bangladeshi mobile numbers for tel: and WhatsApp (wa.me) links.
 * Never fabricates numbers — returns null if the input has too few digits.
 */
export function normalizeBdPhoneDigits(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const digits = raw.replace(/\D/g, '');
  if (!digits) return null;

  // Standard 11-digit local mobile: 013XXXXXXXX - 019XXXXXXXX
  if (/^01[3-9]\d{8}$/.test(digits)) {
    return `88${digits}`;
  }
  // International without leading +: 88013XXXXXXXX - 88019XXXXXXXX
  if (/^8801[3-9]\d{8}$/.test(digits)) {
    return digits;
  }
  // Rare 10-digit local without leading 0
  if (/^1[3-9]\d{8}$/.test(digits)) {
    return `880${digits}`;
  }
  // Fallback for other valid phone numbers (>= 10 digits)
  if (digits.length >= 10 && digits.length <= 15) {
    return digits;
  }
  return null;
}

export function toTelHref(raw: string | null | undefined): string | null {
  const normalized = normalizeBdPhoneDigits(raw);
  if (!normalized) return null;
  return `tel:+${normalized}`;
}

export function toWhatsAppHref(
  raw: string | null | undefined,
  message?: string
): string | null {
  const normalized = normalizeBdPhoneDigits(raw);
  if (!normalized) return null;
  const base = `https://wa.me/${normalized}`;
  if (!message || !message.trim()) return base;
  return `${base}?text=${encodeURIComponent(message.trim())}`;
}
