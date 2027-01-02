import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ChevronRight,
  RotateCcw,
  ShieldAlert,
  Truck,
} from 'lucide-react';
import { ConditionBadge } from '@/components/ui/ConditionBadge';
import { MarketValuePanel } from '@/components/marketplace/MarketValuePanel';
import { ProductCard } from '@/components/marketplace/ProductCard';
import { ProductGallery, ProductPurchaseControls } from '@/components/marketplace/ProductDetailActions';
import { ProductReviewsSection } from '@/components/reviews/ProductReviewsSection';
import { getServerAuthContext } from '@/lib/auth/session';
import { getProductMarketValue } from '@/lib/catalog/market-value';
import { getApprovedProductReviews, getCustomerEligibleReviewOrders } from '@/lib/reviews/queries';
import { buildProductJsonLd, serializeJsonLd } from '@/lib/seo/json-ld';
import { getStockAvailability } from '@/lib/catalog/validation';
import { getRelatedCompatibleProducts } from '@/lib/catalog/recommendations';
import { getProductBySlug } from '@/lib/data/repository';
import { getToneBadgeClasses } from '@/lib/domain/customer-guidance';
import { CONDITION_GRADES } from '@/lib/domain/grades';
import { formatBdt } from '@/lib/domain/pricing';

export const dynamic = 'force-dynamic';

interface ProductDetailProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: ProductDetailProps): Promise<Metadata> {
  const { slug } = await params;
  const { product } = await getProductBySlug(slug);
  if (!product) {
    return { title: 'Part Not Found' };
  }
  return {
    title: product.name,
    description: product.shortDescription,
    openGraph: {
      title: `${product.name} | RePart BD`,
      description: product.shortDescription,
      images: product.primaryImageUrl ? [{ url: product.primaryImageUrl }] : undefined,
    },
  };
}

export default async function ProductDetailPage({ params }: ProductDetailProps) {
  const { slug } = await params;
  const { product, source } = await getProductBySlug(slug);

  if (!product) {
    notFound();
  }

  const [relatedItems, auth, reviewsSummary, marketValue] = await Promise.all([
    getRelatedCompatibleProducts(product, 4),
    getServerAuthContext(),
    getApprovedProductReviews(product.id),
    getProductMarketValue(product),
  ]);
  const eligibleReviewOrders =
    auth.userId && !reviewsSummary.migrationPending
      ? await getCustomerEligibleReviewOrders(auth.userId, product.id)
      : [];

  const gradeSpec = CONDITION_GRADES[product.conditionGrade];
  const availability = getStockAvailability(product.stockQty, product.minStockThreshold);
  const isSample = source === 'development_seed';

  return (
    <div className="min-h-screen bg-[#F8F6F2] py-10">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: serializeJsonLd(
            buildProductJsonLd(product, {
              averageRating: reviewsSummary.averageRating,
              reviewCount: reviewsSummary.reviewCount,
            })
          ),
        }}
      />
      <div className="mx-auto max-w-[1384px] px-5 sm:px-7 lg:px-10">
        {/* Breadcrumbs */}
        <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-xs text-[#77736F]">
          <Link href="/" className="transition-colors hover:text-[#171717]">
            Home
          </Link>
          <ChevronRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <Link href="/parts" className="transition-colors hover:text-[#171717]">
            Spare Parts
          </Link>
          <ChevronRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <Link
            href={`/parts?category=${encodeURIComponent(product.categorySlug)}`}
            className="transition-colors hover:text-[#171717]"
          >
            {product.categoryName}
          </Link>
          <ChevronRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span className="truncate font-medium text-[#171717]">{product.name}</span>
        </nav>

        <div className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-12">
          {/* Left: Gallery */}
          <div className="lg:col-span-5">
            <ProductGallery product={product} />
          </div>

          {/* Right: Specifications, Test Log & Cart Controls */}
          <div className="space-y-6 lg:col-span-7">
            <div className="rounded-3xl border border-[#E8E3DC] bg-white p-6 sm:p-8">
              <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[10.5px] uppercase tracking-[0.08em] text-[#77736F]">
                <span>
                  {product.categoryName}
                  {product.brandName ? ` · ${product.brandName}` : ''}
                </span>
                <div className="flex items-center gap-2">
                  <span className="rounded-full border border-[#E8E3DC] bg-[#F8F6F2] px-2.5 py-0.5 text-[10px] text-[#242323]">
                    SKU: {product.sku}
                  </span>
                  {isSample && (
                    <span className="rounded-full bg-[#E8E3DC] px-2.5 py-0.5 text-[10px] text-[#242323]">
                      Sample Demo Entry
                    </span>
                  )}
                </div>
              </div>

              <h1 className="mt-3 font-serif text-3xl leading-tight tracking-[-0.02em] text-[#171717] sm:text-4xl">
                {product.name}
              </h1>

              {(product.modelName || product.productType) && (
                <p className="mt-1.5 font-mono text-xs text-[#77736F]">
                  {[product.productType, product.modelName ? `Model: ${product.modelName}` : null]
                    .filter(Boolean)
                    .join(' · ')}
                </p>
              )}

              <div className="mt-4">
                <ConditionBadge grade={product.conditionGrade} testStatus={product.testStatus} />
                <p className="mt-2 text-xs text-[#77736F]">{gradeSpec.description}</p>
              </div>

              <div className="mt-6 flex flex-wrap items-baseline justify-between gap-4 border-y border-[#E8E3DC] py-4">
                <div>
                  <span className="font-mono text-3xl font-semibold text-[#171717]">
                    {formatBdt(product.priceBdt)}
                  </span>
                  <span className="ml-2 text-xs text-[#77736F]">BDT</span>
                </div>
                <span
                  className={`rounded-full border px-3 py-1 font-mono text-xs font-medium ${getToneBadgeClasses(
                    availability.tone
                  )}`}
                >
                  {availability.label}
                </span>
              </div>

              {product.description && (
                <p className="mt-5 text-sm leading-relaxed text-[#242323]">{product.description}</p>
              )}

              {(product.features || product.additionalNotes) && (
                <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {product.features && (
                    <div className="rounded-2xl border border-[#E8E3DC] bg-[#F8F6F2]/70 p-4">
                      <h2 className="font-mono text-[10.5px] font-semibold uppercase tracking-[0.08em] text-[#171717]">
                        Key Features
                      </h2>
                      <p className="mt-1.5 whitespace-pre-line text-xs leading-relaxed text-[#242323]">
                        {product.features}
                      </p>
                    </div>
                  )}
                  {product.additionalNotes && (
                    <div className="rounded-2xl border border-[#E8E3DC] bg-[#F8F6F2]/70 p-4">
                      <h2 className="font-mono text-[10.5px] font-semibold uppercase tracking-[0.08em] text-[#171717]">
                        Additional Notes
                      </h2>
                      <p className="mt-1.5 whitespace-pre-line text-xs leading-relaxed text-[#242323]">
                        {product.additionalNotes}
                      </p>
                    </div>
                  )}
                </div>
              )}

              {product.specifications && Object.keys(product.specifications).length > 0 && (
                <div className="mt-5 overflow-hidden rounded-2xl border border-[#E8E3DC]">
                  <div className="border-b border-[#E8E3DC] bg-[#F8F6F2] px-4 py-2.5 font-mono text-[10.5px] uppercase tracking-[0.08em] text-[#77736F]">
                    Specifications
                  </div>
                  <dl className="divide-y divide-[#E8E3DC]">
                    {Object.entries(product.specifications).map(([key, value]) => (
                      <div
                        key={key}
                        className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-xs"
                      >
                        <dt className="font-medium text-[#77736F]">{key}</dt>
                        <dd className="font-mono text-[#171717]">{value}</dd>
                      </div>
                    ))}
                  </dl>
                </div>
              )}

              {/* Technician Test Log */}
              <div className="mt-6 space-y-3.5">
                <div className="rounded-2xl border border-[#E8E3DC] bg-[#F8F6F2] p-4">
                  <h2 className="font-mono text-[10.5px] font-semibold uppercase tracking-[0.08em] text-[#171717]">
                    Technician Test Notes
                  </h2>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#242323]">
                    {product.testNotes || 'No detailed test notes recorded.'}
                  </p>
                </div>

                {product.knownDefects && (
                  <div className="rounded-2xl border border-[#A83D42]/25 bg-[#A83D42]/[0.05] p-4">
                    <h2 className="flex items-center gap-1.5 font-mono text-[10.5px] font-semibold uppercase tracking-[0.08em] text-[#A83D42]">
                      <ShieldAlert className="h-4 w-4" aria-hidden="true" />
                      <span>Disclosed Defects / Limitations</span>
                    </h2>
                    <p className="mt-1.5 text-xs leading-relaxed text-[#8E2F34]">
                      {product.knownDefects}
                    </p>
                  </div>
                )}

                {product.compatibilityUncertain && (
                  <div className="flex items-start gap-2.5 rounded-2xl border border-[#C65B60]/30 bg-[#F8F6F2] p-4 text-xs leading-relaxed text-[#242323]">
                    <AlertTriangle
                      className="mt-0.5 h-4 w-4 shrink-0 text-[#C65B60]"
                      aria-hidden="true"
                    />
                    <span>
                      <strong>Compatibility Warning:</strong> Connector pinouts and sub-revisions can
                      vary by hardware generation. Match your original part number before ordering.
                    </span>
                  </div>
                )}
              </div>

              {/* Compatibility Table */}
              {product.compatibility.length > 0 && (
                <div className="mt-6 overflow-hidden rounded-2xl border border-[#E8E3DC]">
                  <div className="border-b border-[#E8E3DC] bg-[#F8F6F2] px-4 py-2.5 font-mono text-[10.5px] uppercase tracking-[0.08em] text-[#77736F]">
                    Known Compatible Models
                  </div>
                  <div className="divide-y divide-[#E8E3DC]">
                    {product.compatibility.map((c) => (
                      <div
                        key={c.id}
                        className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-xs"
                      >
                        <span className="font-medium text-[#171717]">
                          {c.brandName} · {c.modelName}
                        </span>
                        {c.notes && <span className="text-[#77736F]">{c.notes}</span>}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="mt-6 grid grid-cols-1 gap-3 text-xs text-[#242323] sm:grid-cols-3">
                <div className="flex items-center gap-2 rounded-xl border border-[#E8E3DC] bg-[#F8F6F2]/60 p-3">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-[#849B83]" aria-hidden="true" />
                  <span>
                    {product.warrantyDays > 0
                      ? `${product.warrantyDays}-day test warranty`
                      : 'No warranty (Donor)'}
                  </span>
                </div>
                <div className="flex items-center gap-2 rounded-xl border border-[#E8E3DC] bg-[#F8F6F2]/60 p-3">
                  <RotateCcw className="h-4 w-4 shrink-0 text-[#242323]" aria-hidden="true" />
                  <span>
                    {product.returnEligible ? 'Return eligible (policy)' : 'Final sale / As-is'}
                  </span>
                </div>
                <div className="flex items-center gap-2 rounded-xl border border-[#E8E3DC] bg-[#F8F6F2]/60 p-3">
                  <Truck className="h-4 w-4 shrink-0 text-[#A83D42]" aria-hidden="true" />
                  <span className="line-clamp-2">{product.shippingInfo}</span>
                </div>
              </div>

              <div className="mt-6">
                <ProductPurchaseControls product={product} />
              </div>
            </div>
          </div>
        </div>

        {/* Market Value & Price Exploration (real live listings only) */}
        <MarketValuePanel summary={marketValue} />

        {/* Verified Buyer Reviews (zero fake ratings; moderated) */}
        <ProductReviewsSection
          productId={product.id}
          summary={reviewsSummary}
          eligibleOrders={eligibleReviewOrders}
          isAuthenticated={Boolean(auth.userId)}
        />

        {/* Related & Compatible Spare Parts (real catalog & compatibility records only) */}
        {relatedItems.length > 0 && (
          <section className="mt-14 border-t border-[#E8E3DC] pt-10">
            <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
              <div>
                <span className="font-mono text-[10.5px] uppercase tracking-[0.12em] text-[#77736F]">
                  Compatibility & Category Match
                </span>
                <h2 className="mt-1 font-serif text-3xl text-[#171717]">
                  Related &amp; Compatible <span className="italic">Spare Parts</span>
                </h2>
              </div>
              <Link
                href={`/parts?category=${encodeURIComponent(product.categorySlug)}`}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#A83D42] hover:text-[#8E2F34]"
              >
                <span>Browse category</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>
            <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {relatedItems.map(({ product: item, reasonLabel }) => (
                <ProductCard
                  key={item.id}
                  product={item}
                  isSampleData={isSample}
                  matchReasonLabel={reasonLabel}
                />
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
