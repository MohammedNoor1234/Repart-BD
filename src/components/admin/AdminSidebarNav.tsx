'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  BarChart3,
  ClipboardCheck,
  FileText,
  Handshake,
  LayoutDashboard,
  Mail,
  Package,
  PackageSearch,
  RotateCcw,
  Settings,
  ShieldAlert,
  ShoppingCart,
  Smartphone,
  Star,
  Store,
  Tag,
  Trash2,
  Users,
  Warehouse,
  Wrench,
} from 'lucide-react';

const ADMIN_NAV = [
  { key: 'overview', label: 'Overview', href: '/admin', icon: LayoutDashboard, status: 'Live' },
  { key: 'users', label: 'Users', href: '/admin/users', icon: Users, status: 'Live' },
  { key: 'analytics', label: 'Analytics', href: '/admin/analytics', icon: BarChart3, status: 'Live' },
  { key: 'buybacks', label: 'Buybacks', href: '/admin/buybacks', icon: Smartphone, status: 'Live' },
  {
    key: 'inspections',
    label: 'Inspections',
    href: '/admin/inspections',
    icon: ClipboardCheck,
    status: 'Live',
  },
  { key: 'repairs', label: 'Repairs', href: '/admin/repairs', icon: Wrench, status: 'Live' },
  { key: 'partners', label: 'Partners', href: '/admin/partners', icon: Handshake, status: 'Live' },
  { key: 'sellers', label: 'Sellers', href: '/admin/sellers', icon: Store, status: 'Live' },
  { key: 'products', label: 'Products', href: '/admin/products', icon: Package, status: 'Live' },
  { key: 'inventory', label: 'Inventory', href: '/admin/inventory', icon: Warehouse, status: 'Live' },
  { key: 'orders', label: 'Orders', href: '/admin/orders', icon: ShoppingCart, status: 'Live' },
  { key: 'refunds', label: 'Refunds', href: '/admin/refunds', icon: RotateCcw, status: 'Live' },
  { key: 'disputes', label: 'Disputes', href: '/admin/disputes', icon: ShieldAlert, status: 'Live' },
  { key: 'reviews', label: 'Reviews', href: '/admin/reviews', icon: Star, status: 'Live' },
  { key: 'coupons', label: 'Coupons', href: '/admin/coupons', icon: Tag, status: 'Live' },
  { key: 'messages', label: 'Messages', href: '/admin/messages', icon: Mail, status: 'Live' },
  {
    key: 'part-requests',
    label: 'Part Requests',
    href: '/admin/part-requests',
    icon: PackageSearch,
    status: 'Live',
  },
  { key: 'cms', label: 'CMS & Audit', href: '/admin/cms', icon: FileText, status: 'Live' },
  { key: 'trash', label: 'Trash', href: '/admin/trash', icon: Trash2, status: 'Live' },
  { key: 'settings', label: 'Settings', href: '/admin/settings', icon: Settings, status: 'Live' },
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
      className="flex flex-nowrap gap-1.5 overflow-x-auto pb-0.5 sm:flex-wrap sm:overflow-visible"
    >
      {ADMIN_NAV.map((item) => {
        const Icon = item.icon;
        const isActive = isAdminNavItemActive(item.key, pathname);

        return (
          <Link
            key={item.key}
            href={item.href}
            aria-current={isActive ? 'page' : undefined}
            className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-2 text-xs font-medium transition-colors ${
              isActive
                ? 'bg-[#171717] text-[#F8F6F2]'
                : 'text-[#77736F] hover:bg-white hover:text-[#171717]'
            }`}
          >
            <Icon
              className={`h-3.5 w-3.5 shrink-0 ${isActive ? 'text-[#C65B60]' : 'text-[#77736F]'}`}
              aria-hidden="true"
            />
            <span>{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
