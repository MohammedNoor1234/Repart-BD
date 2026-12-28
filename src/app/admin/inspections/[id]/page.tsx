import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import {
  ArrowLeft,
  ArrowUpRight,
  Clock,
  DollarSign,
  Info,
  Truck,
} from 'lucide-react';
import { DeviceInspectionForm } from '@/components/admin/DeviceInspectionForm';
import { requireStaffUser } from '@/lib/auth/session';
import { formatWaitDuration } from '@/lib/buyback/inspections';
import { getAdminBuybackDetail } from '@/lib/buyback/queries';
import { getBuybackBadgeTone, getToneBadgeClasses } from '@/lib/domain/customer-guidance';
import { formatBdt } from '@/lib/domain/pricing';
import { BUYBACK_STATUS_LABELS, canTransitionBuybackStatus } from '@/lib/domain/status';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Bench Inspection | Admin',
};

interface Props {
  params: Promise<{ id: string }>;
}

export default async function AdminInspectionDetailPage({ params }: Props) {
  const { id } = await params;
  await requireStaffUser(`/admin/inspections/${id}`);
  const detail = await getAdminBuybackDetail(id);

  if (!detail) {
    notFound();
  }

  const { request, images, receipt, inspection, quotations } = detail;
  const canIssueFinalOffer = canTransitionBuybackStatus(request.status, 'final_offered');
  const inActiveBenchStage = request.status === 'received' || request.status === 'inspecting';
  const latestInitialQuote = quotations.find((q) => q.stage === 'initial') ?? null;

  return (
    <div className="space-y-5">
      {/* Top Bench Navigation */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/admin/inspections"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#77736F] hover:text-[#171717]"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Back to Inspections Workspace</span>
        </Link>
        <Link
          href={`/admin/buybacks/${request.id}`}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#E8E3DC] bg-white px-3 py-1.5 text-xs font-medium text-[#171717] transition-colors hover:border-[#A83D42] hover:text-[#A83D42]"
        >
          <span>Full Buyback Dossier</span>
          <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </div>

      {!inActiveBenchStage && (
        <div className="flex items-start gap-2.5 rounded-xl border border-[#E8E3DC] bg-white px-4 py-3 text-xs text-[#242323]">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#A83D42]" aria-hidden="true" />
          <p>
            This request is currently{' '}
            <strong>{BUYBACK_STATUS_LABELS[request.status] ?? request.status}</strong> (outside the
            active <code className="font-mono">received</code> /{' '}
            <code className="font-mono">inspecting</code> bench queue). You can review or update
            inspection notes here, or manage quotations, payouts, and recovery in the{' '}
            <Link
              href={`/admin/buybacks/${request.id}`}
              className="font-medium text-[#A83D42] underline underline-offset-2"
            >
              full buyback dossier
            </Link>
            .
          </p>
        </div>
      )}

      {/* Bench Header + Device & Customer Context */}
      <section className="rounded-xl border border-[#E8E3DC] bg-white p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <span className="font-mono text-[10.5px] uppercase tracking-[0.1em] text-[#A83D42]">
              Bench Ticket · {request.referenceCode} · {request.categoryName}
            </span>
            <h1 className="mt-1 font-serif text-3xl text-[#171717]">
              {request.brandName} {request.modelName}
            </h1>
            <p className="mt-1 flex flex-wrap items-center gap-3 text-xs text-[#77736F]">
              <span className="inline-flex items-center gap-1 font-mono text-[11px]">
                <Clock className="h-3 w-3" aria-hidden="true" />
                {formatWaitDuration(receipt?.receivedAt ?? request.createdAt)}
              </span>
              <span>
                Powers on: <strong className="text-[#171717]">{request.powersOn ? 'Yes' : 'No'}</strong>
              </span>
              {request.expectedPriceBdt !== null && (
                <span>
                  Customer expected:{' '}
                  <strong className="font-mono text-[#171717]">
                    {formatBdt(request.expectedPriceBdt)}
                  </strong>
                </span>
              )}
              {latestInitialQuote && (
                <span>
                  Initial estimate:{' '}
                  <strong className="font-mono text-[#2F4430]">
                    {formatBdt(latestInitialQuote.offeredAmountBdt)}
                  </strong>
                </span>
              )}
            </p>
          </div>
          <span
            className={`rounded-full border px-3 py-1 font-mono text-[11px] font-semibold ${getToneBadgeClasses(
              getBuybackBadgeTone(request.status)
            )}`}
          >
            {BUYBACK_STATUS_LABELS[request.status] ?? request.status}
          </span>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-4 border-t border-[#E8E3DC] pt-4 text-xs md:grid-cols-3">
          <div>
            <span className="block font-mono text-[10px] uppercase tracking-[0.06em] text-[#77736F]">
              Customer Contact
            </span>
            <p className="mt-1 font-medium text-[#171717]">{request.contactName}</p>
            <p className="font-mono text-[#77736F]">{request.contactPhone}</p>
            {request.contactEmail && <p className="text-[#77736F]">{request.contactEmail}</p>}
          </div>

          <div>
            <span className="block font-mono text-[10px] uppercase tracking-[0.06em] text-[#77736F]">
              Reported Condition
            </span>
            <p className="mt-1 text-[#242323]">{request.conditionSummary}</p>
            {request.missingParts && (
              <p className="mt-1 text-[#77736F]">
                <strong>Missing:</strong> {request.missingParts}
              </p>
            )}
          </div>

          <div>
            <span className="block font-mono text-[10px] uppercase tracking-[0.06em] text-[#77736F]">
              Reported Faults
            </span>
            <p className="mt-1 text-[#242323]">{request.faultDescription}</p>
          </div>
        </div>

        {/* Private Signed Intake Photos */}
        <div className="mt-4 border-t border-[#E8E3DC] pt-4">
          <span className="block font-mono text-[10px] uppercase tracking-[0.08em] text-[#77736F]">
            Customer Intake Photos ({images.length}) — Private Signed Access
          </span>
          {images.length === 0 ? (
            <p className="mt-2 text-xs text-[#77736F]">No photos were attached to this request.</p>
          ) : (
            <div className="mt-2 grid grid-cols-2 gap-3 sm:grid-cols-5">
              {images.map((img) => (
                <a
                  key={img.id}
                  href={img.url}
                  target="_blank"
                  rel="noreferrer"
                  className="overflow-hidden rounded-lg border border-[#E8E3DC] bg-[#F8F6F2] transition-colors hover:border-[#A83D42]"
                >
                  {img.url ? (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img
                      src={img.url}
                      alt={img.caption ?? 'Buyback photo'}
                      className="h-24 w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-24 items-center justify-center text-[10px] text-[#77736F]">
                      Unavailable
                    </div>
                  )}
                </a>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Main Bench Layout */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="lg:col-span-8">
          <DeviceInspectionForm
            buybackRequestId={request.id}
            inspection={inspection}
            variant="bench"
          />
        </div>

        <aside className="space-y-4 lg:col-span-4">
          {/* Hub Receipt Context */}
          <div className="rounded-xl border border-[#E8E3DC] bg-white p-5 text-xs">
            <div className="flex items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 text-sm font-semibold text-[#171717]">
                <Truck className="h-4 w-4 text-[#A83D42]" aria-hidden="true" />
                <span>Hub Receipt</span>
              </h2>
              {receipt ? (
                <span className="rounded bg-[#849B83]/20 px-2 py-0.5 font-mono text-[10px] text-[#2F4430]">
                  Logged
                </span>
              ) : (
                <span className="rounded bg-[#F8F6F2] px-2 py-0.5 font-mono text-[10px] text-[#77736F]">
                  Missing
                </span>
              )}
            </div>
            {receipt ? (
              <dl className="mt-3 space-y-2 text-[#242323]">
                <div className="flex justify-between gap-2">
                  <dt className="text-[#77736F]">Method</dt>
                  <dd className="font-mono uppercase">{receipt.receiptMethod}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-[#77736F]">Package</dt>
                  <dd>{receipt.packageCondition}</dd>
                </div>
                {receipt.courierOrCollector && (
                  <div className="flex justify-between gap-2">
                    <dt className="text-[#77736F]">Courier</dt>
                    <dd>{receipt.courierOrCollector}</dd>
                  </div>
                )}
                {receipt.trackingReference && (
                  <div className="flex justify-between gap-2">
                    <dt className="text-[#77736F]">Tracking</dt>
                    <dd className="font-mono">{receipt.trackingReference}</dd>
                  </div>
                )}
                <div className="flex justify-between gap-2">
                  <dt className="text-[#77736F]">Received</dt>
                  <dd className="font-mono text-[10.5px]">
                    {new Date(receipt.receivedAt).toLocaleString('en-BD')}
                  </dd>
                </div>
                {receipt.notes && (
                  <p className="border-t border-[#E8E3DC] pt-2 text-[11px] text-[#77736F]">
                    {receipt.notes}
                  </p>
                )}
              </dl>
            ) : (
              <p className="mt-3 text-[#77736F]">
                No hub receipt details logged yet. Record or edit receipt info in the full buyback
                dossier.
              </p>
            )}
            <Link
              href={`/admin/buybacks/${request.id}`}
              className="mt-4 inline-flex items-center gap-1 text-[11px] font-medium text-[#A83D42] hover:underline"
            >
              <span>Manage receipt &amp; status</span>
              <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
            </Link>
          </div>

          {/* Next Step: Final Offer */}
          <div className="rounded-xl border border-[#E8E3DC] bg-white p-5 text-xs">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-[#171717]">
              <DollarSign className="h-4 w-4 text-[#849B83]" aria-hidden="true" />
              <span>Next Step: Final Offer</span>
            </h2>
            {canIssueFinalOffer && inspection ? (
              <>
                <p className="mt-2 text-[#242323]">
                  Technical inspection is saved. Review ownership &amp; battery safety checks, then
                  issue the post-inspection final offer.
                </p>
                <Link
                  href={`/admin/buybacks/${request.id}#quotations`}
                  className="mt-4 inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#A83D42] px-4 py-2 font-medium text-white transition-colors hover:bg-[#8E2F34]"
                >
                  <span>Proceed to Final Offer</span>
                  <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </>
            ) : request.status === 'received' ? (
              <p className="mt-2 text-[#77736F]">
                Save the inspection form on the left to move this ticket from{' '}
                <code className="font-mono text-[#171717]">received</code> to{' '}
                <code className="font-mono text-[#171717]">inspecting</code> and unlock the Final
                Offer step.
              </p>
            ) : canIssueFinalOffer ? (
              <p className="mt-2 text-[#77736F]">
                This request is in <code className="font-mono text-[#171717]">inspecting</code>{' '}
                status. Save the bench inspection record before sending a final offer.
              </p>
            ) : (
              <p className="mt-2 text-[#77736F]">
                Final offer creation is not available from status{' '}
                <strong className="text-[#171717]">{request.status}</strong>. Use the full buyback
                dossier for payout, return, or recovery actions.
              </p>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
