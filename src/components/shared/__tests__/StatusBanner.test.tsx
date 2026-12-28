import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { StatusBanner } from '@/components/shared/StatusBanner';

describe('StatusBanner', () => {
  it('renders nothing when idle or message is missing', () => {
    const { container: idle } = render(<StatusBanner state={{ status: 'idle', message: 'Hi' }} />);
    expect(idle.firstChild).toBeNull();

    const { container: empty } = render(<StatusBanner state={{ status: 'success' }} />);
    expect(empty.firstChild).toBeNull();
  });

  it('renders success banner with status role and sage styling', () => {
    render(<StatusBanner state={{ status: 'success', message: 'Saved cleanly.' }} radius="xl" />);
    const el = screen.getByRole('status');
    expect(el).toHaveTextContent('Saved cleanly.');
    expect(el.className).toContain('rounded-xl');
    expect(el.className).toContain('items-center');
    expect(el.className).toContain('p-3');
    expect(el.className).toContain('text-[#2F4430]');
  });

  it('renders error banner with alert role and compact/start variants', () => {
    render(
      <StatusBanner
        state={{ status: 'error', message: 'Invalid input.' }}
        size="compact"
        radius="lg"
        align="start"
      />
    );
    const el = screen.getByRole('alert');
    expect(el).toHaveTextContent('Invalid input.');
    expect(el.className).toContain('rounded-lg');
    expect(el.className).toContain('items-start');
    expect(el.className).toContain('p-2.5');
    expect(el.className).toContain('text-[#8E2F34]');
  });
});
