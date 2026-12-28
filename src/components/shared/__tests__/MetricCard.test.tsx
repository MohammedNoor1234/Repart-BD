import { fireEvent, render, screen } from '@testing-library/react';
import { Package } from 'lucide-react';
import { describe, expect, it, vi } from 'vitest';
import { MetricCard } from '@/components/shared/MetricCard';

describe('MetricCard', () => {
  it('renders genuine zero count without error styling', () => {
    render(<MetricCard label="Open Refunds" value={0} hint="No pending claims" icon={Package} />);

    expect(screen.getByText('Open Refunds')).toBeInTheDocument();
    const val = screen.getByText('0');
    expect(val).toBeInTheDocument();
    expect(val.className).toContain('text-[#171717]');
    expect(val.className).not.toContain('text-[#8E2F34]');
    expect(screen.getByText('No pending claims')).toBeInTheDocument();
  });

  it('renders em-dash and error styling when value is null (query failure)', () => {
    render(<MetricCard label="Orders" value={null} hint="Unavailable right now" />);

    const dash = screen.getByText('—');
    expect(dash).toBeInTheDocument();
    expect(dash.className).toContain('text-[#8E2F34]');
    expect(screen.getByText('Unavailable right now').className).toContain('text-[#8E2F34]');
  });

  it('renders error styling when hasError is true even with a numeric value', () => {
    render(<MetricCard label="Messages" value={2} hasError hint="Partial data" />);

    expect(screen.getByText('2').className).toContain('text-[#8E2F34]');
  });

  it('applies highlight styling for attention-requiring metrics', () => {
    render(<MetricCard label="Pending Quotes" value={4} highlight hint="Review required" />);

    expect(screen.getByText('4').className).toContain('text-[#8E2F34]');
    expect(screen.getByText('Review required').className).toContain('text-[#A83D42]');
  });

  it('renders as a link when href is provided', () => {
    render(<MetricCard label="Buybacks" value={3} href="/admin/buybacks" size="compact" />);

    const link = screen.getByRole('link', { name: /Buybacks/i });
    expect(link).toHaveAttribute('href', '/admin/buybacks');
    expect(link).toHaveTextContent('3');
  });

  it('renders as a button and handles click when onClick is provided', () => {
    const onClick = vi.fn();
    render(<MetricCard label="Part Requests" value={1} onClick={onClick} />);

    const button = screen.getByRole('button', { name: /Part Requests/i });
    fireEvent.click(button);
    expect(onClick).toHaveBeenCalledTimes(1);
  });
});
