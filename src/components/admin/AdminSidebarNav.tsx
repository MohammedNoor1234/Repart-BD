'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  BarChart3,
  ChevronDown,
  ClipboardCheck,
  CreditCard,
  FileText,
  FolderTree,
  Handshake,
  LayoutDashboard,
  LayoutTemplate,
  LogOut,
  Mail,
  Menu,
  Package,
  PackagePlus,
  PackageSearch,
  RotateCcw,
  Settings,
  ShieldAlert,
  ShieldCheck,
  ShoppingCart,
  Smartphone,
  Star,
  Store,
  Tag,
  Trash2,
  Truck,
  Users,
  Warehouse,
  Wrench,
  X,
} from 'lucide-react';
import { AdminNotificationsBell } from '@/components/admin/AdminNotificationsBell';
import { ConceptLogoMark } from '@/components/concept/ui/ConceptLogo';
import type {
  AdminNotificationCounts,
  AdminNotificationsSnapshot,
} from '@/lib/admin/notifications';
import { adminSignOutAction } from '@/lib/auth/actions';

interface AdminNavItem {
  key: AdminNavKey;
  label: string;
  href: string;
  icon: typeof LayoutDashboard;
}

interface AdminNavGroup {
  id: string;
  label: string;
  items: AdminNavItem[];
}

export type AdminNavKey =
  | 'overview'
  | 'users'
  | 'analytics'
  | 'products'
  | 'add-product'
  | 'categories'
  | 'inventory'
  | 'sellers'
  | 'reviews'
  | 'orders'
  | 'payments'
  | 'delivery'
  | 'refunds'
  | 'coupons'
  | 'buybacks'
  | 'inspections'
  | 'repairs'
  | 'part-requests'
  | 'partners'
  | 'disputes'
  | 'messages'
  | 'homepage'
  | 'cms'
  | 'trash'
  | 'settings';

export const ADMIN_NAV_GROUPS: AdminNavGroup[] = [
  {
    id: 'overview',
    label: 'Overview',
    items: [
      { key: 'overview', label: 'Dashboard', href: '/admin/dashboard', icon: LayoutDashboard },
    ],
  },
  {
    id: 'customers',
    label: 'Customer Management',
    items: [
      { key: 'users', label: 'All Users', href: '/admin/users', icon: Users },
      { key: 'analytics', label: 'Analytics', href: '/admin/analytics', icon: BarChart3 },
    ],
  },
  {
    id: 'marketplace',
    label: 'Marketplace',
    items: [
      { key: 'products', label: 'All Products', href: '/admin/products', icon: Package },
      { key: 'add-product', label: 'Add New Product', href: '/admin/products/new', icon: PackagePlus },
      { key: 'categories', label: 'Categories', href: '/admin/categories', icon: FolderTree },
      { key: 'inventory', label: 'Inventory', href: '/admin/inventory', icon: Warehouse },
      { key: 'sellers', label: 'Sellers', href: '/admin/sellers', icon: Store },
      { key: 'reviews', label: 'Reviews', href: '/admin/reviews', icon: Star },
    ],
  },
  {
    id: 'sales',
    label: 'Sales Management',
    items: [
      { key: 'orders', label: 'All Orders', href: '/admin/orders', icon: ShoppingCart },
      { key: 'payments', label: 'Payments', href: '/admin/payments', icon: CreditCard },
      { key: 'delivery', label: 'Delivery Management', href: '/admin/delivery', icon: Truck },
      { key: 'refunds', label: 'Refunds', href: '/admin/refunds', icon: RotateCcw },
      { key: 'coupons', label: 'Coupons', href: '/admin/coupons', icon: Tag },
    ],
  },
  {
    id: 'requests',
    label: 'Request Management',
    items: [
      { key: 'buybacks', label: 'Sell Requests', href: '/admin/buybacks', icon: Smartphone },
      { key: 'inspections', label: 'Inspections & Offers', href: '/admin/inspections', icon: ClipboardCheck },
      { key: 'repairs', label: 'Repairs', href: '/admin/repairs', icon: Wrench },
      { key: 'part-requests', label: 'Part Requests', href: '/admin/part-requests', icon: PackageSearch },
      { key: 'partners', label: 'Partners', href: '/admin/partners', icon: Handshake },
      { key: 'disputes', label: 'Disputes', href: '/admin/disputes', icon: ShieldAlert },
    ],
  },
  {
    id: 'communication',
    label: 'Communication',
    items: [
      { key: 'messages', label: 'Messages & Inbox', href: '/admin/messages', icon: Mail },
    ],
  },
  {
    id: 'website',
    label: 'Website Management',
    items: [
      { key: 'homepage', label: 'Featured & Recent Drops', href: '/admin/homepage', icon: LayoutTemplate },
      { key: 'cms', label: 'CMS, Banners & FAQs', href: '/admin/cms', icon: FileText },
    ],
  },
  {
    id: 'system',
    label: 'System',
    items: [
      { key: 'trash', label: 'Trash Bin', href: '/admin/trash', icon: Trash2 },
      { key: 'settings', label: 'Admin Settings', href: '/admin/settings', icon: Settings },
    ],
  },
];

export function isAdminNavItemActive(key: AdminNavKey, pathname: string): boolean {
  if (key === 'overview') {
    return pathname === '/admin' || pathname === '/admin/dashboard';
  }
  if (key === 'add-product') {
    return pathname === '/admin/products/new';
  }
  if (key === 'products') {
    return (
      pathname === '/admin/products' ||
      (pathname.startsWith('/admin/products/') && pathname !== '/admin/products/new')
    );
  }
  const baseHref = `/admin/${key}`;
  return pathname === baseHref || pathname.startsWith(`${baseHref}/`);
}

interface AdminSidebarNavProps {
  operatorName?: string;
  operatorEmail?: string;
  roles?: string[];
  configured?: boolean;
  initialNotifications?: AdminNotificationsSnapshot;
  onNavigate?: () => void;
}

function badgeCountForKey(key: AdminNavKey, counts?: AdminNotificationCounts): number {
  if (!counts) return 0;
  switch (key) {
    case 'orders':
      return counts.orders;
    case 'buybacks':
      return counts.buybacks;
    case 'repairs':
      return counts.repairs;
    case 'part-requests':
      return counts.partRequests;
    case 'messages':
      return counts.messages;
    default:
      return 0;
  }
}

export function AdminSidebarNav({
  onNavigate,
  unreadCounts,
}: Pick<AdminSidebarNavProps, 'onNavigate'> & { unreadCounts?: AdminNotificationCounts } = {}) {
  const pathname = usePathname();
  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>({});

  const toggleGroup = (id: string) => {
    setCollapsedGroups((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <nav aria-label="Admin console navigation" className="space-y-4">
      {ADMIN_NAV_GROUPS.map((group) => {
        const isCollapsed = Boolean(collapsedGroups[group.id]);
        const hasActiveChild = group.items.some((i) => isAdminNavItemActive(i.key, pathname));
        const showItems = !isCollapsed || hasActiveChild;

        return (
          <div key={group.id}>
            <button
              type="button"
              onClick={() => toggleGroup(group.id)}
              aria-expanded={showItems}
              className="flex w-full items-center justify-between px-2.5 py-1 text-left font-mono text-[9.5px] font-semibold uppercase tracking-[0.12em] text-[#F6F4EF]/48 transition-colors hover:text-[#F6F4EF]/80"
            >
              <span>{group.label}</span>
              <ChevronDown
                className={`h-3 w-3 transition-transform duration-150 ${
                  showItems ? 'rotate-0' : '-rotate-90'
                }`}
                aria-hidden="true"
              />
            </button>

            {showItems && (
              <ul className="mt-1 space-y-0.5">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const isActive = isAdminNavItemActive(item.key, pathname);
                  const unread = badgeCountForKey(item.key, unreadCounts);

                  return (
                    <li key={item.key}>
                      <Link
                        href={item.href}
                        onClick={onNavigate}
                        aria-current={isActive ? 'page' : undefined}
                        className={`flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-[12.5px] font-medium transition-colors ${
                          isActive
                            ? 'bg-[#A83D42] text-white shadow-sm'
                            : 'text-[#F6F4EF]/72 hover:bg-white/[0.06] hover:text-[#F6F4EF]'
                        }`}
                      >
                        <span className="flex min-w-0 items-center gap-2.5">
                          <Icon
                            className={`h-4 w-4 shrink-0 ${
                              isActive ? 'text-white' : 'text-[#F6F4EF]/52'
                            }`}
                            aria-hidden="true"
                          />
                          <span className="truncate">{item.label}</span>
                        </span>
                        {unread > 0 && (
                          <span
                            aria-label={`${unread} unread`}
                            className={`inline-flex h-4 min-w-[16px] shrink-0 items-center justify-center rounded-full px-1 font-mono text-[9.5px] font-bold ${
                              isActive ? 'bg-white text-[#A83D42]' : 'bg-[#A83D42] text-white'
                            }`}
                          >
                            {unread > 99 ? '99+' : unread}
                          </span>
                        )}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        );
      })}
    </nav>
  );
}

/**
 * Independent full-height Admin Portal layout shell:
 * - Desktop: fixed left dark sidebar (`aside`, 260px) + dedicated top bar + content pane.
 * - Mobile: compact top bar with collapsible slide-over drawer.
 * - Logout always returns strictly to /admin/login via adminSignOutAction.
 */
export function AdminPortalShell({
  operatorName,
  operatorEmail,
  roles = [],
  configured = true,
  initialNotifications,
  children,
}: Omit<AdminSidebarNavProps, 'onNavigate'> & { children: React.ReactNode }) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [unreadCounts, setUnreadCounts] = useState<AdminNotificationCounts | undefined>(
    initialNotifications?.counts
  );

  const sidebarHeader = (
    <div className="flex items-center justify-between border-b border-white/[0.08] px-5 py-4">
      <Link
        href="/admin/dashboard"
        onClick={() => setMobileOpen(false)}
        className="flex items-center gap-2.5"
      >
        <ConceptLogoMark className="h-6 w-6 shrink-0" inverted />
        <div className="leading-none">
          <span className="block text-[14px] font-semibold tracking-[-0.02em] text-[#F6F4EF]">
            RePart BD
          </span>
          <span className="mt-0.5 block font-mono text-[9px] uppercase tracking-[0.14em] text-[#C65B60]">
            Admin Portal
          </span>
        </div>
      </Link>
      <button
        type="button"
        onClick={() => setMobileOpen(false)}
        aria-label="Close sidebar"
        className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#F6F4EF]/70 hover:bg-white/[0.08] lg:hidden"
      >
        <X className="h-4 w-4" aria-hidden="true" />
      </button>
    </div>
  );

  const sidebarFooter = (
    <div className="border-t border-white/[0.08] p-4">
      <div className="mb-3 rounded-xl border border-white/[0.08] bg-white/[0.04] px-3 py-2.5">
        <div className="flex items-center gap-1.5 font-mono text-[9.5px] uppercase tracking-[0.08em] text-[#A5B49D]">
          <ShieldCheck className="h-3 w-3 shrink-0" aria-hidden="true" />
          <span>{roles.length > 0 ? roles.join(' · ') : configured ? 'Staff' : 'Setup'}</span>
        </div>
        <p className="mt-1 truncate text-[12.5px] font-semibold text-[#F6F4EF]">
          {operatorName || 'Admin Operator'}
        </p>
        {operatorEmail && (
          <p className="truncate font-mono text-[10px] text-[#F6F4EF]/52">{operatorEmail}</p>
        )}
      </div>

      <form action={adminSignOutAction}>
        <button
          type="submit"
          className="flex w-full items-center justify-center gap-2 rounded-xl border border-white/[0.12] bg-white/[0.04] px-3 py-2 text-xs font-medium text-[#F6F4EF] transition-colors hover:border-[#A83D42] hover:bg-[#A83D42] hover:text-white"
        >
          <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Log Out</span>
        </button>
      </form>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#F8F6F2] text-[#171717]">
      {/* Desktop persistent vertical sidebar */}
      <aside className="sticky top-0 hidden h-screen w-[264px] shrink-0 flex-col border-r border-white/[0.08] bg-[#141413] text-[#F6F4EF] lg:flex">
        {sidebarHeader}
        <div className="flex-1 overflow-y-auto px-3 py-4">
          <AdminSidebarNav unreadCounts={unreadCounts} />
        </div>
        {sidebarFooter}
      </aside>

      {/* Mobile collapsible slide-over sidebar */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/55 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 flex h-full w-[280px] max-w-[85vw] flex-col bg-[#141413] text-[#F6F4EF] shadow-2xl">
            {sidebarHeader}
            <div className="flex-1 overflow-y-auto px-3 py-4">
              <AdminSidebarNav
                unreadCounts={unreadCounts}
                onNavigate={() => setMobileOpen(false)}
              />
            </div>
            {sidebarFooter}
          </aside>
        </div>
      )}

      {/* Main isolated Admin Portal content area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-[#E5E1D8] bg-white/95 px-4 backdrop-blur-md sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open admin navigation"
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#E5E1D8] text-[#171717] hover:bg-[#F8F6F2] lg:hidden"
            >
              <Menu className="h-4 w-4" aria-hidden="true" />
            </button>
            <span className="truncate font-mono text-[10.5px] uppercase tracking-[0.12em] text-[#77736F]">
              RePart BD · Independent Operations Portal
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {initialNotifications && (
              <AdminNotificationsBell
                initial={initialNotifications}
                onSnapshot={(next) => setUnreadCounts(next.counts)}
              />
            )}
            <span className="hidden items-center gap-1 rounded-full border border-[#849B83]/40 bg-[#849B83]/14 px-2.5 py-1 font-mono text-[10px] font-medium text-[#2F4430] sm:inline-flex">
              <ShieldCheck className="h-3 w-3" aria-hidden="true" />
              <span>Staff Session</span>
            </span>
            <form action={adminSignOutAction} className="hidden sm:block">
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-full border border-[#E5E1D8] bg-white px-3.5 py-1.5 text-xs font-medium text-[#242323] transition-colors hover:border-[#A83D42] hover:text-[#A83D42]"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Log Out</span>
              </button>
            </form>
          </div>
        </header>

        <div className="mx-auto w-full max-w-6xl min-w-0 flex-1 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
          {children}
        </div>
      </div>
    </div>
  );
}
