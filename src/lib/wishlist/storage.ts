export const WISHLIST_STORAGE_KEY = 'repart_bd_wishlist_slugs_v1';
export const MAX_WISHLIST_ITEMS = 50;

const SLUG_RE = /^[a-z0-9][a-z0-9-]{0,160}$/i;

export function sanitizeWishlistSlugs(input: unknown): string[] {
  if (!Array.isArray(input)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of input) {
    const raw =
      typeof item === 'string'
        ? item
        : typeof item === 'object' && item !== null && 'slug' in item
          ? String((item as { slug?: unknown }).slug ?? '')
          : '';
    const trimmed = raw.trim().toLowerCase();
    if (!trimmed || !SLUG_RE.test(trimmed) || seen.has(trimmed)) continue;
    seen.add(trimmed);
    out.push(trimmed);
    if (out.length >= MAX_WISHLIST_ITEMS) break;
  }
  return out;
}

export function parseStoredWishlistSlugs(rawJson: string | null | undefined): string[] {
  if (!rawJson) return [];
  try {
    return sanitizeWishlistSlugs(JSON.parse(rawJson));
  } catch {
    return [];
  }
}

export function toggleWishlistSlug(current: string[], slug: string): string[] {
  const normalized = slug.trim().toLowerCase();
  if (!SLUG_RE.test(normalized)) return current;
  if (current.includes(normalized)) {
    return current.filter((s) => s !== normalized);
  }
  return [normalized, ...current].slice(0, MAX_WISHLIST_ITEMS);
}
