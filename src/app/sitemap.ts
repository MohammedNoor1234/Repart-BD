import type { MetadataRoute } from 'next';

export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000';
  const routes = [
    '',
    '/parts',
    '/sell-electronics',
    '/track-request',
    '/request-part',
    '/partners',
    '/about',
    '/how-it-works',
    '/faq',
    '/contact',
    '/privacy-policy',
    '/terms',
    '/shipping-policy',
    '/return-refund-policy',
  ];

  return routes.map((route) => ({
    url: `${baseUrl}${route}`,
    lastModified: new Date(),
    changeFrequency: route === '' || route === '/parts' ? 'daily' : 'monthly',
    priority: route === '' ? 1 : 0.7,
  }));
}
