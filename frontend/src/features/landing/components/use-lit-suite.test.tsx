import { act, fireEvent, render, renderHook, screen } from '@testing-library/react';
import { useRef } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { driftAt, tiltFrom, useLitSuite, useOpened } from './use-lit-suite';

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('the lit suite (PD-218)', () => {
  it('leans away from the pointer’s corner, at most 6° each way, with the light under it', () => {
    expect(tiltFrom(0.5, 0.5)).toEqual({ rx: 0, ry: 0, lx: 0.5, ly: 0.5 });
    expect(tiltFrom(1, 0)).toEqual({ rx: 5, ry: 6, lx: 1, ly: 0 });
    expect(tiltFrom(0, 1)).toEqual({ rx: -5, ry: -6, lx: 0, ly: 1 });
  });

  it('keeps a pointer outside the picture to its edge', () => {
    expect(tiltFrom(-3, 9)).toEqual(tiltFrom(0, 1));
  });

  it('lets the light drift inside the picture, leaning less than a pointer would', () => {
    for (let ms = 0; ms < 60_000; ms += 777) {
      const light = driftAt(ms);
      expect(light.lx).toBeGreaterThanOrEqual(0);
      expect(light.lx).toBeLessThanOrEqual(1);
      expect(light.ly).toBeGreaterThanOrEqual(0);
      expect(light.ly).toBeLessThanOrEqual(1);
      expect(Math.abs(light.ry)).toBeLessThanOrEqual(6 * 0.6);
    }
  });
});

/** A picture lit while `isActive`, 100 px square at the window's corner. */
function Suite({ isActive }: { isActive: boolean }) {
  const stage = useRef<HTMLDivElement>(null);
  useLitSuite(stage, isActive);
  return <div ref={stage} data-testid="suite" />;
}

describe('the light on the suite, frame by frame', () => {
  const lean = () => Number.parseFloat(screen.getByTestId('suite').style.getPropertyValue('--ry'));
  const wait = (ms: number) =>
    act(() => {
      vi.advanceTimersByTime(ms);
    });

  function light(isActive: boolean) {
    vi.useFakeTimers({ toFake: ['requestAnimationFrame', 'cancelAnimationFrame', 'performance'] });
    const view = render(<Suite isActive={isActive} />);
    const suite = screen.getByTestId('suite');
    vi.spyOn(suite, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 100, 100));
    return view;
  }

  it('writes nothing while the motion may not run', () => {
    light(false);
    wait(1000);
    expect(screen.getByTestId('suite').style.getPropertyValue('--ry')).toBe('');
  });

  it('stops where it is when the motion is paused', () => {
    const { rerender } = light(true);
    wait(1000);
    expect(Number.isNaN(lean())).toBe(false);
    rerender(<Suite isActive={false} />);
    const held = lean();
    wait(5000);
    expect(lean()).toBe(held);
  });

  it('follows the pointer, then lets the light drift once it has been still a while', () => {
    light(true);
    fireEvent.pointerMove(screen.getByTestId('suite'), { clientX: 100, clientY: 0 });
    wait(2400);
    expect(lean()).toBeGreaterThan(5.9);
    wait(2600);
    expect(Math.abs(lean())).toBeLessThanOrEqual(6 * 0.6 + 0.01);
  });
});

/** An animation as the browser reports it, whose end the test decides. */
class FakeCSSAnimation {
  constructor(
    readonly animationName: string,
    readonly finished: Promise<unknown>,
  ) {}
}

function picturePlaying(...animations: FakeCSSAnimation[]) {
  vi.stubGlobal('CSSAnimation', FakeCSSAnimation);
  const picture = document.createElement('div');
  // The opening's moves are all on the picture's descendants, so only a look into the subtree sees them.
  Object.defineProperty(picture, 'getAnimations', {
    value: (options?: GetAnimationsOptions) => (options?.subtree ? animations : []),
  });
  return renderHook(() => useOpened(useRef(picture)));
}

/** An animation's end, which the test brings about: run to its close or cut short. */
function ending() {
  let end = () => {};
  let cut = () => {};
  const finished = new Promise<void>((done, cancel) => {
    end = done;
    cut = () => cancel(new Error('cancelled'));
  });
  return { finished, end, cut };
}

const settle = () => act(async () => {});

describe('the Unsealing’s end', () => {
  it('counts as over at once where nothing plays', async () => {
    const { result } = renderHook(() => useOpened(useRef(document.createElement('div'))));
    await settle();
    expect(result.current).toBe(true);
  });

  it('never counts as open without a picture', async () => {
    const { result } = renderHook(() => useOpened(useRef<HTMLDivElement>(null)));
    await settle();
    expect(result.current).toBe(false);
  });

  it.each([
    ['card-rise', 'unfold'],
    ['unfold', 'card-rise'],
  ])(
    'waits for both the cards’ rise and the tools’ unfold (%s ending first), never the foil’s endless sheen',
    async (first, second) => {
      const moves = { [first]: ending(), [second]: ending() };
      const { result } = picturePlaying(
        ...Object.entries(moves).map(([name, move]) => new FakeCSSAnimation(name, move.finished)),
        new FakeCSSAnimation('sheen', new Promise(() => {})),
      );
      moves[first]?.end();
      await settle();
      expect(result.current).toBe(false);
      moves[second]?.end();
      await settle();
      expect(result.current).toBe(true);
    },
  );

  it('counts a move cut short as ended, but still waits for the others', async () => {
    const rise = ending();
    const unfold = ending();
    const { result } = picturePlaying(
      new FakeCSSAnimation('card-rise', rise.finished),
      new FakeCSSAnimation('unfold', unfold.finished),
    );
    unfold.cut();
    await settle();
    expect(result.current).toBe(false);
    rise.end();
    await settle();
    expect(result.current).toBe(true);
  });

  it('opens all the same when every move is cut short', async () => {
    const rise = ending();
    const { result } = picturePlaying(new FakeCSSAnimation('card-rise', rise.finished));
    rise.cut();
    await settle();
    expect(result.current).toBe(true);
  });
});
