import type { MetadataRoute } from 'next';

export default function robots(): MetadataRoute.Robots {
  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000';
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
