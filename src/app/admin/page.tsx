import type { Metadata } from 'next';
import Link from 'next/link';
import { AlertCircle, Database, ShieldCheck } from 'lucide-react';
import { requireStaffUser } from '@/lib/auth/session';
import { createServerSupabaseClient } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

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

  const supabase = await createServerSupabaseClient();
  const [buybacks, products, orders, refunds, partReqs, partners, messages] = await Promise.all([
    supabase.from('buyback_requests').select('id', { count: 'exact', head: true }),
    supabase.from('products').select('id', { count: 'exact', head: true }),
    supabase.from('orders').select('id', { count: 'exact', head: true }),
    supabase.from('refunds').select('id', { count: 'exact', head: true }),
    supabase.from('part_requests').select('id', { count: 'exact', head: true }),
    supabase.from('partner_applications').select('id', { count: 'exact', head: true }),
    supabase.from('contact_messages').select('id', { count: 'exact', head: true }),
  ]);

  const metrics = [
    { label: 'Buyback Requests', value: buybacks.count ?? 0, id: 'buybacks' },
    { label: 'Catalog Products', value: products.count ?? 0, id: 'products' },
    { label: 'Orders', value: orders.count ?? 0, id: 'orders' },
    { label: 'Refund Claims', value: refunds.count ?? 0, id: 'refunds' },
    { label: 'Part Requests', value: partReqs.count ?? 0, id: 'partners' },
    { label: 'Partner Apps', value: partners.count ?? 0, id: 'partners-apps' },
    { label: 'Contact Messages', value: messages.count ?? 0, id: 'cms' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3 border-b border-[#E8E3DC] pb-4">
        <div>
          <span className="font-mono text-[10.5px] uppercase tracking-[0.1em] text-[#A83D42]">
            Operations Console
          </span>
          <h1 className="mt-1 font-serif text-3xl text-[#171717]">Live Overview</h1>
        </div>
        <div className="inline-flex items-center gap-1.5 rounded-full border border-[#849B83]/45 bg-[#849B83]/15 px-3 py-1 font-mono text-[10.5px] text-[#2F4430]">
          <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Roles: {auth.roles.join(', ')}</span>
        </div>
      </div>

      {/* Dense KPI table/grid */}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {metrics.map((m) => (
          <div key={m.id} className="rounded-xl border border-[#E8E3DC] bg-white p-4">
            <span className="block font-mono text-[10px] uppercase tracking-[0.06em] text-[#77736F]">
              {m.label}
            </span>
            <span className="mt-1.5 block font-mono text-2xl font-semibold text-[#171717]">
              {m.value}
            </span>
          </div>
        ))}
      </div>

      {/* Operational queue placeholders */}
      <div className="overflow-hidden rounded-xl border border-[#E8E3DC] bg-white">
        <div className="border-b border-[#E8E3DC] bg-[#F8F6F2] px-4 py-2.5 font-mono text-[10.5px] uppercase tracking-[0.08em] text-[#77736F]">
          Module Rollout Schedule
        </div>
        <table className="w-full text-left text-xs">
          <tbody className="divide-y divide-[#E8E3DC]">
            <tr>
              <td className="px-4 py-3 font-medium text-[#171717]">
                <Link href="/admin/buybacks" className="underline-offset-4 hover:text-[#A83D42] hover:underline">
                  Buybacks, Inspections, Quotations &amp; Recovery
                </Link>
              </td>
              <td className="px-4 py-3 text-[#77736F]">Milestone 3</td>
              <td className="px-4 py-3 text-right font-mono text-[10.5px] font-semibold text-[#2F4430]">Live</td>
            </tr>
            <tr>
              <td className="px-4 py-3 font-medium text-[#171717]">
                <Link href="/admin/partners" className="underline-offset-4 hover:text-[#A83D42] hover:underline">
                  Repair-Shop Partner Applications
                </Link>
              </td>
              <td className="px-4 py-3 text-[#77736F]">Milestone 4</td>
              <td className="px-4 py-3 text-right font-mono text-[10.5px] font-semibold text-[#2F4430]">Live</td>
            </tr>
            <tr>
              <td className="px-4 py-3 font-medium text-[#171717]">
                <Link href="/admin/products" className="underline-offset-4 hover:text-[#A83D42] hover:underline">
                  Product CRUD, Images &amp; Atomic Inventory Ledger
                </Link>
              </td>
              <td className="px-4 py-3 text-[#77736F]">Phase 5</td>
              <td className="px-4 py-3 text-right font-mono text-[10.5px] font-semibold text-[#2F4430]">Live</td>
            </tr>
            <tr>
              <td className="px-4 py-3 font-medium text-[#171717]">
                <Link href="/admin/orders" className="underline-offset-4 hover:text-[#A83D42] hover:underline">
                  Orders, Payments, Shipments &amp; Refunds
                </Link>
              </td>
              <td className="px-4 py-3 text-[#77736F]">Dedicated status page</td>
              <td className="px-4 py-3 text-right font-mono text-[10.5px] text-[#77736F]">Coming next</td>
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
  );
}
