'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  ClipboardCheck,
  FileText,
  Handshake,
  LayoutDashboard,
  Mail,
  Package,
  PackageSearch,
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
  { key: 'messages', label: 'Messages', href: '/admin/messages', icon: Mail, status: 'Live' },
  {
    key: 'part-requests',
    label: 'Part Requests',
    href: '/admin/part-requests',
    icon: PackageSearch,
    status: 'Live',
  },
  { key: 'cms', label: 'CMS & Audit', href: '/admin/cms', icon: FileText, status: 'Live' },
] as const;

export type AdminNavKey = (typeof ADMIN_NAV)[number]['key'];

export function isAdminNavItemActive(key: AdminNavKey, pathname: string): boolean {
  if (key === 'overview') return pathname === '/admin';
  const baseHref = `/admin/${key}`;
  return pathname === baseHref || pathname.startsWith(`${baseHref}/`);
}

export function AdminSidebarNav() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Admin console navigation"
      className="flex gap-1 overflow-x-auto lg:flex-col lg:gap-0.5"
    >
      {ADMIN_NAV.map((item) => {
        const Icon = item.icon;
        const isActive = isAdminNavItemActive(item.key, pathname);

        return (
          <Link
            key={item.key}
            href={item.href}
            aria-current={isActive ? 'page' : undefined}
            className={`flex shrink-0 items-center justify-between gap-2 rounded-full px-3.5 py-2 text-xs font-medium transition-colors lg:rounded-xl ${
              isActive
                ? 'bg-[#171717] text-[#F8F6F2]'
                : 'text-[#77736F] hover:bg-[#F8F6F2] hover:text-[#171717]'
            }`}
          >
            <span className="inline-flex items-center gap-2 whitespace-nowrap">
              <Icon
                className={`h-3.5 w-3.5 shrink-0 ${isActive ? 'text-[#C65B60]' : 'text-[#77736F]'}`}
                aria-hidden="true"
              />
              <span>{item.label}</span>
            </span>
            <span
              className={`hidden rounded-full px-1.5 py-0.5 font-mono text-[9px] lg:inline ${
                isActive
                  ? 'bg-[#F8F6F2]/15 text-[#F8F6F2]'
                  : 'bg-[#849B83]/15 text-[#2F4430]'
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
