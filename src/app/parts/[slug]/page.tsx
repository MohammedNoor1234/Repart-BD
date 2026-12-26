import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  ShieldAlert,
  Truck,
} from 'lucide-react';
import { ConditionBadge } from '@/components/ui/ConditionBadge';
import {
  ProductGallery,
  ProductPurchaseControls,
} from '@/components/marketplace/ProductDetailActions';
import { getProductBySlug } from '@/lib/data/repository';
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
  };
}

export default async function ProductDetailPage({ params }: ProductDetailProps) {
  const { slug } = await params;
  const { product, source } = await getProductBySlug(slug);

  if (!product) {
    notFound();
  }

  const gradeSpec = CONDITION_GRADES[product.conditionGrade];
  const isSample = source === 'development_seed';

  return (
    <div className="min-h-screen bg-[#F8F6F2] py-10">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <Link
          href="/parts"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#77736F] transition-colors hover:text-[#171717]"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Back to Spare Parts</span>
        </Link>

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
                {isSample && (
                  <span className="rounded-full bg-[#E8E3DC] px-2.5 py-0.5 text-[10px] text-[#242323]">
                    Sample Demo Entry
                  </span>
                )}
              </div>

              <h1 className="mt-2 font-serif text-3xl leading-tight tracking-[-0.02em] text-[#171717] sm:text-4xl">
                {product.name}
              </h1>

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
                  className={`rounded-full border px-3 py-1 font-mono text-xs font-medium ${
                    product.stockQty > 0
                      ? 'border-[#849B83]/45 bg-[#849B83]/15 text-[#2F4430]'
                      : 'border-[#A83D42]/35 bg-[#A83D42]/10 text-[#A83D42]'
                  }`}
                >
                  {product.stockQty > 0 ? `${product.stockQty} available` : 'Out of stock'}
                </span>
              </div>

              {product.description && (
                <p className="mt-5 text-sm leading-relaxed text-[#242323]">{product.description}</p>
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
                      <strong>Compatibility Warning:</strong> Connector pinouts and sub-revisions can vary by hardware generation. Match your original part number before ordering.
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

              <div className="mt-6 grid grid-cols-1 gap-3 text-xs text-[#242323] sm:grid-cols-2">
                <div className="flex items-center gap-2 rounded-xl border border-[#E8E3DC] bg-[#F8F6F2]/60 p-3">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-[#849B83]" aria-hidden="true" />
                  <span>
                    {product.warrantyDays > 0
                      ? `${product.warrantyDays}-day testing warranty`
                      : 'No warranty (Donor / As-is)'}
                  </span>
                </div>
                <div className="flex items-center gap-2 rounded-xl border border-[#E8E3DC] bg-[#F8F6F2]/60 p-3">
                  <Truck className="h-4 w-4 shrink-0 text-[#A83D42]" aria-hidden="true" />
                  <span>{product.shippingInfo}</span>
                </div>
              </div>

              <div className="mt-6">
                <ProductPurchaseControls product={product} />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
