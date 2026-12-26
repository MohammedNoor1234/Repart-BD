import Link from 'next/link';
import {
  ClipboardCheck,
  FileText,
  Handshake,
  LayoutDashboard,
  Package,
  RotateCcw,
  ShieldCheck,
  ShoppingCart,
  Smartphone,
  Warehouse,
} from 'lucide-react';
import { requireStaffUser } from '@/lib/auth/session';

export const dynamic = 'force-dynamic';

const ADMIN_NAV = [
  { label: 'Overview', href: '/admin', icon: LayoutDashboard, status: 'Live' },
  { label: 'Buybacks', href: '/admin/buybacks', icon: Smartphone, status: 'Live' },
  { label: 'Inspections & Recovery', href: '/admin/buybacks?status=received', icon: ClipboardCheck, status: 'Live' },
  { label: 'Partner Applications', href: '/admin/partners', icon: Handshake, status: 'Live' },
  { label: 'Products', href: '/admin/products', icon: Package, status: 'Coming next' },
  { label: 'Inventory Ledger', href: '/admin/inventory', icon: Warehouse, status: 'Coming next' },
  { label: 'Orders & Payments', href: '/admin/orders', icon: ShoppingCart, status: 'Coming next' },
  { label: 'Refunds', href: '/admin/refunds', icon: RotateCcw, status: 'Coming next' },
  { label: 'CMS & Audit Logs', href: '/admin/cms', icon: FileText, status: 'Coming next' },
];

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  // Server-side authorization gate: redirects unauthenticated -> /auth/login, non-staff -> /auth/unauthorized
  const auth = await requireStaffUser('/admin');

  return (
    <div className="min-h-[82vh] bg-[#F8F6F2]">
      <div className="mx-auto flex max-w-7xl flex-col lg:flex-row">
        {/* Productivity-focused compact dark sidebar */}
        <aside className="w-full shrink-0 border-b border-[#242323] bg-[#171717] text-[#F8F6F2] lg:min-h-[82vh] lg:w-64 lg:border-r lg:border-b-0">
          <div className="border-b border-[#F8F6F2]/10 px-5 py-4">
            <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.12em] text-[#849B83]">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{auth.configured ? 'Staff Verified' : 'Setup Pending'}</span>
            </div>
            <p className="mt-1 text-sm font-semibold">RePart BD Operations</p>
            <p className="truncate font-mono text-[10px] text-[#F8F6F2]/50">
              {auth.configured ? auth.email : 'Supabase .env.local missing'}
            </p>
          </div>

          <nav aria-label="Admin console navigation" className="flex gap-1 overflow-x-auto p-3 lg:flex-col">
            {ADMIN_NAV.map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.label}
                  href={item.href}
                  className="flex shrink-0 items-center justify-between gap-2 rounded-lg px-3 py-2 text-xs font-medium text-[#F8F6F2]/80 transition-colors hover:bg-[#242323] hover:text-white"
                >
                  <span className="inline-flex items-center gap-2">
                    <Icon className="h-3.5 w-3.5 text-[#C65B60]" aria-hidden="true" />
                    <span>{item.label}</span>
                  </span>
                  <span className="hidden rounded bg-white/10 px-1.5 py-0.5 font-mono text-[9px] text-[#F8F6F2]/60 lg:inline">
                    {item.status}
                  </span>
                </Link>
              );
            })}
          </nav>
        </aside>

        <div className="min-w-0 flex-1 p-5 sm:p-8">{children}</div>
      </div>
    </div>
  );
}
