'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  ClipboardCheck,
  FileText,
  Handshake,
  LayoutDashboard,
  Package,
  RotateCcw,
  ShoppingCart,
  Smartphone,
  Warehouse,
} from 'lucide-react';

const ADMIN_NAV = [
  { key: 'overview', label: 'Overview', href: '/admin', icon: LayoutDashboard, status: 'Live' },
  { key: 'buybacks', label: 'Buybacks', href: '/admin/buybacks', icon: Smartphone, status: 'Live' },
  {
    key: 'inspections',
    label: 'Inspections',
    href: '/admin/inspections',
    icon: ClipboardCheck,
    status: 'Live',
  },
  { key: 'partners', label: 'Partners', href: '/admin/partners', icon: Handshake, status: 'Live' },
  { key: 'products', label: 'Products', href: '/admin/products', icon: Package, status: 'Live' },
  { key: 'inventory', label: 'Inventory', href: '/admin/inventory', icon: Warehouse, status: 'Live' },
  { key: 'orders', label: 'Orders', href: '/admin/orders', icon: ShoppingCart, status: 'Live' },
  { key: 'refunds', label: 'Refunds', href: '/admin/refunds', icon: RotateCcw, status: 'Live' },
  { key: 'cms', label: 'CMS & Audit', href: '/admin/cms', icon: FileText, status: 'Next' },
] as const;

export function isAdminNavItemActive(
  key: (typeof ADMIN_NAV)[number]['key'],
  pathname: string
): boolean {
  if (key === 'overview') return pathname === '/admin';
  const baseHref = `/admin/${key}`;
  return pathname === baseHref || pathname.startsWith(`${baseHref}/`);
}

export function AdminSidebarNav() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Admin console navigation"
      className="flex gap-1 overflow-x-auto p-2.5 sm:p-3 lg:flex-col"
    >
      {ADMIN_NAV.map((item) => {
        const Icon = item.icon;
        const isActive = isAdminNavItemActive(item.key, pathname);

        return (
          <Link
            key={item.key}
            href={item.href}
            aria-current={isActive ? 'page' : undefined}
            className={`flex shrink-0 items-center justify-between gap-2 rounded-lg px-3 py-2 text-xs font-medium transition-colors ${
              isActive
                ? 'bg-[#A83D42] text-white'
                : 'text-[#F8F6F2]/78 hover:bg-[#242323] hover:text-white'
            }`}
          >
            <span className="inline-flex items-center gap-2 whitespace-nowrap">
              <Icon
                className={`h-3.5 w-3.5 shrink-0 ${isActive ? 'text-white' : 'text-[#C65B60]'}`}
                aria-hidden="true"
              />
              <span>{item.label}</span>
            </span>
            <span
              className={`hidden rounded px-1.5 py-0.5 font-mono text-[9px] lg:inline ${
                isActive
                  ? 'bg-white/20 text-white'
                  : item.status === 'Live'
                    ? 'bg-[#849B83]/18 text-[#849B83]'
                    : 'bg-white/10 text-[#F8F6F2]/55'
              }`}
            >
              {item.status}
            </span>
          </Link>
        );
      })}
    </nav>
  );
}
