import type { BrandSettings, ProductDetail } from '@/types/domain';
import { resolvePublicSiteUrl } from './site-url';

/**
 * Serializes JSON-LD safely for inline `<script type="application/ld+json">` tags,
 * escaping `<` so user/CMS strings can never terminate the script element.
 */
export function serializeJsonLd(data: Record<string, unknown>): string {
  return JSON.stringify(data).replace(/</g, '\\u003c');
}

export function buildOrganizationJsonLd(brand: BrandSettings): Record<string, unknown> {
  const siteUrl = resolvePublicSiteUrl();
  return {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: brand.name,
    url: siteUrl,
    description: brand.supportingMessage,
    email: brand.supportEmail,
    telephone: brand.supportPhone,
    address: {
      '@type': 'PostalAddress',
      streetAddress: brand.hubAddress,
      addressCountry: 'BD',
    },
  };
}

export function buildWebSiteJsonLd(brand: BrandSettings): Record<string, unknown> {
  const siteUrl = resolvePublicSiteUrl();
  return {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: brand.name,
    url: siteUrl,
    potentialAction: {
      '@type': 'SearchAction',
      target: `${siteUrl}/parts?q={search_term_string}`,
      'query-input': 'required name=search_term_string',
    },
  };
}

export function buildProductJsonLd(
  product: ProductDetail,
  reviewStats?: { averageRating: number | null; reviewCount: number }
): Record<string, unknown> {
  const siteUrl = resolvePublicSiteUrl();
  const ld: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.name,
    sku: product.sku,
    description: product.shortDescription || product.description || product.name,
    category: product.categoryName,
    url: `${siteUrl}/parts/${encodeURIComponent(product.slug)}`,
    offers: {
      '@type': 'Offer',
      priceCurrency: 'BDT',
      price: product.priceBdt,
      availability:
        product.stockQty > 0 ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
      itemCondition: 'https://schema.org/UsedCondition',
      url: `${siteUrl}/parts/${encodeURIComponent(product.slug)}`,
    },
  };

  if (product.brandName) {
    ld.brand = { '@type': 'Brand', name: product.brandName };
  }
  if (product.primaryImageUrl) {
    ld.image = [product.primaryImageUrl];
  }
  // Never emit fabricated ratings — include aggregateRating ONLY for real verified reviews.
  if (reviewStats && reviewStats.reviewCount > 0 && reviewStats.averageRating !== null) {
    ld.aggregateRating = {
      '@type': 'AggregateRating',
      ratingValue: reviewStats.averageRating,
      reviewCount: reviewStats.reviewCount,
    };
  }

  return ld;
}
