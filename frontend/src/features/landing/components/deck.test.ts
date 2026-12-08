import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { RIFFLE_MS, riffleOrder, useRiffle } from './deck';

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

const wait = (ms: number) =>
  act(() => {
    vi.advanceTimersByTime(ms);
  });

/** Waits as long as the CSS moves take, roughly; any wait under an interval would do. */
const LIFTING_MS = 600;
const SETTLING_MS = 700;

/** The riffle, free to run unless told otherwise. */
const riffling = (isActive = true) =>
  renderHook(({ isActive }) => useRiffle(isActive), { initialProps: { isActive } });

describe('the hero’s deck (PD-218)', () => {
  it('sends the front invitation to the back and brings the next forward', () => {
    expect(riffleOrder([0, 1, 2, 3])).toEqual([1, 2, 3, 0]);
    expect(riffleOrder([])).toEqual([]);
  });

  it('lifts the front invitation once an interval has passed, and turns nothing over yet', () => {
    const { result } = riffling();
    wait(RIFFLE_MS - 1);
    expect(result.current.dealing).toBeNull();
    wait(1);
    expect(result.current).toMatchObject({
      order: [0, 1, 2, 3],
      step: 0,
      dealing: { card: 0, move: 'lift' },
    });
  });

  it('once lifted away, sends it to the back as the next comes forward', () => {
    const { result } = riffling();
    wait(RIFFLE_MS);
    act(() => result.current.onLifted());
    expect(result.current).toMatchObject({
      order: [1, 2, 3, 0],
      step: 1,
      dealing: { card: 0, move: 'settle' },
    });
  });

  it('lets it settle, then lifts the next one an interval after the swap, not after the lift or the settling', () => {
    const { result } = riffling();
    wait(RIFFLE_MS);
    wait(LIFTING_MS);
    act(() => result.current.onLifted());
    wait(SETTLING_MS);
    act(() => result.current.onSettled());
    expect(result.current.dealing).toBeNull();
    wait(RIFFLE_MS - SETTLING_MS - 1);
    expect(result.current.dealing).toBeNull();
    wait(1);
    expect(result.current.dealing).toEqual({ card: 1, move: 'lift' });
  });

  it('ignores a lift’s end while nothing lifts', () => {
    const { result } = riffling();
    act(() => result.current.onLifted());
    expect(result.current).toMatchObject({ order: [0, 1, 2, 3], step: 0, dealing: null });
  });

  it('ignores a settle’s end while the card still lifts', () => {
    const { result } = riffling();
    wait(RIFFLE_MS);
    act(() => result.current.onSettled());
    expect(result.current.dealing).toEqual({ card: 0, move: 'lift' });
  });

  it('turns the stack over once for a lift, however often its end is heard', () => {
    const { result } = riffling();
    wait(RIFFLE_MS);
    act(() => result.current.onLifted());
    act(() => result.current.onLifted());
    expect(result.current).toMatchObject({
      order: [1, 2, 3, 0],
      step: 1,
      dealing: { card: 0, move: 'settle' },
    });
  });

  it('turns over a lift begun before a pause only when its animation ends', () => {
    const { result, rerender } = riffling();
    wait(RIFFLE_MS);
    rerender({ isActive: false });
    wait(RIFFLE_MS * 3);
    expect(result.current).toMatchObject({ step: 0, dealing: { card: 0, move: 'lift' } });
    rerender({ isActive: true });
    wait(RIFFLE_MS * 3);
    expect(result.current).toMatchObject({ step: 0, dealing: { card: 0, move: 'lift' } });
    act(() => result.current.onLifted());
    expect(result.current).toMatchObject({ order: [1, 2, 3, 0], step: 1 });
  });

  it('holds still while the motion may not run, and goes on from where it stopped', () => {
    const { result, rerender } = riffling(false);
    wait(RIFFLE_MS * 3);
    expect(result.current.dealing).toBeNull();
    rerender({ isActive: true });
    wait(RIFFLE_MS - 1);
    expect(result.current.dealing).toBeNull();
    wait(1);
    expect(result.current.dealing).toEqual({ card: 0, move: 'lift' });
  });

  it('lifts nothing once stopped with its interval running, and resumes from the same card', () => {
    const { result, rerender } = riffling();
    wait(RIFFLE_MS);
    act(() => result.current.onLifted());
    act(() => result.current.onSettled());
    wait(RIFFLE_MS - 1);
    rerender({ isActive: false });
    wait(RIFFLE_MS * 3);
    expect(result.current).toMatchObject({ order: [1, 2, 3, 0], step: 1, dealing: null });
    rerender({ isActive: true });
    wait(RIFFLE_MS - 1);
    expect(result.current.dealing).toBeNull();
    wait(1);
    expect(result.current.dealing).toEqual({ card: 1, move: 'lift' });
  });
});
