import type { MetadataRoute } from 'next';
import { resolvePublicSiteUrl } from '@/lib/seo/site-url';

export default function robots(): MetadataRoute.Robots {
  const baseUrl = resolvePublicSiteUrl();
  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        disallow: [
          '/admin',
          '/dashboard',
          '/api/',
          '/auth/',
          '/cart',
          '/checkout',
          '/orders/',
          '/track-request',
        ],
      },
    ],
    sitemap: `${baseUrl}/sitemap.xml`,
  };
}
