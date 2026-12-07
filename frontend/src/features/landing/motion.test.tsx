import { act, fireEvent, render, screen } from '@testing-library/react';
import { useRef } from 'react';
import { renderToString } from 'react-dom/server';
import { I18nextProvider } from 'react-i18next';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

import { createI18n } from '@/lib/i18n';

import { MotionProvider, MotionToggle, useAmbientMotion } from './motion';

/** A region that says whether it may move, as the hero and the marquee ask. */
function Region() {
  const region = useRef<HTMLDivElement>(null);
  const isRunning = useAmbientMotion(region);
  return <div ref={region} data-testid="region" data-running={String(isRunning)} />;
}

const page = (
  <I18nextProvider i18n={createI18n('en')}>
    <MotionProvider>
      <Region />
      <MotionToggle />
    </MotionProvider>
  </I18nextProvider>
);

const show = () => render(page);

let isReduced = false;
const listeners = new Set<() => void>();

beforeAll(() => {
  // jsdom has neither, and the region must count as on screen.
  vi.stubGlobal('matchMedia', (query: string) => ({
    get matches() {
      return query.includes('reduce') && isReduced;
    },
    addEventListener: (_: string, listener: () => void) => listeners.add(listener),
    removeEventListener: (_: string, listener: () => void) => listeners.delete(listener),
  }));
  vi.stubGlobal('IntersectionObserver', undefined);
});

afterEach(() => {
  isReduced = false;
  vi.stubGlobal('IntersectionObserver', undefined);
  vi.restoreAllMocks();
});

afterAll(() => vi.unstubAllGlobals());

const running = () => screen.getByTestId('region').dataset['running'];

describe('the front page’s motion (PD-218, WCAG 2.2.2)', () => {
  it('runs in a visible tab, on screen, for a visitor who hasn’t asked for less', () => {
    show();
    expect(running()).toBe('true');
  });

  it('stops when the visitor pauses it, and the button offers to play it again', () => {
    show();
    fireEvent.click(screen.getByRole('button', { name: 'Pause motion' }));
    expect(running()).toBe('false');
    fireEvent.click(screen.getByRole('button', { name: 'Play motion' }));
    expect(running()).toBe('true');
  });

  it('never runs when the system asks for reduced motion, even as the page is open', () => {
    show();
    act(() => {
      isReduced = true;
      for (const listener of listeners) listener();
    });
    expect(running()).toBe('false');
  });

  it('stops while the tab is hidden', () => {
    show();
    const visibility = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });
    expect(running()).toBe('false');
    visibility.mockReturnValue('visible');
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });
    expect(running()).toBe('true');
  });

  it('runs only while its region is on the screen', () => {
    type Observed = (entries: { isIntersecting: boolean }[]) => void;
    let observed: Observed = () => undefined;
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        constructor(callback: Observed) {
          observed = callback;
        }
        observe() {}
        disconnect() {}
      },
    );
    show();
    expect(running()).toBe('false');
    act(() => observed([{ isIntersecting: true }]));
    expect(running()).toBe('true');
    act(() => observed([{ isIntersecting: false }]));
    expect(running()).toBe('false');
  });

  it('serves the pause disabled, so it waits for the script that works it', () => {
    const html = renderToString(page);
    expect(html).toMatch(/<button[^>]*disabled/);
    expect(html).toContain('data-running="false"');
  });
});
