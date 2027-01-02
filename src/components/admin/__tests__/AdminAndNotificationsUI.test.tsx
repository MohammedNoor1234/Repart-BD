import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const navMocks = vi.hoisted(() => ({
  pathname: '/admin/buybacks',
}));

vi.mock('next/navigation', () => ({
  usePathname: () => navMocks.pathname,
}));

const actionMocks = vi.hoisted(() => ({
  markNotificationReadAction: vi.fn(),
  markAllNotificationsReadAction: vi.fn(),
}));

vi.mock('@/lib/notifications/actions', () => ({
  markNotificationReadAction: actionMocks.markNotificationReadAction,
  markAllNotificationsReadAction: actionMocks.markAllNotificationsReadAction,
}));

import { AdminEmptyRow } from '@/components/admin/AdminEmptyRow';
import { AdminPageHeader } from '@/components/admin/AdminPageHeader';
import { AdminSidebarNav, isAdminNavItemActive } from '@/components/admin/AdminSidebarNav';
import { NotificationList } from '@/components/notifications/NotificationList';

describe('Admin shared UI', () => {
  it('renders AdminPageHeader with eyebrow, title, and pluralized count', () => {
    render(
      <AdminPageHeader
        eyebrow="Operations"
        title="Orders"
        subtitle="Manage fulfillment"
        count={3}
        countLabel="order"
      />
    );

    expect(screen.getByText('Operations')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Orders' })).toBeInTheDocument();
    expect(screen.getByText('3 orders')).toBeInTheDocument();
    expect(screen.getByText('Manage fulfillment')).toBeInTheDocument();
  });

  it('renders AdminEmptyRow with reset and action links', () => {
    render(
      <AdminEmptyRow
        title="No records"
        description="Try another filter."
        resetHref="/admin/orders"
        actionHref="/admin/products/new"
        actionLabel="Add Product"
      />
    );

    expect(screen.getByText('No records')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Clear filters' })).toHaveAttribute(
      'href',
      '/admin/orders'
    );
    expect(screen.getByRole('link', { name: 'Add Product' })).toHaveAttribute(
      'href',
      '/admin/products/new'
    );
  });
});

describe('AdminSidebarNav active state', () => {
  it('keeps Buybacks and Inspections mutually exclusive across dedicated routes', () => {
    expect(isAdminNavItemActive('overview', '/admin')).toBe(true);
    expect(isAdminNavItemActive('overview', '/admin/dashboard')).toBe(true);
    expect(isAdminNavItemActive('products', '/admin/products')).toBe(true);
    expect(isAdminNavItemActive('products', '/admin/products/new')).toBe(false);
    expect(isAdminNavItemActive('add-product', '/admin/products/new')).toBe(true);
    expect(isAdminNavItemActive('analytics', '/admin/analytics')).toBe(true);
    expect(isAdminNavItemActive('buybacks', '/admin/analytics')).toBe(false);
    expect(isAdminNavItemActive('buybacks', '/admin')).toBe(false);
    expect(isAdminNavItemActive('inspections', '/admin')).toBe(false);

    expect(isAdminNavItemActive('buybacks', '/admin/buybacks')).toBe(true);
    expect(isAdminNavItemActive('inspections', '/admin/buybacks')).toBe(false);

    expect(isAdminNavItemActive('buybacks', '/admin/buybacks/req-123')).toBe(true);
    expect(isAdminNavItemActive('inspections', '/admin/buybacks/req-123')).toBe(false);

    expect(isAdminNavItemActive('inspections', '/admin/inspections')).toBe(true);
    expect(isAdminNavItemActive('buybacks', '/admin/inspections')).toBe(false);

    expect(isAdminNavItemActive('inspections', '/admin/inspections/req-123')).toBe(true);
    expect(isAdminNavItemActive('buybacks', '/admin/inspections/req-123')).toBe(false);

    expect(isAdminNavItemActive('repairs', '/admin/repairs')).toBe(true);
    expect(isAdminNavItemActive('repairs', '/admin/repairs/rep-1')).toBe(true);
    expect(isAdminNavItemActive('inspections', '/admin/repairs')).toBe(false);

    expect(isAdminNavItemActive('orders', '/admin/orders/ord-1')).toBe(true);
    expect(isAdminNavItemActive('partners', '/admin/partners')).toBe(true);
    expect(isAdminNavItemActive('sellers', '/admin/sellers')).toBe(true);
    expect(isAdminNavItemActive('sellers', '/admin/sellers/sel-1')).toBe(true);
    expect(isAdminNavItemActive('partners', '/admin/sellers')).toBe(false);
    expect(isAdminNavItemActive('messages', '/admin/messages')).toBe(true);
    expect(isAdminNavItemActive('part-requests', '/admin/part-requests')).toBe(true);
    expect(isAdminNavItemActive('cms', '/admin/cms')).toBe(true);
    expect(isAdminNavItemActive('users', '/admin/users')).toBe(true);
    expect(isAdminNavItemActive('users', '/admin/users/usr-1')).toBe(true);
    expect(isAdminNavItemActive('trash', '/admin/trash')).toBe(true);
    expect(isAdminNavItemActive('settings', '/admin/settings')).toBe(true);
    expect(isAdminNavItemActive('messages', '/admin/part-requests')).toBe(false);
    expect(isAdminNavItemActive('cms', '/admin/buybacks')).toBe(false);
    expect(isAdminNavItemActive('users', '/admin/settings')).toBe(false);
  });

  it('renders all 25 grouped admin navigation items with active red highlight', () => {
    navMocks.pathname = '/admin/buybacks';
    render(<AdminSidebarNav />);

    const expectedLinks: Array<[RegExp, string]> = [
      [/^Dashboard/i, '/admin/dashboard'],
      [/^All Users/i, '/admin/users'],
      [/^Analytics/i, '/admin/analytics'],
      [/^All Products/i, '/admin/products'],
      [/^Add New Product/i, '/admin/products/new'],
      [/^Categories/i, '/admin/categories'],
      [/^Inventory/i, '/admin/inventory'],
      [/^Sellers/i, '/admin/sellers'],
      [/^Reviews/i, '/admin/reviews'],
      [/^All Orders/i, '/admin/orders'],
      [/^Payments/i, '/admin/payments'],
      [/^Delivery Management/i, '/admin/delivery'],
      [/^Refunds/i, '/admin/refunds'],
      [/^Coupons/i, '/admin/coupons'],
      [/^Sell Requests/i, '/admin/buybacks'],
      [/^Inspections & Offers/i, '/admin/inspections'],
      [/^Repairs/i, '/admin/repairs'],
      [/^Part Requests/i, '/admin/part-requests'],
      [/^Partners/i, '/admin/partners'],
      [/^Disputes/i, '/admin/disputes'],
      [/^Messages & Inbox/i, '/admin/messages'],
      [/^Featured & Recent Drops/i, '/admin/homepage'],
      [/^CMS, Banners & FAQs/i, '/admin/cms'],
      [/^Trash Bin/i, '/admin/trash'],
      [/^Admin Settings/i, '/admin/settings'],
    ];

    const allLinks = screen.getAllByRole('link');
    expect(allLinks).toHaveLength(25);
    for (const [labelRe, href] of expectedLinks) {
      const link = screen.getByRole('link', { name: labelRe });
      expect(link).toHaveAttribute('href', href);
    }

    const buybacksLink = screen.getByRole('link', { name: /^Sell Requests/i });
    const inspectionsLink = screen.getByRole('link', { name: /^Inspections & Offers/i });

    expect(buybacksLink).toHaveAttribute('aria-current', 'page');
    expect(buybacksLink.className).toContain('bg-[#A83D42]');
    expect(inspectionsLink).not.toHaveAttribute('aria-current');
    expect(inspectionsLink.className).not.toContain('bg-[#A83D42]');
  });

  it('highlights only Inspections on /admin/inspections and /admin/inspections/[id]', () => {
    navMocks.pathname = '/admin/inspections';
    const { rerender } = render(<AdminSidebarNav />);

    let buybacksLink = screen.getByRole('link', { name: /^Sell Requests/i });
    let inspectionsLink = screen.getByRole('link', { name: /^Inspections & Offers/i });
    expect(inspectionsLink).toHaveAttribute('aria-current', 'page');
    expect(inspectionsLink.className).toContain('bg-[#A83D42]');
    expect(buybacksLink).not.toHaveAttribute('aria-current');

    navMocks.pathname = '/admin/inspections/req-123';
    rerender(<AdminSidebarNav />);
    buybacksLink = screen.getByRole('link', { name: /^Sell Requests/i });
    inspectionsLink = screen.getByRole('link', { name: /^Inspections & Offers/i });
    expect(inspectionsLink).toHaveAttribute('aria-current', 'page');
    expect(buybacksLink).not.toHaveAttribute('aria-current');
  });

  it('highlights only the matching Phase 11 route across messages, part-requests, and cms', () => {
    navMocks.pathname = '/admin/messages';
    const { rerender } = render(<AdminSidebarNav />);
    expect(screen.getByRole('link', { name: /^Messages & Inbox/i })).toHaveAttribute(
      'aria-current',
      'page'
    );
    expect(screen.getByRole('link', { name: /^CMS, Banners & FAQs/i })).not.toHaveAttribute(
      'aria-current'
    );

    navMocks.pathname = '/admin/part-requests';
    rerender(<AdminSidebarNav />);
    expect(screen.getByRole('link', { name: /^Part Requests/i })).toHaveAttribute(
      'aria-current',
      'page'
    );
    expect(screen.getByRole('link', { name: /^Messages & Inbox/i })).not.toHaveAttribute(
      'aria-current'
    );

    navMocks.pathname = '/admin/cms';
    rerender(<AdminSidebarNav />);
    expect(screen.getByRole('link', { name: /^CMS, Banners & FAQs/i })).toHaveAttribute(
      'aria-current',
      'page'
    );
    expect(screen.getByRole('link', { name: /^Part Requests/i })).not.toHaveAttribute(
      'aria-current'
    );
  });

  it('switches active state cleanly across simulated navigation and back/forward', () => {
    navMocks.pathname = '/admin/buybacks';
    const { rerender } = render(<AdminSidebarNav />);

    expect(screen.getByRole('link', { name: /Sell Requests/i })).toHaveAttribute(
      'aria-current',
      'page'
    );

    navMocks.pathname = '/admin/inspections';
    rerender(<AdminSidebarNav />);
    expect(screen.getByRole('link', { name: /Inspections & Offers/i })).toHaveAttribute(
      'aria-current',
      'page'
    );
    expect(screen.getByRole('link', { name: /Sell Requests/i })).not.toHaveAttribute(
      'aria-current'
    );

    navMocks.pathname = '/admin/buybacks';
    rerender(<AdminSidebarNav />);
    expect(screen.getByRole('link', { name: /Sell Requests/i })).toHaveAttribute(
      'aria-current',
      'page'
    );
    expect(screen.getByRole('link', { name: /Inspections & Offers/i })).not.toHaveAttribute(
      'aria-current'
    );
  });
});

describe('NotificationList', () => {
  const sampleItems = [
    {
      id: '11111111-1111-4111-8111-111111111111',
      title: 'Order Confirmed',
      body: 'Order RPO-1 confirmed.',
      entityType: 'order',
      entityId: '22222222-2222-4222-8222-222222222222',
      isRead: false,
      createdAt: '2026-12-27T10:00:00Z',
    },
    {
      id: '33333333-3333-4333-8333-333333333333',
      title: 'Quotation Updated',
      body: 'Check your quote.',
      entityType: 'buyback_request',
      entityId: '44444444-4444-4444-8444-444444444444',
      isRead: true,
      createdAt: '2026-12-26T10:00:00Z',
    },
  ];

  beforeEach(() => {
    vi.clearAllMocks();
    actionMocks.markNotificationReadAction.mockResolvedValue({
      status: 'success',
      updatedCount: 1,
      message: 'Marked as read.',
    });
    actionMocks.markAllNotificationsReadAction.mockResolvedValue({
      status: 'success',
      updatedCount: 1,
      message: 'Marked 1 notification as read.',
    });
  });

  it('filters unread items and updates count when marking one read', async () => {
    render(<NotificationList items={sampleItems} />);

    expect(screen.getByText('All (2)')).toBeInTheDocument();
    expect(screen.getByText('Unread (1)')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Unread (1)' }));
    expect(screen.getByText('Order Confirmed')).toBeInTheDocument();
    expect(screen.queryByText('Quotation Updated')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Mark as read' }));
    await waitFor(() => {
      expect(actionMocks.markNotificationReadAction).toHaveBeenCalledWith(sampleItems[0].id);
      expect(screen.getByText('Unread (0)')).toBeInTheDocument();
      expect(screen.getByText('You are all caught up')).toBeInTheDocument();
    });
  });

  it('marks all notifications read cleanly', async () => {
    render(<NotificationList items={sampleItems} />);
    fireEvent.click(screen.getByRole('button', { name: 'Mark all read' }));

    await waitFor(() => {
      expect(actionMocks.markAllNotificationsReadAction).toHaveBeenCalledTimes(1);
      expect(screen.getByText('Unread (0)')).toBeInTheDocument();
    });
  });
});
