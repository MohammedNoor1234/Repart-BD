import type { Metadata } from 'next';
import Link from 'next/link';
import {
  AlertCircle,
  ArrowRight,
  ClipboardCheck,
  Search,
  ShieldAlert,
  Wrench,
} from 'lucide-react';
import { AdminPageHeader } from '@/components/admin/AdminPageHeader';
import { InspectionQueueTable } from '@/components/admin/InspectionQueueTable';
import { requireStaffUser } from '@/lib/auth/session';
import {
  buildInspectionsUrl,
  hasActiveInspectionFilters,
  type InspectionStageFilter,
} from '@/lib/buyback/inspections';
import { getAdminInspections } from '@/lib/buyback/queries';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Inspections Workspace | Admin',
  description: 'Dedicated bench queue for received and inspecting buyback devices.',
};

interface Props {
  searchParams: Promise<{
    q?: string;
    stage?: string;
    category?: string;
    method?: string;
    sort?: string;
  }>;
}

const STAGE_TABS: { key: InspectionStageFilter; label: string }[] = [
  { key: 'all', label: 'All Active' },
  { key: 'received', label: 'Awaiting Inspection' },
  { key: 'inspecting', label: 'Inspecting' },
  { key: 'ready', label: 'Ready for Offer' },
  { key: 'flagged', label: 'Safety / Ownership Flags' },
];

export default async function AdminInspectionsPage({ searchParams }: Props) {
  await requireStaffUser('/admin/inspections');
  const params = await searchParams;
  const data = await getAdminInspections(params);
  const { summary, filters, categories, rows, awaitingRows, inspectingRows } = data;
  const hasFilters = hasActiveInspectionFilters(filters);

  if (!data.configured) {
    return (
      <div className="space-y-5">
        <AdminPageHeader
          eyebrow="Recovery Bench"
          title="Inspections Workspace"
          subtitle="Supabase environment variables are missing. No inspection records are simulated."
        />
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-[#C65B60]/40 bg-white p-5 text-xs text-[#8E2F34]"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <p>
            Configure <code className="font-mono">.env.local</code> with your Supabase project keys
            to load live <code className="font-mono">received</code> and{' '}
            <code className="font-mono">inspecting</code> buyback queues.
          </p>
        </div>
      </div>
    );
  }

  const metricCards: {
    label: string;
    value: number;
    hint: string;
    stage: InspectionStageFilter;
    tone: 'red' | 'neutral' | 'sage' | 'alert';
    icon: typeof ClipboardCheck;
  }[] = [
    {
      label: 'Awaiting Inspection',
      value: summary.awaitingInspection,
      hint: 'Received at hub, not started',
      stage: 'received',
      tone: summary.awaitingInspection > 0 ? 'red' : 'neutral',
      icon: ClipboardCheck,
    },
    {
      label: 'Currently Inspecting',
      value: summary.currentlyInspecting,
      hint: 'Active on recovery bench',
      stage: 'inspecting',
      tone: 'neutral',
      icon: Wrench,
    },
    {
      label: 'Ready for Final Offer',
      value: summary.readyForFinalOffer,
      hint: 'Inspecting with saved log',
      stage: 'ready',
      tone: summary.readyForFinalOffer > 0 ? 'sage' : 'neutral',
      icon: ClipboardCheck,
    },
    {
      label: 'Flagged Checks',
      value: summary.flaggedCount,
      hint: 'Unverified owner or battery risk',
      stage: 'flagged',
      tone: summary.flaggedCount > 0 ? 'alert' : 'neutral',
      icon: ShieldAlert,
    },
  ];

  const tabCount = (key: InspectionStageFilter): number => {
    if (key === 'all') return summary.totalActive;
    if (key === 'received') return summary.awaitingInspection;
    if (key === 'inspecting') return summary.currentlyInspecting;
    if (key === 'ready') return summary.readyForFinalOffer;
    return summary.flaggedCount;
  };

  const singleStageMeta = (): {
    title: string;
    subtitle: string;
    badgeLabel: string;
    badgeTone: 'red' | 'sage' | 'neutral';
    emptyTitle: string;
    emptyDescription: string;
  } => {
    switch (filters.stage) {
      case 'received':
        return {
          title: 'Awaiting Inspection Queue',
          subtitle: 'Devices physically received at the Dhaka hub waiting for bench triage.',
          badgeLabel: 'status: received',
          badgeTone: 'red',
          emptyTitle: 'No devices awaiting inspection',
          emptyDescription: hasFilters
            ? 'No received devices match your current search or filters.'
            : 'Every received device has already moved into bench inspection.',
        };
      case 'inspecting':
        return {
          title: 'Currently Inspecting',
          subtitle: 'Devices actively undergoing restricted diagnostics and safety verification.',
          badgeLabel: 'status: inspecting',
          badgeTone: 'sage',
          emptyTitle: 'No devices currently on the bench',
          emptyDescription: hasFilters
            ? 'No inspecting devices match your current search or filters.'
            : 'Start an inspection from the Awaiting Inspection queue to begin logging diagnostics.',
        };
      case 'ready':
        return {
          title: 'Ready for Final Offer',
          subtitle: 'Active inspections with a saved technical log ready for post-inspection pricing.',
          badgeLabel: 'log saved',
          badgeTone: 'sage',
          emptyTitle: 'No inspections ready for final offer',
          emptyDescription:
            'Save a technical inspection record on an active device before issuing a final offer.',
        };
      default:
        return {
          title: 'Safety & Ownership Flags',
          subtitle:
            'Devices with ownership verification pending or lithium battery safety unchecked.',
          badgeLabel: 'attention required',
          badgeTone: 'red',
          emptyTitle: 'No flagged devices',
          emptyDescription:
            'All currently inspected devices have ownership verified and battery safety checked.',
        };
    }
  };

  return (
    <div className="space-y-5">
      <AdminPageHeader
        eyebrow="Recovery Bench"
        title="Inspections Workspace"
        subtitle="Dedicated queue for devices received at the Dhaka hub and currently undergoing staff-only bench diagnostics."
        count={rows.length}
        countLabel="device"
        actions={
          <Link
            href="/admin/buybacks"
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#E8E3DC] bg-white px-3 py-1.5 text-xs font-medium text-[#171717] transition-colors hover:border-[#A83D42] hover:text-[#A83D42]"
          >
            <span>All Buybacks</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        }
      />

      {data.error && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#A83D42]/40 bg-[#A83D42]/[0.06] px-4 py-3 text-xs text-[#8E2F34]"
        >
          <span className="inline-flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Failed to load inspection data: {data.error}</span>
          </span>
          <Link
            href="/admin/inspections"
            className="rounded-lg border border-[#A83D42]/40 bg-white px-2.5 py-1 font-medium text-[#8E2F34] hover:bg-[#A83D42] hover:text-white"
          >
            Retry
          </Link>
        </div>
      )}

      {/* Bench Summary Metrics */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {metricCards.map((card) => {
          const Icon = card.icon;
          const isSelected = filters.stage === card.stage;
          const borderClass = isSelected
            ? 'border-[#171717] ring-1 ring-[#171717]/15'
            : card.tone === 'red' || card.tone === 'alert'
              ? 'border-[#A83D42]/40 hover:border-[#A83D42]'
              : card.tone === 'sage'
                ? 'border-[#849B83]/50 hover:border-[#2F4430]'
                : 'border-[#E8E3DC] hover:border-[#171717]/35';

          const valueColor =
            card.tone === 'red' || card.tone === 'alert'
              ? 'text-[#8E2F34]'
              : card.tone === 'sage'
                ? 'text-[#2F4430]'
                : 'text-[#171717]';

          return (
            <Link
              key={card.label}
              href={buildInspectionsUrl(filters, { stage: isSelected ? 'all' : card.stage })}
              className={`rounded-xl border bg-white p-4 transition-colors ${borderClass}`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[10px] uppercase tracking-[0.06em] text-[#77736F]">
                  {card.label}
                </span>
                <Icon className="h-3.5 w-3.5 text-[#77736F]" aria-hidden="true" />
              </div>
              <span className={`mt-2 block font-mono text-3xl font-semibold ${valueColor}`}>
                {card.value}
              </span>
              <span className="mt-1 block text-[11px] text-[#77736F]">{card.hint}</span>
            </Link>
          );
        })}
      </div>

      {/* Stage Filter Tabs */}
      <div className="flex flex-wrap gap-1.5" role="navigation" aria-label="Inspection stages">
        {STAGE_TABS.map((tab) => {
          const active = filters.stage === tab.key;
          return (
            <Link
              key={tab.key}
              href={buildInspectionsUrl(filters, { stage: tab.key })}
              aria-current={active ? 'page' : undefined}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-medium transition-colors ${
                active
                  ? 'border-[#171717] bg-[#171717] text-[#F8F6F2]'
                  : 'border-[#E8E3DC] bg-white text-[#77736F] hover:border-[#A83D42] hover:text-[#171717]'
              }`}
            >
              <span>{tab.label}</span>
              <span
                className={`rounded-full px-1.5 py-0.5 font-mono text-[9.5px] ${
                  active ? 'bg-white/20 text-white' : 'bg-[#F8F6F2] text-[#77736F]'
                }`}
              >
                {tabCount(tab.key)}
              </span>
            </Link>
          );
        })}
      </div>

      {/* Search, Category, Receipt Method & Sort Bar */}
      <form
        method="GET"
        action="/admin/inspections"
        className="grid grid-cols-1 gap-2.5 rounded-xl border border-[#E8E3DC] bg-white p-3.5 md:grid-cols-12"
      >
        {filters.stage !== 'all' && (
          <input type="hidden" name="stage" value={filters.stage} />
        )}
        <div className="relative md:col-span-4">
          <Search
            className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-[#77736F]"
            aria-hidden="true"
          />
          <input
            type="search"
            name="q"
            defaultValue={filters.q}
            placeholder="RPB ref, brand, model, phone, tracking..."
            aria-label="Search inspection queue"
            className="w-full rounded-lg border border-[#E8E3DC] bg-[#F8F6F2]/40 py-2 pr-3 pl-9 text-xs text-[#171717] focus:border-[#A83D42] focus:bg-white focus:outline-none"
          />
        </div>
        <div className="md:col-span-2">
          <select
            name="category"
            defaultValue={filters.category}
            aria-label="Filter by device category"
            className="w-full rounded-lg border border-[#E8E3DC] bg-white px-3 py-2 text-xs text-[#171717]"
          >
            <option value="">All Categories</option>
            {categories.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.name}
              </option>
            ))}
          </select>
        </div>
        <div className="md:col-span-2">
          <select
            name="method"
            defaultValue={filters.method}
            aria-label="Filter by receipt method"
            className="w-full rounded-lg border border-[#E8E3DC] bg-white px-3 py-2 text-xs text-[#171717]"
          >
            <option value="">All Methods</option>
            <option value="pickup">Pickup</option>
            <option value="dropoff">Drop-off</option>
            <option value="courier">Courier</option>
          </select>
        </div>
        <div className="md:col-span-2">
          <select
            name="sort"
            defaultValue={filters.sort}
            aria-label="Sort inspection queue"
            className="w-full rounded-lg border border-[#E8E3DC] bg-white px-3 py-2 text-xs text-[#171717]"
          >
            <option value="oldest">Oldest First (FIFO)</option>
            <option value="newest">Newest First</option>
          </select>
        </div>
        <div className="flex gap-1.5 md:col-span-2">
          <button
            type="submit"
            className="flex-1 rounded-lg bg-[#171717] px-3 py-2 text-xs font-medium text-[#F8F6F2] transition-colors hover:bg-[#A83D42]"
          >
            Apply
          </button>
          {hasFilters && (
            <Link
              href="/admin/inspections"
              className="rounded-lg border border-[#E8E3DC] px-2.5 py-2 text-xs text-[#77736F] hover:text-[#171717]"
            >
              Reset
            </Link>
          )}
        </div>
      </form>

      {/* Dual Operational Queues when viewing All Active, or Single Filtered Queue */}
      {!data.error && filters.stage === 'all' ? (
        <div className="space-y-5">
          <InspectionQueueTable
            title="Awaiting Inspection"
            subtitle="Received at the Dhaka hub and waiting for initial bench diagnostics."
            badgeLabel="received"
            badgeTone="red"
            rows={awaitingRows}
            emptyTitle={
              hasFilters ? 'No awaiting devices match filters' : 'Awaiting queue is clear'
            }
            emptyDescription={
              hasFilters
                ? 'Try clearing your search, category, or method filters.'
                : 'When staff record a device receipt on Buybacks, it will automatically appear here.'
            }
            resetHref={hasFilters ? '/admin/inspections' : undefined}
          />

          <InspectionQueueTable
            title="Currently Inspecting"
            subtitle="Active devices on the recovery bench with ownership and battery safety checks."
            badgeLabel="inspecting"
            badgeTone="sage"
            rows={inspectingRows}
            emptyTitle={
              hasFilters ? 'No inspecting devices match filters' : 'No devices on the bench'
            }
            emptyDescription={
              hasFilters
                ? 'Try clearing your search, category, or method filters.'
                : 'Open any received device above and save an inspection record to move it here.'
            }
            resetHref={hasFilters ? '/admin/inspections' : undefined}
          />
        </div>
      ) : !data.error ? (
        <InspectionQueueTable
          {...singleStageMeta()}
          rows={rows}
          resetHref={hasFilters ? '/admin/inspections' : undefined}
        />
      ) : null}

      {/* Bench Pipeline Reference Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E8E3DC] bg-white px-4 py-3 text-[11px] text-[#77736F]">
        <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.06em]">
          <span className="rounded-full bg-[#A83D42]/10 px-2.5 py-0.5 text-[#8E2F34]">
            1. Received
          </span>
          <ArrowRight className="h-3 w-3" aria-hidden="true" />
          <span className="rounded-full bg-[#849B83]/20 px-2.5 py-0.5 text-[#2F4430]">
            2. Inspecting (Restricted Log)
          </span>
          <ArrowRight className="h-3 w-3" aria-hidden="true" />
          <span className="rounded-full bg-[#F8F6F2] px-2.5 py-0.5 text-[#242323]">
            3. Final Offer (Buybacks)
          </span>
          <ArrowRight className="h-3 w-3" aria-hidden="true" />
          <span className="rounded-full bg-[#F8F6F2] px-2.5 py-0.5 text-[#242323]">
            4. Paid → Recovery
          </span>
        </div>
        <span>IMEI/serial values are never exposed publicly or in queue tables.</span>
      </div>
    </div>
  );
}
