import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

vi.mock('next/navigation', () => ({
  usePathname: () => '/',
}));

vi.mock('@/components/cart/CartProvider', () => ({
  useCart: () => ({ totalCount: 0, openDrawer: vi.fn() }),
}));

vi.mock('@/components/wishlist/WishlistProvider', () => ({
  useWishlist: () => ({ count: 0, openDrawer: vi.fn(), hasItem: () => false, toggleItem: vi.fn() }),
}));

import { SiteHeader } from '@/components/layout/SiteHeader';
import type { BrandSettings } from '@/types/domain';

const TEST_BRAND: BrandSettings = {
  name: 'RePart BD',
  tagline: 'Old Electronics. Useful Parts. Less Waste.',
  supportingMessage: 'Test',
  hubAddress: 'Mirpur-10, Dhaka',
  supportEmail: 'support@repartbd.example',
  supportPhone: '+880 1700-000000',
  operatingHours: 'Sat-Thu 10am-7pm',
};

describe('SiteHeader role-aware Dashboard home routing', () => {
  it('points Dashboard straight to /admin and hides duplicate Admin pill for admin users', () => {
    render(
      <SiteHeader
        brand={TEST_BRAND}
        dataSource="supabase"
        isAuthenticated
        isStaff
        isAdmin
      />
    );

    const dashboardLink = screen.getByRole('link', { name: 'Dashboard' });
    expect(dashboardLink).toHaveAttribute('href', '/admin');
    expect(screen.queryByRole('link', { name: 'Admin' })).toBeNull();
  });

  it('hides the public Admin pill for technicians while keeping Dashboard pointing to /dashboard', () => {
    render(
      <SiteHeader
        brand={TEST_BRAND}
        dataSource="supabase"
        isAuthenticated
        isStaff
        isAdmin={false}
      />
    );

    expect(screen.getByRole('link', { name: 'Dashboard' })).toHaveAttribute('href', '/dashboard');
    expect(screen.queryByRole('link', { name: 'Admin' })).toBeNull();
  });

  it('points Dashboard to /dashboard and hides Admin link for customers', () => {
    render(
      <SiteHeader
        brand={TEST_BRAND}
        dataSource="supabase"
        isAuthenticated
        isStaff={false}
        isAdmin={false}
      />
    );

    expect(screen.getByRole('link', { name: 'Dashboard' })).toHaveAttribute('href', '/dashboard');
    expect(screen.queryByRole('link', { name: 'Admin' })).toBeNull();
  });
});
