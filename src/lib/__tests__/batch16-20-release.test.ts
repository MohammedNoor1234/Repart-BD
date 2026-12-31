import { afterEach, describe, expect, it, vi } from 'vitest';
import robots from '@/app/robots';
import {
  buildOrganizationJsonLd,
  buildProductJsonLd,
  buildWebSiteJsonLd,
  serializeJsonLd,
} from '@/lib/seo/json-ld';
import { resolvePublicSiteUrl } from '@/lib/seo/site-url';
import type { BrandSettings, ProductDetail } from '@/types/domain';

const SAMPLE_BRAND: BrandSettings = {
  name: 'RePart BD',
  tagline: 'Old Electronics. Useful Parts. Less Waste.',
  supportingMessage: 'Honest recovery marketplace in Bangladesh.',
  hubAddress: 'Mirpur-10, Dhaka',
  operatingHours: 'Sat–Thu 10–7',
  supportEmail: 'support@repartbd.example',
  supportPhone: '+880 1700-000000',
};

const SAMPLE_PRODUCT: ProductDetail = {
  id: '11111111-1111-4111-8111-111111111111',
  sku: 'RP-TEST-1',
  slug: 'dell-latitude-5420-screen',
  name: 'Dell Latitude 5420 Display',
  categoryName: 'Laptop Displays',
  categorySlug: 'laptop-displays',
  brandName: 'Dell',
  brandSlug: 'dell',
  priceBdt: 4500,
  stockQty: 3,
  conditionGrade: 'A',
  testStatus: 'tested_working',
  testNotes: 'Clean FHD panel',
  knownDefects: '',
  warrantyDays: 7,
  returnEligible: true,
  compatibilityUncertain: false,
  shortDescription: 'Tested OEM FHD panel.',
  description: 'Tested OEM FHD panel for Latitude 5420.',
  shippingInfo: 'Dhaka & BD courier.',
  isFeatured: true,
  primaryImageUrl: null,
  images: [],
  compatibility: [],
};

describe('Batches 16–20 — SEO, JSON-LD & Production URL resolution', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('resolves explicit NEXT_PUBLIC_SITE_URL and falls back to production URL instead of localhost', () => {
    vi.stubEnv('NEXT_PUBLIC_SITE_URL', 'https://repart-bd.example.com/');
    expect(resolvePublicSiteUrl()).toBe('https://repart-bd.example.com');

    vi.stubEnv('NEXT_PUBLIC_SITE_URL', '');
    vi.stubEnv('VERCEL_PROJECT_PRODUCTION_URL', 'repart-bd.vercel.app');
    expect(resolvePublicSiteUrl()).toBe('https://repart-bd.vercel.app');

    vi.stubEnv('VERCEL_PROJECT_PRODUCTION_URL', '');
    vi.stubEnv('NODE_ENV', 'production');
    expect(resolvePublicSiteUrl()).toBe('https://repart-bd.vercel.app');
  });

  it('escapes closing script tags in serialized JSON-LD to prevent XSS', () => {
    const raw = serializeJsonLd({ name: '</script><script>alert(1)</script>' });
    expect(raw).not.toContain('</script>');
    expect(raw).toContain('\\u003c/script>');
  });

  it('never emits aggregateRating without real verified reviews', () => {
    const withoutReviews = buildProductJsonLd(SAMPLE_PRODUCT, {
      averageRating: null,
      reviewCount: 0,
    });
    expect(withoutReviews.aggregateRating).toBeUndefined();
    expect((withoutReviews.offers as { availability: string }).availability).toBe(
      'https://schema.org/InStock'
    );

    const withReviews = buildProductJsonLd(SAMPLE_PRODUCT, {
      averageRating: 4.5,
      reviewCount: 2,
    });
    expect(withReviews.aggregateRating).toEqual({
      '@type': 'AggregateRating',
      ratingValue: 4.5,
      reviewCount: 2,
    });

    const oos = buildProductJsonLd({ ...SAMPLE_PRODUCT, stockQty: 0 });
    expect((oos.offers as { availability: string }).availability).toBe(
      'https://schema.org/OutOfStock'
    );
  });

  it('builds valid Organization, WebSite SearchAction, and robots sitemap URL', () => {
    vi.stubEnv('NEXT_PUBLIC_SITE_URL', 'https://repart-bd.vercel.app');
    const org = buildOrganizationJsonLd(SAMPLE_BRAND);
    const site = buildWebSiteJsonLd(SAMPLE_BRAND);
    const r = robots();

    expect(org['@type']).toBe('Organization');
    expect(site['@type']).toBe('WebSite');
    expect(r.sitemap).toBe('https://repart-bd.vercel.app/sitemap.xml');
  });

  it('keeps public homepage and customer components free of internal migration/DB disclosures', async () => {
    const fs = await import('node:fs');
    const path = await import('node:path');
    const filesToCheck = [
      'src/app/page.tsx',
      'src/components/reviews/ProductReviewsSection.tsx',
      'src/components/dashboard/CustomerPreferencesPanel.tsx',
      'src/components/repairs/RepairBookingForm.tsx',
      'src/components/messages/CustomerMessagesPanel.tsx',
    ];
    for (const rel of filesToCheck) {
      const content = fs.readFileSync(path.join(process.cwd(), rel), 'utf8');
      expect(content, rel).not.toMatch(/Live DB|migration 001[1-4]|0011_customer_messages/i);
    }
  });
});
