'use client';

import { useActionState, useState } from 'react';
import Link from 'next/link';
import {
  ChevronLeft,
  ChevronRight,
  FileText,
  HelpCircle,
  Loader2,
  Megaphone,
  Plus,
  Search,
  Settings,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { AdminAnnouncementsEditor } from '@/components/admin/AdminAnnouncementsEditor';
import { StatusBanner } from '@/components/shared/StatusBanner';
import {
  createFaqAction,
  deleteFaqAction,
  updateBrandSettingsAction,
  updateContentPageAction,
  updateFaqAction,
  updateShippingRulesAction,
  type CmsActionState,
} from '@/lib/cms/actions';
import type {
  AdminCmsData,
  CmsContentPageRow,
  CmsFaqRow,
} from '@/lib/cms/queries';

type CmsTab = 'faqs' | 'pages' | 'announcements' | 'settings' | 'audit';
const VALID_TABS: ReadonlySet<CmsTab> = new Set([
  'faqs',
  'pages',
  'announcements',
  'settings',
  'audit',
]);
const INITIAL_STATE: CmsActionState = { status: 'idle' };

const TABS: { key: CmsTab; label: string; icon: typeof HelpCircle }[] = [
  { key: 'faqs', label: 'FAQs', icon: HelpCircle },
  { key: 'pages', label: 'Content Pages', icon: FileText },
  { key: 'announcements', label: 'Announcements', icon: Megaphone },
  { key: 'settings', label: 'Site Settings', icon: Settings },
  { key: 'audit', label: 'Audit Logs', icon: ShieldCheck },
];

const AUDIT_ENTITY_OPTIONS = [
  '',
  'buyback_request',
  'order',
  'refund',
  'partner_application',
  'product',
  'contact_message',
  'part_request',
  'faq',
  'content_page',
  'site_settings',
];

export function AdminCmsClient({
  data,
  initialTab,
}: {
  data: AdminCmsData;
  initialTab?: string;
}) {
  const normalizedInit = (initialTab ?? '').trim().toLowerCase() as CmsTab;
  const [activeTab, setActiveTabState] = useState<CmsTab>(
    VALID_TABS.has(normalizedInit) ? normalizedInit : 'faqs'
  );
  const [showNewFaq, setShowNewFaq] = useState(false);

  function setActiveTab(tab: CmsTab) {
    setActiveTabState(tab);
    if (typeof window !== 'undefined') {
      const qs = new URLSearchParams(window.location.search);
      if (tab === 'faqs') qs.delete('tab');
      else qs.set('tab', tab);
      const q = qs.toString();
      window.history.replaceState(null, '', q ? `/admin/cms?${q}` : '/admin/cms');
    }
  }

  const totalAuditPages =
    data.auditTotal !== null ? Math.max(1, Math.ceil(data.auditTotal / data.auditPageSize)) : 1;

  function auditPageHref(pageNum: number): string {
    const qs = new URLSearchParams({ tab: 'audit', page: String(pageNum) });
    if (data.auditFilters.q) qs.set('q', data.auditFilters.q);
    if (data.auditFilters.entityType) qs.set('entityType', data.auditFilters.entityType);
    if (data.auditFilters.action) qs.set('action', data.auditFilters.action);
    return `/admin/cms?${qs.toString()}`;
  }

  return (
    <div className="space-y-5">
      {/* Tab Bar matching /dashboard pill tabs */}
      <div
        role="tablist"
        aria-label="CMS and audit sections"
        className="flex gap-1.5 overflow-x-auto border-b border-[#E8E3DC] pb-2.5"
      >
        {TABS.map((t) => {
          const Icon = t.icon;
          const active = activeTab === t.key;
          return (
            <button
              key={t.key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTab(t.key)}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-medium transition-colors ${
                active
                  ? 'bg-[#171717] text-[#F8F6F2]'
                  : 'text-[#77736F] hover:bg-white hover:text-[#171717]'
              }`}
            >
              <Icon className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* 1. FAQs CRUD */}
      {activeTab === 'faqs' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-[#77736F]">
              Published FAQs render live on <code className="font-mono">/</code> and{' '}
              <code className="font-mono">/faq</code>.
            </p>
            <button
              type="button"
              onClick={() => setShowNewFaq((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#A83D42] px-4 py-2 text-xs font-medium text-white hover:bg-[#8E2F34]"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{showNewFaq ? 'Cancel' : 'Add FAQ'}</span>
            </button>
          </div>

          {showNewFaq && <NewFaqForm onDone={() => setShowNewFaq(false)} />}

          {data.faqs.length === 0 ? (
            <div className="rounded-2xl border border-[#E8E3DC] bg-white p-8 text-center text-xs text-[#77736F]">
              No FAQs stored yet. Add one above to publish it on the storefront.
            </div>
          ) : (
            <div className="space-y-3">
              {data.faqs.map((faq) => (
                <FaqEditorCard key={faq.id} faq={faq} />
              ))}
            </div>
          )}
        </div>
      )}

      {/* 2b. Customer Announcements (stored inside site_settings) */}
      {activeTab === 'announcements' && (
        <AdminAnnouncementsEditor initialItems={data.announcements} />
      )}

      {/* 2. Content Pages (Safe plain-text rendering — no dangerouslySetInnerHTML) */}
      {activeTab === 'pages' && (
        <div className="space-y-4">
          <p className="text-xs text-[#77736F]">
            Edit existing <code className="font-mono">content_pages</code> records safely. Previews
            render strictly as escaped plain text (raw HTML injection is disabled). Public policy
            routes (<code className="font-mono">/about</code>,{' '}
            <code className="font-mono">/how-it-works</code>, and legal pages) currently remain
            static editorial templates until wired to render these records.
          </p>
          {data.pages.length === 0 ? (
            <div className="rounded-2xl border border-[#E8E3DC] bg-white p-8 text-center text-xs text-[#77736F]">
              No content pages found in <code className="font-mono">public.content_pages</code>.
            </div>
          ) : (
            data.pages.map((page) => <ContentPageEditorCard key={page.slug} page={page} />)
          )}
        </div>
      )}

      {/* 3. Site Settings (Brand + Shipping Rules) */}
      {activeTab === 'settings' && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <BrandSettingsForm brand={data.brand} />
          <ShippingRulesForm shipping={data.shipping} />
        </div>
      )}

      {/* 4. Audit Logs (Read-only, searchable, filterable, paginated, redacted) */}
      {activeTab === 'audit' && (
        <div className="space-y-4">
          <form
            method="GET"
            action="/admin/cms"
            className="grid grid-cols-1 gap-2.5 rounded-2xl border border-[#E8E3DC] bg-white p-3.5 md:grid-cols-12"
          >
            <input type="hidden" name="tab" value="audit" />
            <div className="relative md:col-span-4">
              <Search
                className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-[#77736F]"
                aria-hidden="true"
              />
              <input
                type="search"
                name="q"
                defaultValue={data.auditFilters.q}
                placeholder="Search action, entity type, or ID..."
                aria-label="Search audit logs"
                className="w-full rounded-xl border border-[#E8E3DC] bg-[#F8F6F2]/40 py-2 pr-3 pl-9 text-xs text-[#171717] focus:border-[#A83D42] focus:bg-white focus:outline-none"
              />
            </div>
            <div className="md:col-span-3">
              <select
                name="entityType"
                defaultValue={data.auditFilters.entityType}
                aria-label="Filter audit logs by entity type"
                className="w-full rounded-xl border border-[#E8E3DC] bg-white px-3 py-2 text-xs text-[#171717]"
              >
                <option value="">All Entities</option>
                {AUDIT_ENTITY_OPTIONS.filter(Boolean).map((et) => (
                  <option key={et} value={et}>
                    {et}
                  </option>
                ))}
              </select>
            </div>
            <div className="md:col-span-3">
              <input
                type="text"
                name="action"
                defaultValue={data.auditFilters.action}
                placeholder="Action contains..."
                aria-label="Filter audit logs by action"
                className="w-full rounded-xl border border-[#E8E3DC] px-3 py-2 text-xs text-[#171717] focus:border-[#A83D42] focus:outline-none"
              />
            </div>
            <div className="flex gap-1.5 md:col-span-2">
              <button
                type="submit"
                className="flex-1 rounded-full bg-[#171717] px-3 py-2 text-xs font-medium text-[#F8F6F2] hover:bg-[#A83D42]"
              >
                Filter
              </button>
              <Link
                href="/admin/cms?tab=audit"
                className="rounded-full border border-[#E8E3DC] px-3 py-2 text-xs text-[#77736F] hover:text-[#171717]"
              >
                Reset
              </Link>
            </div>
          </form>

          <div className="overflow-hidden rounded-2xl border border-[#E8E3DC] bg-white">
            {data.auditLogs.length === 0 ? (
              <div className="p-8 text-center text-xs text-[#77736F]">
                No audit log entries match your filters.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[780px] text-left text-xs">
                  <thead className="border-b border-[#E8E3DC] bg-[#F8F6F2] font-mono text-[10px] uppercase tracking-[0.06em] text-[#77736F]">
                    <tr>
                      <th className="px-4 py-2.5">Timestamp</th>
                      <th className="px-4 py-2.5">Action</th>
                      <th className="px-4 py-2.5">Entity</th>
                      <th className="px-4 py-2.5">Changes (Redacted)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E8E3DC]">
                    {data.auditLogs.map((log) => (
                      <tr key={log.id} className="align-top hover:bg-[#F8F6F2]/40">
                        <td className="px-4 py-3 font-mono text-[10.5px] whitespace-nowrap text-[#77736F]">
                          {new Date(log.createdAt).toLocaleString('en-BD')}
                        </td>
                        <td className="px-4 py-3">
                          <span className="rounded-full bg-[#F8F6F2] px-2 py-0.5 font-mono text-[10.5px] font-medium text-[#171717]">
                            {log.action}
                          </span>
                          {log.actorId && (
                            <p className="mt-1 font-mono text-[9.5px] text-[#77736F]">
                              Actor: {log.actorId.slice(0, 8)}…
                            </p>
                          )}
                        </td>
                        <td className="px-4 py-3 font-mono text-[10.5px] text-[#242323]">
                          <p>{log.entityType}</p>
                          <p className="text-[#77736F]">{log.entityId}</p>
                        </td>
                        <td className="px-4 py-3 font-mono text-[10px] text-[#77736F]">
                          {log.newValues ? (
                            <pre className="max-w-md overflow-x-auto whitespace-pre-wrap rounded-lg bg-[#F8F6F2] p-2 text-[#242323]">
                              {JSON.stringify(log.newValues, null, 2)}
                            </pre>
                          ) : (
                            <span>—</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="flex items-center justify-between text-xs text-[#77736F]">
            <span className="font-mono text-[10.5px]">
              Page {data.auditPage} of {totalAuditPages}
              {data.auditTotal !== null ? ` (${data.auditTotal} entries)` : ''}
            </span>
            <div className="flex gap-2">
              {data.auditPage > 1 && (
                <Link
                  href={auditPageHref(data.auditPage - 1)}
                  className="inline-flex items-center gap-1 rounded-full border border-[#E8E3DC] bg-white px-3 py-1.5 hover:border-[#171717] hover:text-[#171717]"
                >
                  <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Prev</span>
                </Link>
              )}
              {data.auditPage < totalAuditPages && (
                <Link
                  href={auditPageHref(data.auditPage + 1)}
                  className="inline-flex items-center gap-1 rounded-full border border-[#E8E3DC] bg-white px-3 py-1.5 hover:border-[#171717] hover:text-[#171717]"
                >
                  <span>Next</span>
                  <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function NewFaqForm({ onDone }: { onDone: () => void }) {
  const [state, action, pending] = useActionState(createFaqAction, INITIAL_STATE);

  return (
    <form
      action={action}
      className="space-y-3 rounded-2xl border border-[#A83D42]/35 bg-white p-5"
    >
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-[#171717]">New FAQ Entry</h3>
        <button type="button" onClick={onDone} className="text-xs text-[#77736F] hover:text-[#171717]">
          Close
        </button>
      </div>
      <StatusBanner state={state} size="compact" radius="lg" />
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
        <input
          name="category"
          required
          defaultValue="General"
          placeholder="Category"
          aria-label="New FAQ category"
          className="rounded-xl border border-[#E8E3DC] px-3 py-2 text-xs sm:col-span-2"
        />
        <input
          name="sortOrder"
          type="number"
          min={0}
          defaultValue={10}
          aria-label="New FAQ sort order"
          className="rounded-xl border border-[#E8E3DC] px-3 py-2 font-mono text-xs"
        />
        <label className="inline-flex items-center gap-2 text-xs text-[#242323]">
          <input type="checkbox" name="isPublished" defaultChecked className="accent-[#849B83]" />
          <span>Published</span>
        </label>
      </div>
      <input
        name="question"
        required
        placeholder="Question *"
        aria-label="New FAQ question"
        className="w-full rounded-xl border border-[#E8E3DC] px-3 py-2 text-xs"
      />
      <textarea
        name="answer"
        rows={3}
        required
        placeholder="Answer *"
        aria-label="New FAQ answer"
        className="w-full rounded-xl border border-[#E8E3DC] px-3 py-2 text-xs"
      />
      <button
        type="submit"
        disabled={pending}
        className="inline-flex items-center gap-1.5 rounded-full bg-[#171717] px-5 py-2 text-xs font-medium text-[#F8F6F2] hover:bg-[#A83D42]"
      >
        {pending && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
        <span>Create FAQ</span>
      </button>
    </form>
  );
}

function FaqEditorCard({ faq }: { faq: CmsFaqRow }) {
  const [updState, updAction, updPending] = useActionState(updateFaqAction, INITIAL_STATE);
  const [delState, delAction, delPending] = useActionState(deleteFaqAction, INITIAL_STATE);

  return (
    <div className="space-y-3 rounded-2xl border border-[#E8E3DC] bg-white p-5">
      <StatusBanner state={updState} size="compact" radius="lg" />
      <StatusBanner state={delState} size="compact" radius="lg" />
      <form action={updAction} className="space-y-3">
        <input type="hidden" name="id" value={faq.id} />
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
          <input
            name="category"
            required
            defaultValue={faq.category}
            aria-label={`Category for FAQ ${faq.question}`}
            className="rounded-xl border border-[#E8E3DC] px-3 py-1.5 text-xs sm:col-span-5"
          />
          <input
            name="sortOrder"
            type="number"
            min={0}
            defaultValue={faq.sortOrder}
            aria-label={`Sort order for FAQ ${faq.question}`}
            className="rounded-xl border border-[#E8E3DC] px-3 py-1.5 font-mono text-xs sm:col-span-2"
          />
          <label className="inline-flex items-center gap-2 text-xs text-[#242323] sm:col-span-3">
            <input
              type="checkbox"
              name="isPublished"
              defaultChecked={faq.isPublished}
              className="accent-[#849B83]"
            />
            <span>{faq.isPublished ? 'Published' : 'Draft'}</span>
          </label>
          <span className="self-center text-right font-mono text-[10px] text-[#77736F] sm:col-span-2">
            #{faq.sortOrder}
          </span>
        </div>
        <input
          name="question"
          required
          defaultValue={faq.question}
          aria-label="FAQ question"
          className="w-full rounded-xl border border-[#E8E3DC] px-3 py-2 text-xs font-medium text-[#171717]"
        />
        <textarea
          name="answer"
          rows={2}
          required
          defaultValue={faq.answer}
          aria-label="FAQ answer"
          className="w-full rounded-xl border border-[#E8E3DC] px-3 py-2 text-xs text-[#242323]"
        />
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="submit"
            disabled={updPending}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#171717] px-4 py-1.5 text-xs font-medium text-[#F8F6F2] hover:bg-[#A83D42]"
          >
            {updPending && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
            <span>Save FAQ</span>
          </button>
        </div>
      </form>
      <form action={delAction} className="flex justify-end border-t border-[#E8E3DC] pt-2.5">
        <input type="hidden" name="id" value={faq.id} />
        <button
          type="submit"
          disabled={delPending}
          className="inline-flex items-center gap-1 rounded-full border border-[#E8E3DC] px-3 py-1 text-[11px] text-[#8E2F34] hover:border-[#A83D42] hover:bg-[#A83D42]/[0.05]"
        >
          <Trash2 className="h-3 w-3" aria-hidden="true" />
          <span>Delete</span>
        </button>
      </form>
    </div>
  );
}

function ContentPageEditorCard({ page }: { page: CmsContentPageRow }) {
  const [state, action, pending] = useActionState(updateContentPageAction, INITIAL_STATE);
  const [previewOpen, setPreviewOpen] = useState(false);

  return (
    <form action={action} className="space-y-3 rounded-2xl border border-[#E8E3DC] bg-white p-5">
      <input type="hidden" name="slug" value={page.slug} />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <span className="font-mono text-[10.5px] uppercase tracking-[0.08em] text-[#A83D42]">
            /{page.slug}
          </span>
          <h3 className="text-sm font-semibold text-[#171717]">{page.title}</h3>
        </div>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setPreviewOpen((v) => !v)}
            className="text-xs font-medium text-[#77736F] hover:text-[#171717]"
          >
            {previewOpen ? 'Hide Preview' : 'Safe Text Preview'}
          </button>
          <label className="inline-flex items-center gap-1.5 text-xs text-[#242323]">
            <input
              type="checkbox"
              name="isPublished"
              defaultChecked={page.isPublished}
              className="accent-[#849B83]"
            />
            <span>Published</span>
          </label>
        </div>
      </div>

      <StatusBanner state={state} size="compact" radius="lg" />

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <input
          name="title"
          required
          defaultValue={page.title}
          aria-label={`Title for ${page.slug}`}
          className="rounded-xl border border-[#E8E3DC] px-3 py-2 text-xs"
        />
        <input
          name="subtitle"
          defaultValue={page.subtitle}
          placeholder="Subtitle"
          aria-label={`Subtitle for ${page.slug}`}
          className="rounded-xl border border-[#E8E3DC] px-3 py-2 text-xs"
        />
        <input
          name="seoTitle"
          defaultValue={page.seoTitle}
          placeholder="SEO title"
          aria-label={`SEO title for ${page.slug}`}
          className="rounded-xl border border-[#E8E3DC] px-3 py-2 text-xs"
        />
        <input
          name="seoDescription"
          defaultValue={page.seoDescription}
          placeholder="SEO description"
          aria-label={`SEO description for ${page.slug}`}
          className="rounded-xl border border-[#E8E3DC] px-3 py-2 text-xs"
        />
      </div>

      <textarea
        name="bodyMarkdown"
        rows={5}
        required
        defaultValue={page.bodyMarkdown}
        aria-label={`Body text for ${page.slug}`}
        className="w-full rounded-xl border border-[#E8E3DC] px-3 py-2 font-mono text-xs text-[#242323]"
      />

      {previewOpen && (
        <div className="whitespace-pre-wrap rounded-xl border border-[#E8E3DC] bg-[#F8F6F2] p-4 text-xs leading-relaxed text-[#242323]">
          {page.bodyMarkdown}
        </div>
      )}

      <button
        type="submit"
        disabled={pending}
        className="inline-flex items-center gap-1.5 rounded-full bg-[#171717] px-4 py-2 text-xs font-medium text-[#F8F6F2] hover:bg-[#A83D42]"
      >
        {pending && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
        <span>Save Page</span>
      </button>
    </form>
  );
}

function BrandSettingsForm({ brand }: { brand: AdminCmsData['brand'] }) {
  const [state, action, pending] = useActionState(updateBrandSettingsAction, INITIAL_STATE);

  return (
    <form action={action} className="space-y-3 rounded-2xl border border-[#E8E3DC] bg-white p-5">
      <h2 className="font-serif text-2xl text-[#171717]">Brand &amp; Hub Details</h2>
      <p className="text-[11px] text-[#77736F]">
        Updates header, footer, and contact page details stored in{' '}
        <code className="font-mono">site_settings[brand]</code>.
      </p>
      <StatusBanner state={state} size="compact" radius="lg" />
      <input
        name="name"
        required
        defaultValue={brand.name}
        aria-label="Brand name"
        placeholder="Brand name"
        className="w-full rounded-xl border border-[#E8E3DC] px-3 py-2 text-xs"
      />
      <input
        name="tagline"
        required
        defaultValue={brand.tagline}
        aria-label="Tagline"
        placeholder="Tagline"
        className="w-full rounded-xl border border-[#E8E3DC] px-3 py-2 text-xs"
      />
      <textarea
        name="supportingMessage"
        rows={3}
        required
        defaultValue={brand.supportingMessage}
        aria-label="Supporting message"
        className="w-full rounded-xl border border-[#E8E3DC] px-3 py-2 text-xs"
      />
      <input
        name="hubAddress"
        required
        defaultValue={brand.hubAddress}
        aria-label="Hub address"
        placeholder="Hub address"
        className="w-full rounded-xl border border-[#E8E3DC] px-3 py-2 text-xs"
      />
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <input
          name="supportEmail"
          type="email"
          required
          defaultValue={brand.supportEmail}
          aria-label="Support email"
          className="rounded-xl border border-[#E8E3DC] px-3 py-2 text-xs"
        />
        <input
          name="supportPhone"
          required
          defaultValue={brand.supportPhone}
          aria-label="Support phone"
          className="rounded-xl border border-[#E8E3DC] px-3 py-2 text-xs"
        />
      </div>
      <input
        name="operatingHours"
        required
        defaultValue={brand.operatingHours}
        aria-label="Operating hours"
        className="w-full rounded-xl border border-[#E8E3DC] px-3 py-2 text-xs"
      />
      <button
        type="submit"
        disabled={pending}
        className="inline-flex items-center gap-1.5 rounded-full bg-[#171717] px-5 py-2 text-xs font-medium text-[#F8F6F2] hover:bg-[#A83D42]"
      >
        {pending && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
        <span>Save Brand Settings</span>
      </button>
    </form>
  );
}

function ShippingRulesForm({ shipping }: { shipping: AdminCmsData['shipping'] }) {
  const [state, action, pending] = useActionState(updateShippingRulesAction, INITIAL_STATE);

  return (
    <form action={action} className="space-y-3 rounded-2xl border border-[#E8E3DC] bg-white p-5">
      <h2 className="font-serif text-2xl text-[#171717]">BDT Shipping Rules</h2>
      <p className="text-[11px] text-[#77736F]">
        Authoritative checkout delivery rates read server-side by{' '}
        <code className="font-mono">create_order_atomic()</code>.
      </p>
      <StatusBanner state={state} size="compact" radius="lg" />
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div>
          <label htmlFor="ship-dhaka" className="block text-[11px] font-medium text-[#242323]">
            Dhaka Flat (BDT)
          </label>
          <input
            id="ship-dhaka"
            name="dhakaFlatBdt"
            type="number"
            min={0}
            step="1"
            required
            defaultValue={shipping.dhakaFlatBdt}
            className="mt-1 w-full rounded-xl border border-[#E8E3DC] px-3 py-2 font-mono text-xs"
          />
        </div>
        <div>
          <label htmlFor="ship-outside" className="block text-[11px] font-medium text-[#242323]">
            Outside Dhaka (BDT)
          </label>
          <input
            id="ship-outside"
            name="outsideDhakaFlatBdt"
            type="number"
            min={0}
            step="1"
            required
            defaultValue={shipping.outsideDhakaFlatBdt}
            className="mt-1 w-full rounded-xl border border-[#E8E3DC] px-3 py-2 font-mono text-xs"
          />
        </div>
        <div>
          <label htmlFor="ship-free" className="block text-[11px] font-medium text-[#242323]">
            Free Threshold (BDT)
          </label>
          <input
            id="ship-free"
            name="freeShippingThresholdBdt"
            type="number"
            min={0}
            step="1"
            required
            defaultValue={shipping.freeShippingThresholdBdt}
            className="mt-1 w-full rounded-xl border border-[#E8E3DC] px-3 py-2 font-mono text-xs"
          />
        </div>
      </div>
      <div>
        <label htmlFor="ship-notes" className="block text-[11px] font-medium text-[#242323]">
          Policy Notes
        </label>
        <textarea
          id="ship-notes"
          name="policyNotes"
          rows={3}
          defaultValue={shipping.policyNotes}
          className="mt-1 w-full rounded-xl border border-[#E8E3DC] px-3 py-2 text-xs"
        />
      </div>
      <button
        type="submit"
        disabled={pending}
        className="inline-flex items-center gap-1.5 rounded-full bg-[#171717] px-5 py-2 text-xs font-medium text-[#F8F6F2] hover:bg-[#A83D42]"
      >
        {pending && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
        <span>Save Shipping Rules</span>
      </button>
    </form>
  );
}
