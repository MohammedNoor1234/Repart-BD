import type { Metadata } from 'next';
import Link from 'next/link';
import { AlertCircle, ArrowUpRight, Database, ShieldCheck } from 'lucide-react';
import { AdminPageHeader } from '@/components/admin/AdminPageHeader';
import { getAdminOverviewStats } from '@/lib/admin/overview';
import { requireStaffUser } from '@/lib/auth/session';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export const metadata: Metadata = {
  title: 'Admin Console',
  description: 'Restricted staff console for buybacks, inventory, orders, refunds, and CMS.',
};

export default async function AdminOverviewPage() {
  const auth = await requireStaffUser('/admin');

  if (!auth.configured) {
    return (
      <div className="space-y-5">
        <div className="rounded-2xl border border-[#C65B60]/35 bg-white p-6">
          <div className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.08em] text-[#A83D42]">
            <AlertCircle className="h-4 w-4" aria-hidden="true" />
            <span>Admin Access Blocked Until Configured</span>
          </div>
          <h1 className="mt-2 font-serif text-3xl text-[#171717]">Admin Console Shell</h1>
          <p className="mt-2 text-xs leading-relaxed text-[#77736F]">
            Server-side role authorization (<code className="font-mono text-[#171717]">requireStaffUser()</code> checking{' '}
            <code className="font-mono text-[#171717]">public.user_roles</code>) is active. Because{' '}
            <code className="font-mono text-[#171717]">.env.local</code> is missing, no admin session or KPI data is simulated.
          </p>

          <div className="mt-5 rounded-xl border border-[#E8E3DC] bg-[#F8F6F2] p-4">
            <h2 className="flex items-center gap-2 font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-[#171717]">
              <Database className="h-3.5 w-3.5 text-[#849B83]" aria-hidden="true" />
              <span>First-Admin Bootstrap (No Hardcoded Passwords)</span>
            </h2>
            <p className="mt-1.5 text-xs text-[#77736F]">
              After creating your user account on <code className="font-mono">/auth/signup</code>, promote it via the Supabase SQL Editor:
            </p>
            <pre className="mt-3 overflow-x-auto rounded-lg bg-[#171717] p-3 font-mono text-[11px] text-[#F8F6F2]">
{`INSERT INTO public.user_roles (user_id, role)
SELECT id, 'admin'::public.app_role
FROM auth.users
WHERE email = 'your-admin-email@example.com'
ON CONFLICT (user_id, role) DO NOTHING;`}
            </pre>
          </div>
        </div>
      </div>
    );
  }

  const stats = await getAdminOverviewStats();

  const primaryKpis = [
    {
      label: 'Buyback Requests',
      value: stats.buybacks.total,
      hint:
        stats.buybacks.error || stats.buybacks.pending === null
          ? 'Unavailable'
          : `${stats.buybacks.pending} awaiting review`,
      highlight: (stats.buybacks.pending ?? 0) > 0,
      hasError: Boolean(stats.buybacks.error),
      href: '/admin/buybacks',
    },
    {
      label: 'Orders',
      value: stats.orders.total,
      hint:
        stats.orders.error || stats.orders.pending === null
          ? 'Unavailable'
          : `${stats.orders.pending} pending confirmation`,
      highlight: (stats.orders.pending ?? 0) > 0,
      hasError: Boolean(stats.orders.error),
      href: '/admin/orders',
    },
    {
      label: 'Partner Applications',
      value: stats.partners.total,
      hint:
        stats.partners.error || stats.partners.pending === null
          ? 'Unavailable'
          : `${stats.partners.pending} awaiting decision`,
      highlight: (stats.partners.pending ?? 0) > 0,
      hasError: Boolean(stats.partners.error),
      href: '/admin/partners',
    },
    {
      label: 'Refund Claims',
      value: stats.refunds.total,
      hint:
        stats.refunds.error || stats.refunds.pending === null
          ? 'Unavailable'
          : `${stats.refunds.pending} pending review`,
      highlight: (stats.refunds.pending ?? 0) > 0,
      hasError: Boolean(stats.refunds.error),
      href: '/admin/refunds',
    },
  ];

  const secondaryKpis = [
    {
      label: 'Catalog Products',
      value: stats.products.total,
      hasError: Boolean(stats.products.error),
      href: '/admin/products',
    },
    {
      label: 'Part Requests',
      value: stats.partRequests.total,
      hasError: Boolean(stats.partRequests.error),
      href: '/admin/cms',
    },
    {
      label: 'Contact Messages',
      value: stats.contactMessages.total,
      hasError: Boolean(stats.contactMessages.error),
      href: '/admin/cms',
    },
  ];

  return (
    <div className="space-y-6">
      <AdminPageHeader
        eyebrow="Operations Console"
        title="Live Overview"
        subtitle="Real-time PostgreSQL queue counts across buybacks, catalog, commerce, and partnerships."
        actions={
          <div className="inline-flex items-center gap-1.5 rounded-full border border-[#849B83]/45 bg-[#849B83]/15 px-3 py-1 font-mono text-[10.5px] text-[#2F4430]">
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Roles: {auth.roles.join(', ')}</span>
          </div>
        }
      />

      {stats.errors.length > 0 && (
        <div
          role="alert"
          className="space-y-1 rounded-xl border border-[#A83D42]/35 bg-[#A83D42]/[0.06] px-4 py-3 text-xs text-[#8E2F34]"
        >
          <div className="flex items-center gap-2 font-medium">
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              Some live KPI counts could not be retrieved ({stats.errors.length}{' '}
              {stats.errors.length === 1 ? 'query' : 'queries'} failed). Affected metrics show{' '}
              <strong>—</strong> instead of zero.
            </span>
          </div>
          <ul className="list-disc pl-6 text-[11px] text-[#8E2F34]/90">
            {stats.errors.map((err) => (
              <li key={err}>{err}</li>
            ))}
          </ul>
        </div>
      )}

      {/* Actionable Primary KPIs */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {primaryKpis.map((m) => (
          <Link
            key={m.label}
            href={m.href}
            className={`group rounded-xl border bg-white p-4 transition-colors ${
              m.hasError
                ? 'border-[#A83D42]/45 bg-[#A83D42]/[0.03]'
                : m.highlight
                  ? 'border-[#A83D42]/45 hover:border-[#A83D42]'
                  : 'border-[#E8E3DC] hover:border-[#171717]/35'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[10px] uppercase tracking-[0.06em] text-[#77736F]">
                {m.label}
              </span>
              <ArrowUpRight
                className="h-3.5 w-3.5 text-[#77736F] transition-colors group-hover:text-[#A83D42]"
                aria-hidden="true"
              />
            </div>
            <span
              className={`mt-2 block font-mono text-3xl font-semibold ${
                m.hasError ? 'text-[#8E2F34]' : 'text-[#171717]'
              }`}
            >
              {m.value === null ? '—' : m.value}
            </span>
            <span
              className={`mt-1 block text-[11px] ${
                m.hasError
                  ? 'font-medium text-[#8E2F34]'
                  : m.highlight
                    ? 'font-medium text-[#A83D42]'
                    : 'text-[#77736F]'
              }`}
            >
              {m.hint}
            </span>
          </Link>
        ))}
      </div>

      {/* Secondary Counts */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {secondaryKpis.map((m) => (
          <Link
            key={m.label}
            href={m.href}
            className={`flex items-center justify-between rounded-xl border bg-white px-4 py-3.5 transition-colors ${
              m.hasError
                ? 'border-[#A83D42]/45 bg-[#A83D42]/[0.03]'
                : 'border-[#E8E3DC] hover:border-[#171717]/35'
            }`}
          >
            <span className="font-mono text-[10px] uppercase tracking-[0.06em] text-[#77736F]">
              {m.label}
            </span>
            <span
              className={`font-mono text-xl font-semibold ${
                m.hasError ? 'text-[#8E2F34]' : 'text-[#171717]'
              }`}
            >
              {m.value === null ? '—' : m.value}
            </span>
          </Link>
        ))}
      </div>

      {/* Operations Module Matrix */}
      <div className="overflow-hidden rounded-xl border border-[#E8E3DC] bg-white">
        <div className="border-b border-[#E8E3DC] bg-[#F8F6F2] px-4 py-2.5 font-mono text-[10.5px] uppercase tracking-[0.08em] text-[#77736F]">
          Operational Modules
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[520px] text-left text-xs">
            <tbody className="divide-y divide-[#E8E3DC]">
              <tr>
                <td className="px-4 py-3 font-medium text-[#171717]">
                  <Link href="/admin/buybacks" className="underline-offset-4 hover:text-[#A83D42] hover:underline">
                    Buybacks, Quotations &amp; Recovery
                  </Link>
                </td>
                <td className="px-4 py-3 text-[#77736F]">Buyback</td>
                <td className="px-4 py-3 text-right font-mono text-[10.5px] font-semibold text-[#2F4430]">Live</td>
              </tr>
              <tr>
                <td className="px-4 py-3 font-medium text-[#171717]">
                  <Link href="/admin/inspections" className="underline-offset-4 hover:text-[#A83D42] hover:underline">
                    Bench Inspections Queue (Received &amp; Inspecting)
                  </Link>
                </td>
                <td className="px-4 py-3 text-[#77736F]">Inspections</td>
                <td className="px-4 py-3 text-right font-mono text-[10.5px] font-semibold text-[#2F4430]">Live</td>
              </tr>
              <tr>
                <td className="px-4 py-3 font-medium text-[#171717]">
                  <Link href="/admin/partners" className="underline-offset-4 hover:text-[#A83D42] hover:underline">
                    Repair-Shop Partner Applications
                  </Link>
                </td>
                <td className="px-4 py-3 text-[#77736F]">Partners</td>
                <td className="px-4 py-3 text-right font-mono text-[10.5px] font-semibold text-[#2F4430]">Live</td>
              </tr>
              <tr>
                <td className="px-4 py-3 font-medium text-[#171717]">
                  <Link href="/admin/products" className="underline-offset-4 hover:text-[#A83D42] hover:underline">
                    Product CRUD, Images &amp; Atomic Inventory Ledger
                  </Link>
                </td>
                <td className="px-4 py-3 text-[#77736F]">Catalog</td>
                <td className="px-4 py-3 text-right font-mono text-[10.5px] font-semibold text-[#2F4430]">Live</td>
              </tr>
              <tr>
                <td className="px-4 py-3 font-medium text-[#171717]">
                  <Link href="/admin/orders" className="underline-offset-4 hover:text-[#A83D42] hover:underline">
                    Orders, Payments, Shipments &amp; Refunds
                  </Link>
                </td>
                <td className="px-4 py-3 text-[#77736F]">Commerce</td>
                <td className="px-4 py-3 text-right font-mono text-[10.5px] font-semibold text-[#2F4430]">Live</td>
              </tr>
              <tr>
                <td className="px-4 py-3 font-medium text-[#171717]">
                  <Link href="/admin/cms" className="underline-offset-4 hover:text-[#A83D42] hover:underline">
                    CMS Pages, FAQs, Settings &amp; Audit Logs
                  </Link>
                </td>
                <td className="px-4 py-3 text-[#77736F]">Dedicated status page</td>
                <td className="px-4 py-3 text-right font-mono text-[10.5px] text-[#77736F]">Coming next</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
