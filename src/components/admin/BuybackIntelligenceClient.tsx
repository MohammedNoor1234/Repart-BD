'use client';

import { useActionState } from 'react';
import { BarChart3, Loader2, SlidersHorizontal, Wrench } from 'lucide-react';
import { StatusBanner } from '@/components/shared/StatusBanner';
import {
  saveBuybackPricingRulesAction,
  type PricingRuleActionState,
} from '@/lib/buyback/pricing-actions';
import {
  createRepairJobAction,
  updateRepairJobAction,
  type RepairActionState,
} from '@/lib/buyback/repair-actions';
import { formatBdt } from '@/lib/domain/pricing';
import type {
  BuybackEcosystemAnalytics,
  RepairJobRow,
  RepairJobsResult,
} from '@/lib/buyback/analytics';

const INITIAL_RULE_STATE: PricingRuleActionState = { status: 'idle' };
const INITIAL_REPAIR_STATE: RepairActionState = { status: 'idle' };

const REPAIR_STATUSES = [
  'intake',
  'diagnosing',
  'awaiting_parts',
  'assigned_partner',
  'in_repair',
  'qa_testing',
  'ready',
  'completed',
  'cancelled',
] as const;

interface Props {
  analytics: BuybackEcosystemAnalytics;
  repairs: RepairJobsResult;
  isAdmin: boolean;
}

export function BuybackIntelligenceClient({ analytics, repairs, isAdmin }: Props) {
  const [ruleState, ruleAction, savingRules] = useActionState(
    saveBuybackPricingRulesAction,
    INITIAL_RULE_STATE
  );
  const [createRepairState, createRepairAction, creatingRepair] = useActionState(
    createRepairJobAction,
    INITIAL_REPAIR_STATE
  );

  const r = analytics.pricingRules;
  const maxFunnel = Math.max(1, ...analytics.byStatus.map((b) => b.count));

  return (
    <div className="space-y-6">
      {analytics.errors.length > 0 && (
        <div
          role="alert"
          className="rounded-xl border border-[#A83D42]/35 bg-[#A83D42]/10 p-4 text-xs text-[#8E2F34]"
        >
          <p className="font-semibold">Some live metrics could not be loaded:</p>
          <ul className="mt-1 list-disc pl-4">
            {analytics.errors.map((err) => (
              <li key={err}>{err}</li>
            ))}
          </ul>
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <KpiBox label="Total Buybacks" value={String(analytics.totalBuybacks)} />
        <KpiBox
          label="Offer Acceptance"
          value={analytics.acceptanceRatePct !== null ? `${analytics.acceptanceRatePct}%` : '—'}
          sub={`${analytics.acceptedOffers} accepted / ${analytics.rejectedOffers} rejected`}
        />
        <KpiBox
          label="Avg Final Offer"
          value={analytics.avgFinalOfferBdt !== null ? formatBdt(analytics.avgFinalOfferBdt) : '—'}
          sub={
            analytics.avgInitialOfferBdt !== null
              ? `Initial avg: ${formatBdt(analytics.avgInitialOfferBdt)}`
              : 'No initial quotes yet'
          }
        />
        <KpiBox
          label="Partner Approval"
          value={
            analytics.partnerApprovalRatePct !== null
              ? `${analytics.partnerApprovalRatePct}%`
              : '—'
          }
          sub={`${analytics.partnerApproved} approved / ${analytics.partnerPending} pending`}
        />
      </div>

      {/* Funnel & Recovery + Partner Locations */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <div className="rounded-xl border border-[#E8E3DC] bg-white p-5">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-[#171717]">
            <BarChart3 className="h-4 w-4 text-[#A83D42]" aria-hidden="true" />
            <span>Buyback Funnel &amp; Recovery Yield</span>
          </h2>
          {analytics.byStatus.length === 0 ? (
            <p className="mt-3 text-xs text-[#77736F]">No buyback records in PostgreSQL yet.</p>
          ) : (
            <div className="mt-4 space-y-2.5 text-xs">
              {analytics.byStatus.map((row) => (
                <div key={row.status} className="space-y-1">
                  <div className="flex justify-between font-mono text-[11px]">
                    <span className="capitalize text-[#242323]">
                      {row.status.replace(/_/g, ' ')}
                    </span>
                    <span className="font-semibold text-[#171717]">{row.count}</span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-[#F8F6F2]">
                    <div
                      className="h-full rounded-full bg-[#A83D42]"
                      style={{ width: `${Math.max(4, Math.round((row.count / maxFunnel) * 100))}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="mt-5 grid grid-cols-2 gap-3 border-t border-[#E8E3DC] pt-4 text-xs">
            <div>
              <span className="font-mono text-[10px] uppercase text-[#77736F]">
                Acquisition Spend
              </span>
              <p className="font-mono text-sm font-semibold text-[#171717]">
                {formatBdt(analytics.totalAcquisitionCostBdt)}
              </p>
            </div>
            <div>
              <span className="font-mono text-[10px] uppercase text-[#77736F]">
                Recovery Yield
              </span>
              <p className="font-mono text-sm font-semibold text-[#2F4430]">
                {analytics.testedWorkingUnits} / {analytics.recoveredUnitsTotal} working
              </p>
            </div>
            <div>
              <span className="font-mono text-[10px] uppercase text-[#77736F]">
                Recovery Labor
              </span>
              <p className="font-mono text-sm text-[#171717]">
                {formatBdt(analytics.totalLaborCostBdt)}
              </p>
            </div>
            <div>
              <span className="font-mono text-[10px] uppercase text-[#77736F]">
                Promoted SKUs
              </span>
              <p className="font-mono text-sm text-[#171717]">
                {analytics.promotedToInventoryCount}
              </p>
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-[#E8E3DC] bg-white p-5">
          <h2 className="text-sm font-semibold text-[#171717]">Partner Ecosystem Coverage</h2>
          <p className="mt-1 text-xs text-[#77736F]">
            Live summary from <code className="font-mono">partner_applications</code> ({analytics.partnerTotal} total).
          </p>
          <div className="mt-4 grid grid-cols-3 gap-2.5 text-center text-xs">
            <div className="rounded-lg bg-[#849B83]/15 p-3">
              <p className="font-mono text-lg font-semibold text-[#2F4430]">
                {analytics.partnerApproved}
              </p>
              <span className="text-[10.5px] text-[#2F4430]">Approved</span>
            </div>
            <div className="rounded-lg bg-[#F8F6F2] p-3">
              <p className="font-mono text-lg font-semibold text-[#171717]">
                {analytics.partnerPending}
              </p>
              <span className="text-[10.5px] text-[#77736F]">Pending</span>
            </div>
            <div className="rounded-lg bg-[#A83D42]/10 p-3">
              <p className="font-mono text-lg font-semibold text-[#8E2F34]">
                {analytics.partnerRejected}
              </p>
              <span className="text-[10.5px] text-[#8E2F34]">Rejected</span>
            </div>
          </div>

          <div className="mt-4 space-y-2 border-t border-[#E8E3DC] pt-4 text-xs">
            <span className="block font-mono text-[10px] uppercase text-[#77736F]">
              Top Applicant Locations
            </span>
            {analytics.topPartnerLocations.length === 0 ? (
              <p className="text-[#77736F]">No partner locations logged yet.</p>
            ) : (
              analytics.topPartnerLocations.map((loc) => (
                <div key={loc.location} className="flex justify-between">
                  <span className="text-[#242323]">{loc.location}</span>
                  <span className="font-mono text-[#77736F]">{loc.count}</span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Configurable Pricing Rules */}
      <div className="space-y-3 rounded-xl border border-[#E8E3DC] bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-[#171717]">
            <SlidersHorizontal className="h-4 w-4 text-[#A83D42]" aria-hidden="true" />
            <span>Buyback Valuation Pricing Rules</span>
          </h2>
          <span className="font-mono text-[10.5px] text-[#77736F]">
            Version {r.version} · {isAdmin ? 'Admin Editable' : 'Read-Only (Admin required)'}
          </span>
        </div>

        <StatusBanner state={ruleState} size="compact" radius="lg" />

        <form action={ruleAction} className="space-y-4 text-xs">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {([
              ['smartphoneBaseBdt', 'Smartphone Base (BDT)', r.categoryBaseBdt.smartphone],
              ['laptopBaseBdt', 'Laptop Base (BDT)', r.categoryBaseBdt.laptop],
              ['tabletBaseBdt', 'Tablet Base (BDT)', r.categoryBaseBdt.tablet],
              ['desktopBaseBdt', 'Desktop Base (BDT)', r.categoryBaseBdt.desktop],
              ['monitorBaseBdt', 'Monitor Base (BDT)', r.categoryBaseBdt.monitor],
              ['gpuBaseBdt', 'GPU Base (BDT)', r.categoryBaseBdt.gpu],
              ['motherboardBaseBdt', 'Motherboard Base (BDT)', r.categoryBaseBdt.motherboard],
              ['otherBaseBdt', 'Other Base (BDT)', r.categoryBaseBdt.other],
            ] as const).map(([name, label, val]) => (
              <label key={name} className="block text-[11px] text-[#77736F]">
                {label}
                <input
                  name={name}
                  type="number"
                  step={50}
                  defaultValue={val}
                  disabled={!isAdmin}
                  className="mt-1 w-full rounded-lg border border-[#E8E3DC] bg-white px-2.5 py-1.5 font-mono text-xs text-[#171717] disabled:bg-[#F8F6F2]"
                />
              </label>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
            {(['A', 'B', 'C', 'D', 'E'] as const).map((g) => (
              <label key={g} className="block text-[11px] text-[#77736F]">
                Grade {g} Multiplier
                <input
                  name={`grade${g}`}
                  type="number"
                  step="0.01"
                  defaultValue={r.gradeMultipliers[g]}
                  disabled={!isAdmin}
                  className="mt-1 w-full rounded-lg border border-[#E8E3DC] bg-white px-2.5 py-1.5 font-mono text-xs text-[#171717] disabled:bg-[#F8F6F2]"
                />
              </label>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {([
              ['noPowerMultiplier', 'No-Power Mult.', r.noPowerMultiplier, '0.01'],
              ['screenFaultDeductionPct', 'Screen Fault %', r.screenFaultDeductionPct, '1'],
              ['batteryFaultDeductionPct', 'Battery Fault %', r.batteryFaultDeductionPct, '1'],
              ['motherboardFaultDeductionPct', 'Board Fault %', r.motherboardFaultDeductionPct, '1'],
              ['waterDamageDeductionPct', 'Water Damage %', r.waterDamageDeductionPct, '1'],
              ['missingPartsDeductionPct', 'Missing Parts %', r.missingPartsDeductionPct, '1'],
              ['spreadPct', 'Range Spread %', r.spreadPct, '1'],
              ['minOfferBdt', 'Min Offer (BDT)', r.minOfferBdt, '50'],
            ] as const).map(([name, label, val, step]) => (
              <label key={name} className="block text-[11px] text-[#77736F]">
                {label}
                <input
                  name={name}
                  type="number"
                  step={step}
                  defaultValue={val}
                  disabled={!isAdmin}
                  className="mt-1 w-full rounded-lg border border-[#E8E3DC] bg-white px-2.5 py-1.5 font-mono text-xs text-[#171717] disabled:bg-[#F8F6F2]"
                />
              </label>
            ))}
          </div>

          {isAdmin && (
            <button
              type="submit"
              disabled={savingRules}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#171717] px-4 py-2 text-xs font-medium text-[#F8F6F2] hover:bg-[#A83D42] disabled:opacity-50"
            >
              {savingRules && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              <span>Save Valuation Rules</span>
            </button>
          )}
        </form>
      </div>

      {/* Repair Jobs Assignment & Tracking */}
      <div className="space-y-4 rounded-xl border border-[#E8E3DC] bg-white p-5">
        <h2 className="flex items-center gap-2 text-sm font-semibold text-[#171717]">
          <Wrench className="h-4 w-4 text-[#849B83]" aria-hidden="true" />
          <span>Repair Request Assignment &amp; Tracking</span>
        </h2>

        {!repairs.migrationReady ? (
          <div className="rounded-lg border border-[#E8E3DC] bg-[#F8F6F2] p-4 text-xs text-[#242323]">
            <p className="font-semibold">Database extension pending</p>
            <p className="mt-1 text-[#77736F]">
              {repairs.error ||
                'Apply supabase/migrations/0009_phase12_13_extensions.sql to activate persistent repair job assignment and tracking.'}
            </p>
          </div>
        ) : (
          <>
            <StatusBanner state={createRepairState} size="compact" radius="lg" />
            <form
              action={createRepairAction}
              className="grid grid-cols-1 gap-2.5 rounded-lg bg-[#F8F6F2] p-4 text-xs sm:grid-cols-6"
            >
              <input
                name="deviceSummary"
                required
                placeholder="Device (e.g., Dell Latitude 5400) *"
                className="rounded-lg border border-[#E8E3DC] bg-white px-3 py-2 sm:col-span-2"
              />
              <input
                name="contactName"
                required
                placeholder="Customer name *"
                className="rounded-lg border border-[#E8E3DC] bg-white px-3 py-2"
              />
              <input
                name="contactPhone"
                required
                placeholder="013–019XXXXXXXX *"
                className="rounded-lg border border-[#E8E3DC] bg-white px-3 py-2 font-mono"
              />
              <input
                name="estimatedCostBdt"
                type="number"
                min={0}
                placeholder="Est. BDT"
                className="rounded-lg border border-[#E8E3DC] bg-white px-3 py-2 font-mono"
              />
              <select
                name="partnerApplicationId"
                className="rounded-lg border border-[#E8E3DC] bg-white px-3 py-2"
              >
                <option value="">In-house tech</option>
                {repairs.approvedPartners.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.businessName} ({p.location})
                  </option>
                ))}
              </select>
              <input
                name="issueDescription"
                required
                placeholder="Fault / repair scope *"
                className="rounded-lg border border-[#E8E3DC] bg-white px-3 py-2 sm:col-span-4"
              />
              <button
                type="submit"
                disabled={creatingRepair}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#171717] px-3 py-2 font-medium text-[#F8F6F2] hover:bg-[#A83D42] sm:col-span-2"
              >
                {creatingRepair && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                <span>Log Repair Job</span>
              </button>
            </form>

            {repairs.rows.length === 0 ? (
              <p className="text-xs text-[#77736F]">No repair jobs logged yet.</p>
            ) : (
              <div className="space-y-2.5">
                {repairs.rows.map((job) => (
                  <RepairJobItem
                    key={job.id}
                    job={job}
                    approvedPartners={repairs.approvedPartners}
                  />
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

function RepairJobItem({
  job,
  approvedPartners,
}: {
  job: RepairJobRow;
  approvedPartners: RepairJobsResult['approvedPartners'];
}) {
  const [state, action, pending] = useActionState(updateRepairJobAction, INITIAL_REPAIR_STATE);

  return (
    <form
      action={action}
      className="space-y-2 rounded-lg border border-[#E8E3DC] bg-white p-3.5 text-xs"
    >
      <input type="hidden" name="jobId" value={job.id} />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <span className="font-mono font-semibold text-[#A83D42]">{job.referenceCode}</span>{' '}
          <strong className="text-[#171717]">{job.deviceSummary}</strong>
          <p className="text-[11px] text-[#77736F]">
            {job.contactName} ({job.contactPhone}) — {job.issueDescription}
          </p>
        </div>
        <span className="font-mono text-[10.5px] text-[#77736F]">
          Est: {job.estimatedCostBdt !== null ? formatBdt(job.estimatedCostBdt) : '—'}
        </span>
      </div>
      <StatusBanner state={state} size="compact" radius="lg" />
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-5">
        <select
          name="status"
          defaultValue={job.status}
          className="rounded-lg border border-[#E8E3DC] bg-white px-2.5 py-1.5 text-xs"
        >
          {REPAIR_STATUSES.map((s) => (
            <option key={s} value={s}>
              {s.replace(/_/g, ' ')}
            </option>
          ))}
        </select>
        <select
          name="partnerApplicationId"
          defaultValue={job.partnerApplicationId ?? ''}
          className="rounded-lg border border-[#E8E3DC] bg-white px-2.5 py-1.5 text-xs"
        >
          <option value="">In-house tech</option>
          {approvedPartners.map((p) => (
            <option key={p.id} value={p.id}>
              {p.businessName}
            </option>
          ))}
        </select>
        <input
          name="finalCostBdt"
          type="number"
          min={0}
          defaultValue={job.finalCostBdt ?? ''}
          placeholder="Final BDT"
          className="rounded-lg border border-[#E8E3DC] px-2.5 py-1.5 font-mono text-xs"
        />
        <input
          name="diagnosisNotes"
          defaultValue={job.diagnosisNotes}
          placeholder="Diagnosis notes"
          className="rounded-lg border border-[#E8E3DC] px-2.5 py-1.5 text-xs"
        />
        <button
          type="submit"
          disabled={pending}
          className="rounded-lg bg-[#171717] px-3 py-1.5 font-medium text-[#F8F6F2] hover:bg-[#A83D42]"
        >
          {pending ? 'Saving...' : 'Save Job'}
        </button>
      </div>
    </form>
  );
}

function KpiBox({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="rounded-xl border border-[#E8E3DC] bg-white p-4">
      <span className="font-mono text-[10px] uppercase tracking-[0.06em] text-[#77736F]">
        {label}
      </span>
      <p className="mt-1 font-mono text-xl font-semibold text-[#171717]">{value}</p>
      {sub && <p className="mt-0.5 text-[10.5px] text-[#77736F]">{sub}</p>}
    </div>
  );
}
