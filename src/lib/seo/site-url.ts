const FALLBACK_PRODUCTION_URL = 'https://repart-bd.vercel.app';

/**
 * Resolves the canonical public origin for sitemaps, robots.txt, Open Graph,
 * and JSON-LD without emitting localhost in production builds.
 */
export function resolvePublicSiteUrl(): string {
  const explicit = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (explicit && /^https?:\/\//i.test(explicit)) {
    return explicit.replace(/\/+$/, '');
  }
  const vercelProd = process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim();
  if (vercelProd) {
    return `https://${vercelProd.replace(/^https?:\/\//i, '').replace(/\/+$/, '')}`;
  }
  if (process.env.NODE_ENV === 'production') {
    return FALLBACK_PRODUCTION_URL;
  }
  return 'http://localhost:3000';
}
