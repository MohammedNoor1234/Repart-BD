import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  pathname: '/',
}));

vi.mock('next/navigation', () => ({
  usePathname: () => mocks.pathname,
}));

vi.mock('@/lib/ai-support/actions', () => ({
  escalateSupportChatAction: vi.fn(),
}));

import {
  FloatingSupportWidget,
  shouldHideFloatingSupport,
} from '@/components/support/FloatingSupportWidget';

describe('FloatingSupportWidget', () => {
  beforeEach(() => {
    mocks.pathname = '/';
  });

  it('hides cleanly on /admin, /auth/*, and full-page /support routes', () => {
    expect(shouldHideFloatingSupport('/admin')).toBe(true);
    expect(shouldHideFloatingSupport('/admin/orders')).toBe(true);
    expect(shouldHideFloatingSupport('/auth/login')).toBe(true);
    expect(shouldHideFloatingSupport('/auth/signup')).toBe(true);
    expect(shouldHideFloatingSupport('/support')).toBe(true);

    expect(shouldHideFloatingSupport('/')).toBe(false);
    expect(shouldHideFloatingSupport('/parts')).toBe(false);
    expect(shouldHideFloatingSupport('/dashboard')).toBe(false);

    mocks.pathname = '/admin/orders';
    const { container } = render(<FloatingSupportWidget configuredProvider="knowledge_base" />);
    expect(container.firstChild).toBeNull();
  });

  it('opens the shared SupportAssistantClient dialog and closes via Escape and close button', () => {
    render(<FloatingSupportWidget configuredProvider="knowledge_base" />);

    const launcher = screen.getByRole('button', { name: /open support assistant/i });
    expect(launcher).toHaveAttribute('aria-expanded', 'false');

    fireEvent.click(launcher);
    expect(screen.getByRole('dialog', { name: /repart bd support assistant/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /full page/i })).toHaveAttribute('href', '/support');
    expect(screen.getByLabelText(/ask the support assistant/i)).toBeInTheDocument();

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('dialog', { name: /repart bd support assistant/i })).toBeNull();

    fireEvent.click(launcher);
    fireEvent.click(screen.getByRole('button', { name: /close support chat/i }));
    expect(screen.queryByRole('dialog', { name: /repart bd support assistant/i })).toBeNull();
  });
});
