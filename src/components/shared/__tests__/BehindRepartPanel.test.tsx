import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { BehindRepartPanel } from '@/components/shared/BehindRepartPanel';

function dispatchPointer(type: string, clientX: number, clientY: number) {
  act(() => {
    const event = new Event(type, { bubbles: true, cancelable: true });
    Object.defineProperties(event, {
      clientX: { value: clientX },
      clientY: { value: clientY },
      button: { value: 0 },
      pointerType: { value: 'mouse' },
    });
    window.dispatchEvent(event);
  });
}

describe('BehindRepartPanel (left-edge progressive blur drawer)', () => {
  it('renders no visible floating handle and opens via left-edge rightward drag with progressive blur and real portraits', async () => {
    render(<BehindRepartPanel />);

    // Dialog is initially absent
    expect(screen.queryByRole('dialog', { name: /behind repart/i })).toBeNull();

    // Vertical scroll gesture near left edge must NOT trigger the panel
    dispatchPointer('pointerdown', 6, 300);
    dispatchPointer('pointermove', 14, 390);
    dispatchPointer('pointerup', 14, 390);
    expect(screen.queryByRole('dialog', { name: /behind repart/i })).toBeNull();

    // Start horizontal left-to-right drag and check progressive backdrop blur mid-slide
    dispatchPointer('pointerdown', 5, 300);
    dispatchPointer('pointermove', 120, 304);

    const midBackdrop = screen.getByTestId('behind-repart-backdrop');
    expect(midBackdrop.style.backdropFilter).toMatch(/blur\([1-9]/);

    // Complete drag past 28% threshold and release -> snaps open
    dispatchPointer('pointermove', 260, 306);
    dispatchPointer('pointerup', 260, 306);

    const dialog = await screen.findByRole('dialog', { name: /behind repart/i });
    expect(dialog).toBeInTheDocument();
    expect(screen.getByText('Atik Hasan')).toBeInTheDocument();
    expect(screen.getByText('MD Samiul Haque Mahin')).toBeInTheDocument();
    expect(screen.getByText(/Portfolio · Coming soon/i)).toBeInTheDocument();

    // Verify real portrait images are rendered
    const atikImg = screen.getByAltText('Portrait of Atik Hasan');
    const mahinImg = screen.getByAltText('Portrait of MD Samiul Haque Mahin');
    expect(atikImg.getAttribute('src')).toContain('atik-hasan.jpg');
    expect(mahinImg.getAttribute('src')).toContain('samiul-mahin.jpg');

    // Verify exact safe social links
    const links = screen.getAllByRole('link');
    const hrefs = links.map((l) => l.getAttribute('href'));
    expect(hrefs).toContain('https://github.com/atik0ne2042');
    expect(hrefs).toContain('https://atikhasan.vercel.app');
    expect(hrefs).toContain('https://www.facebook.com/share/1AAvWMycNs/?mibextid=wwXIfr');
    expect(hrefs).toContain('mailto:atikhasan.io2042@gmail.com');
    expect(hrefs).toContain('https://github.com/MohammedNoor1234');
    expect(hrefs).toContain('https://www.facebook.com/SamiulMahin62446');
    expect(hrefs).toContain('https://www.youtube.com/@xorcystz');
    expect(hrefs).toContain('mailto:mahi00373@gmail.com');

    for (const link of links) {
      const href = link.getAttribute('href') ?? '';
      if (href.startsWith('https://')) {
        expect(link).toHaveAttribute('target', '_blank');
        expect(link).toHaveAttribute('rel', 'noopener noreferrer');
      } else {
        expect(href.startsWith('mailto:')).toBe(true);
      }
    }

    // Close via Escape
    fireEvent.keyDown(window, { key: 'Escape' });
    await waitFor(() => {
      expect(screen.queryByRole('dialog', { name: /behind repart/i })).toBeNull();
    });
  });

function dispatchElementPointer(
  el: Element,
  type: string,
  clientX: number,
  clientY: number
) {
  act(() => {
    const event = new Event(type, { bubbles: true, cancelable: true });
    Object.defineProperties(event, {
      clientX: { value: clientX },
      clientY: { value: clientY },
      button: { value: 0 },
      pointerType: { value: 'mouse' },
    });
    el.dispatchEvent(event);
  });
}

  it('closes cleanly via reverse leftward drag inside the panel', async () => {
    render(<BehindRepartPanel />);

    // Open via keyboard-only trigger
    fireEvent.click(screen.getByRole('button', { name: /open behind repart creator credits/i }));
    const drawer = await screen.findByTestId('behind-repart-drawer');

    // Drag right-to-left past snap-close threshold
    dispatchElementPointer(drawer, 'pointerdown', 400, 250);
    dispatchElementPointer(drawer, 'pointermove', 160, 255);
    dispatchElementPointer(drawer, 'pointerup', 160, 255);

    await waitFor(() => {
      expect(screen.queryByRole('dialog', { name: /behind repart/i })).toBeNull();
    });
  });
});
