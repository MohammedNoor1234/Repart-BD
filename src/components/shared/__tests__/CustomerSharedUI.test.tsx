import { render, screen } from '@testing-library/react';
import { Package } from 'lucide-react';
import { describe, expect, it } from 'vitest';
import { EmptyState } from '@/components/shared/EmptyState';
import { StatusProgressBar } from '@/components/shared/StatusProgressBar';

describe('StatusProgressBar', () => {
  it('renders accessible steps with aria-current on the active step', () => {
    render(
      <StatusProgressBar
        label="Order fulfillment progress"
        steps={[
          { key: 'placed', label: 'Placed', state: 'done' },
          { key: 'confirmed', label: 'Confirmed', state: 'current' },
          { key: 'shipped', label: 'Shipped', state: 'upcoming' },
        ]}
      />
    );

    const nav = screen.getByRole('navigation', { name: 'Order fulfillment progress' });
    expect(nav).toBeInTheDocument();

    const items = screen.getAllByRole('listitem');
    expect(items).toHaveLength(3);
    expect(items[0]).not.toHaveAttribute('aria-current');
    expect(items[1]).toHaveAttribute('aria-current', 'step');
    expect(items[2]).not.toHaveAttribute('aria-current');
    expect(screen.getByText('Confirmed')).toBeInTheDocument();
  });

  it('renders stopped steps without marking them as current', () => {
    render(
      <StatusProgressBar
        label="Buyback progress"
        steps={[
          { key: 'submitted', label: 'Submitted', state: 'done' },
          { key: 'offer', label: 'Declined', state: 'stopped' },
        ]}
      />
    );

    const items = screen.getAllByRole('listitem');
    expect(items[1]).not.toHaveAttribute('aria-current');
    expect(screen.getByText('Declined')).toBeInTheDocument();
  });
});

describe('EmptyState', () => {
  it('renders title, description, and optional CTA link', () => {
    render(
      <EmptyState
        icon={Package}
        title="No orders yet"
        description="Browse spare parts to place your first order."
        actionLabel="Explore Marketplace"
        actionHref="/parts"
      />
    );

    expect(screen.getByText('No orders yet')).toBeInTheDocument();
    expect(screen.getByText('Browse spare parts to place your first order.')).toBeInTheDocument();
    const link = screen.getByRole('link', { name: /Explore Marketplace/i });
    expect(link).toHaveAttribute('href', '/parts');
  });

  it('omits the action link when action props are not provided', () => {
    render(
      <EmptyState
        icon={Package}
        title="Empty list"
        description="Nothing to display right now."
      />
    );

    expect(screen.queryByRole('link')).toBeNull();
  });
});
