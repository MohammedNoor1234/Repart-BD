import crypto from 'node:crypto';

/**
 * Server-only helper: uses Node.js crypto for unpredictable RPB buyback reference codes.
 * Do not import this module into Client Components.
 */
export function generateSecureBuybackRef(date = new Date()): string {
  const yy = String(date.getFullYear()).slice(-2);
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = crypto.randomBytes(4);
  let suffix = '';
  for (let i = 0; i < 4; i++) {
    suffix += chars[bytes[i] % chars.length];
  }
  return `RPB-${yy}${mm}${dd}-${suffix}`;
}
