/**
 * Escapes PostgREST filter syntax characters so user search queries cannot alter `.or()` clauses.
 * Pure, browser-safe helper with no database client or Node.js dependencies.
 */
export function sanitizePostgrestSearch(raw: string, maxLength = 60): string {
  const limit = Number.isFinite(maxLength) && maxLength > 0 ? Math.floor(maxLength) : 0;
  if (limit === 0) return '';
  return raw.replace(/[,()%*\\]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, limit);
}
