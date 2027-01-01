import { fireEvent, render, screen } from '@testing-library/react';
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

describe('SiteHeader strict customer/admin separation & clean layout', () => {
  it('never exposes /admin links or top-bar Dashboard/Sell Device buttons, placing Dashboard inside the 3-bar menu', () => {
    render(
      <SiteHeader
        brand={TEST_BRAND}
        dataSource="supabase"
        isAuthenticated
        isStaff
        isAdmin
      />
    );

    // Top bar stays minimal: no Admin, Dashboard, or Sell Device buttons outside the drawer
    expect(screen.queryByRole('link', { name: 'Admin' })).toBeNull();
    expect(screen.queryByRole('link', { name: 'Dashboard' })).toBeNull();
    expect(screen.queryByRole('link', { name: 'Sell Device' })).toBeNull();

    // Open the 3-bar menu drawer to verify Dashboard & Profile links
    const menuToggles = screen.getAllByRole('button', { name: /open navigation menu/i });
    fireEvent.click(menuToggles[0]);

    const dashboardLink = screen.getByRole('link', { name: 'Dashboard' });
    expect(dashboardLink).toHaveAttribute('href', '/dashboard');
    expect(screen.getByRole('link', { name: 'My Profile' })).toHaveAttribute('href', '/profile');
    expect(screen.queryByRole('link', { name: 'Admin' })).toBeNull();
  });

  it('hides Account Access and Open Dashboard in Services dropdown when authenticated', () => {
    render(
      <SiteHeader
        brand={TEST_BRAND}
        dataSource="supabase"
        isAuthenticated
        isStaff={false}
        isAdmin={false}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: /services/i }));
    expect(screen.queryByText('Account Access')).toBeNull();
    expect(screen.queryByText('Create Free Account')).toBeNull();
    expect(screen.queryByText('Open Dashboard')).toBeNull();
    expect(screen.queryByText(/explore everything publicly/i)).toBeNull();
    expect(screen.getByText('Sell Electronics')).toBeInTheDocument();
  });

  it('shows Account Access and Create Free Account CTA in Services dropdown when signed out', () => {
    render(
      <SiteHeader
        brand={TEST_BRAND}
        dataSource="supabase"
        isAuthenticated={false}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: /services/i }));
    expect(screen.getByText('Account Access')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Create Free Account' })).toHaveAttribute(
      'href',
      '/auth/signup'
    );
    expect(screen.queryByText('Open Dashboard')).toBeNull();
  });
});
