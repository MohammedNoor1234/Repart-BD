import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { AlertCircle, ArrowLeft } from 'lucide-react';
import { PrintInvoiceButton } from '@/components/shared/PrintInvoiceButton';
import { requireAuthenticatedUser } from '@/lib/auth/session';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { getSiteBrandSettings } from '@/lib/data/repository';
import { isBuybackInvoiceEligible } from '@/lib/domain/invoices';
import { formatBdt } from '@/lib/domain/pricing';
import { BUYBACK_STATUS_LABELS } from '@/lib/domain/status';
import type { BuybackStatus } from '@/types/domain';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Buyback Purchase Receipt',
  robots: { index: false, follow: false },
};

interface Props {
  params: Promise<{ id: string }>;
}

export default async function BuybackInvoicePage({ params }: Props) {
  const { id } = await params;
  const auth = await requireAuthenticatedUser(`/track-request/${id}/invoice`);

  if (!auth.userId || !isSupabaseConfigured()) {
    notFound();
  }

  const supabase = await createServerSupabaseClient();
  const { data: req } = await supabase
    .from('buyback_requests')
    .select(
      'id, reference_code, user_id, brand_name, model_name, condition_summary, contact_name, contact_phone, contact_email, collection_address, status, created_at, updated_at, device_categories(name)'
    )
    .eq('id', id)
    .maybeSingle();

  if (!req || (!auth.isStaff && req.user_id !== auth.userId)) {
    notFound();
  }

  const { data: decisions } = await supabase
    .from('quotation_decisions')
    .select('quotation_id, decision, decided_at')
    .eq('buyback_request_id', req.id)
    .eq('decision', 'accepted')
    .order('decided_at', { ascending: false })
    .limit(1);

  const acceptedDecision = decisions?.[0] ?? null;
  let agreedAmountBdt: number | null = null;
  let agreedStage: string | null = null;

  if (acceptedDecision) {
    const { data: quote } = await supabase
      .from('quotations')
      .select('offered_amount_bdt, stage')
      .eq('id', acceptedDecision.quotation_id)
      .maybeSingle();
    if (quote) {
      agreedAmountBdt = Number(quote.offered_amount_bdt);
      agreedStage = quote.stage;
    }
  }

  const status = req.status as BuybackStatus;
  const eligible =
    isBuybackInvoiceEligible(status, Boolean(acceptedDecision && agreedAmountBdt !== null));
  const { brand } = await getSiteBrandSettings();
  const categoryRel = req.device_categories as { name?: string } | { name?: string }[] | null;
  const categoryName = Array.isArray(categoryRel)
    ? (categoryRel[0]?.name ?? 'Device')
    : (categoryRel?.name ?? 'Device');

  return (
    <div className="min-h-screen bg-[#F8F6F2] py-8 print:bg-white print:py-0">
      <div className="mx-auto max-w-3xl space-y-5 px-4 sm:px-6 print:max-w-none print:px-0">
        <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
          <Link
            href={
              auth.isStaff
                ? `/admin/buybacks/${req.id}`
                : `/track-request?ref=${encodeURIComponent(req.reference_code)}`
            }
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#77736F] hover:text-[#171717]"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Back to Request</span>
          </Link>
          {eligible && <PrintInvoiceButton />}
        </div>

        {!eligible ? (
          <div className="rounded-3xl border border-amber-300 bg-amber-50 p-6 text-xs text-amber-900">
            <div className="flex items-start gap-2.5">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <div>
                <p className="text-sm font-semibold">Purchase receipt not yet available</p>
                <p className="mt-1">
                  Request <strong className="font-mono">{req.reference_code}</strong> is currently{' '}
                  <strong>{BUYBACK_STATUS_LABELS[status] ?? status}</strong>. A submitted request or
                  quotation is not proof of completed purchase. Receipts are issued only once payout
                  is completed and backed by an accepted offer.
                </p>
              </div>
            </div>
          </div>
        ) : (
          <article className="rounded-3xl border border-[#E8E3DC] bg-white p-7 sm:p-10 print:rounded-none print:border-0 print:p-6">
            <header className="flex flex-wrap items-start justify-between gap-6 border-b border-[#E8E3DC] pb-6">
              <div>
                <p className="font-mono text-[10.5px] uppercase tracking-[0.12em] text-[#A83D42]">
                  {brand.name} · Buyback Purchase Receipt
                </p>
                <h1 className="mt-1 font-serif text-3xl text-[#171717]">
                  Completed Buyback Transaction
                </h1>
                <p className="mt-1 text-xs text-[#77736F]">{brand.hubAddress}</p>
                <p className="text-xs text-[#77736F]">
                  {brand.supportEmail} · {brand.supportPhone}
                </p>
              </div>
              <div className="text-left text-xs sm:text-right">
                <p className="font-mono text-[10px] uppercase text-[#77736F]">Buyback Reference</p>
                <p className="font-mono text-lg font-semibold text-[#171717]">
                  {req.reference_code}
                </p>
                <p className="mt-2 text-[#77736F]">
                  Transaction Date:{' '}
                  <strong className="text-[#171717]">
                    {new Date(acceptedDecision?.decided_at ?? req.updated_at).toLocaleDateString(
                      'en-BD',
                      { dateStyle: 'medium' }
                    )}
                  </strong>
                </p>
                <p className="text-[#77736F]">
                  Status:{' '}
                  <strong className="text-[#171717]">
                    {BUYBACK_STATUS_LABELS[status] ?? status}
                  </strong>
                </p>
              </div>
            </header>

            <section className="mt-6 grid grid-cols-1 gap-4 text-xs sm:grid-cols-2">
              <div className="rounded-xl border border-[#E8E3DC] bg-[#F8F6F2]/60 p-4">
                <p className="font-mono text-[10px] uppercase text-[#77736F]">Seller Details</p>
                <p className="mt-1 text-sm font-semibold text-[#171717]">{req.contact_name}</p>
                <p className="text-[#77736F]">{req.contact_phone}</p>
                {req.contact_email && <p className="text-[#77736F]">{req.contact_email}</p>}
                <p className="mt-1 text-[#242323]">{req.collection_address}</p>
              </div>
              <div className="rounded-xl border border-[#E8E3DC] bg-[#F8F6F2]/60 p-4">
                <p className="font-mono text-[10px] uppercase text-[#77736F]">Hardware Purchased</p>
                <p className="mt-1 text-sm font-semibold text-[#171717]">
                  {req.brand_name} {req.model_name}
                </p>
                <p className="text-[#77736F]">{categoryName}</p>
                <p className="mt-1 text-[#242323]">{req.condition_summary}</p>
              </div>
            </section>

            <section className="mt-6 rounded-2xl border border-[#E8E3DC] bg-[#F8F6F2]/50 p-5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="text-[#77736F]">
                  Agreed Purchase Price ({agreedStage ?? 'final'} accepted offer)
                </span>
                <span className="font-mono text-2xl font-semibold text-[#171717]">
                  {formatBdt(agreedAmountBdt ?? 0)}
                </span>
              </div>
            </section>

            <footer className="mt-8 border-t border-[#E8E3DC] pt-4 text-[10.5px] text-[#77736F]">
              Issued exclusively for completed buyback transactions backed by an explicit customer
              offer acceptance and recorded payout status.
            </footer>
          </article>
        )}
      </div>
    </div>
  );
}
