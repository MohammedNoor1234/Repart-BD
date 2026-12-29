import { act } from 'react';
import { hydrateRoot, type Root } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';

function installBrowserShims(prefersReducedMotion: boolean) {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    configurable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches: query.includes('prefers-reduced-motion') ? prefersReducedMotion : false,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  });

  if (typeof globalThis.IntersectionObserver === 'undefined') {
    globalThis.IntersectionObserver = class IntersectionObserver {
      readonly root = null;
      readonly rootMargin = '0px';
      readonly thresholds: ReadonlyArray<number> = [0];
      observe() {}
      unobserve() {}
      disconnect() {}
      takeRecords(): IntersectionObserverEntry[] {
        return [];
      }
    };
  }
}

describe('Homepage Framer Motion hydration parity', () => {
  const roots: Root[] = [];
  const containers: HTMLElement[] = [];

  afterEach(() => {
    while (roots.length > 0) {
      const root = roots.pop();
      act(() => {
        root?.unmount();
      });
    }
    while (containers.length > 0) {
      containers.pop()?.remove();
    }
    vi.restoreAllMocks();
    vi.resetModules();
  });

  it('hydrates hero, sustainability diagram, and ecosystem loop without mismatches under reduced motion', async () => {
    installBrowserShims(true);
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const recoverableErrors: unknown[] = [];

    const { MotionProvider } = await import('@/components/motion/MotionPrimitives');
    const { ExplodedDeviceHero } = await import('@/components/home/ExplodedDeviceHero');
    const { SustainabilityDiagram } = await import('@/components/home/SustainabilityDiagram');
    const { EcosystemLoop } = await import('@/components/home/EcosystemLoop');

    const tree = (
      <MotionProvider>
        <ExplodedDeviceHero />
        <SustainabilityDiagram />
        <EcosystemLoop />
      </MotionProvider>
    );

    const ssrHtml = renderToString(tree);
    expect(ssrHtml).toContain('opacity:0.001');
    expect(ssrHtml).toContain('scaleX(0)');

    const container = document.createElement('div');
    container.innerHTML = ssrHtml;
    document.body.appendChild(container);
    containers.push(container);

    let root: Root | undefined;
    await act(async () => {
      root = hydrateRoot(container, tree, {
        onRecoverableError: (err) => recoverableErrors.push(err),
      });
    });
    if (root) roots.push(root);

    const hydrationErrors = errorSpy.mock.calls
      .map((args) => args.map(String).join(' '))
      .filter((msg) => /hydrat|did not match|mismatch/i.test(msg));

    expect(recoverableErrors).toEqual([]);
    expect(hydrationErrors).toEqual([]);
  }, 15_000);

  it('hydrates without mismatches when reduced motion is off', async () => {
    installBrowserShims(false);
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const recoverableErrors: unknown[] = [];

    const { MotionProvider } = await import('@/components/motion/MotionPrimitives');
    const { ExplodedDeviceHero } = await import('@/components/home/ExplodedDeviceHero');
    const { SustainabilityDiagram } = await import('@/components/home/SustainabilityDiagram');
    const { EcosystemLoop } = await import('@/components/home/EcosystemLoop');

    const tree = (
      <MotionProvider>
        <ExplodedDeviceHero />
        <SustainabilityDiagram />
        <EcosystemLoop />
      </MotionProvider>
    );

    const ssrHtml = renderToString(tree);
    const container = document.createElement('div');
    container.innerHTML = ssrHtml;
    document.body.appendChild(container);
    containers.push(container);

    let root: Root | undefined;
    await act(async () => {
      root = hydrateRoot(container, tree, {
        onRecoverableError: (err) => recoverableErrors.push(err),
      });
    });
    if (root) roots.push(root);

    const hydrationErrors = errorSpy.mock.calls
      .map((args) => args.map(String).join(' '))
      .filter((msg) => /hydrat|did not match|mismatch/i.test(msg));

    expect(recoverableErrors).toEqual([]);
    expect(hydrationErrors).toEqual([]);
  }, 15_000);
});
