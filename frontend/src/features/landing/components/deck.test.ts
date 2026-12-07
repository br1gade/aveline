import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { RIFFLE_MS, riffleOrder, useRiffle } from './deck';

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe('the hero’s deck (PD-218)', () => {
  it('sends the front invitation to the back and brings the next forward', () => {
    expect(riffleOrder([0, 1, 2, 3])).toEqual([1, 2, 3, 0]);
    expect(riffleOrder([])).toEqual([]);
  });

  it('riffles once each interval while it may, dealing the card that was in front', () => {
    const { result } = renderHook(() => useRiffle(true));
    act(() => {
      vi.advanceTimersByTime(RIFFLE_MS - 1);
    });
    expect(result.current.step).toBe(0);
    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(result.current).toMatchObject({ order: [1, 2, 3, 0], step: 1, dealing: 0 });
  });

  it('clears the dealt card when its deal ends, and deals the next on time', () => {
    const { result } = renderHook(() => useRiffle(true));
    act(() => {
      vi.advanceTimersByTime(RIFFLE_MS);
    });
    act(() => result.current.onDealt());
    expect(result.current.dealing).toBeNull();
    act(() => {
      vi.advanceTimersByTime(RIFFLE_MS);
    });
    expect(result.current).toMatchObject({ order: [2, 3, 0, 1], step: 2, dealing: 1 });
  });

  it('holds still while the motion may not run, and goes on from where it stopped', () => {
    const { result, rerender } = renderHook(({ isActive }) => useRiffle(isActive), {
      initialProps: { isActive: false },
    });
    act(() => {
      vi.advanceTimersByTime(RIFFLE_MS * 3);
    });
    expect(result.current.step).toBe(0);
    rerender({ isActive: true });
    act(() => {
      vi.advanceTimersByTime(RIFFLE_MS);
    });
    expect(result.current.step).toBe(1);
  });

  it('deals nothing more once stopped with a deal on its way, and resumes from the same card', () => {
    const { result, rerender } = renderHook(({ isActive }) => useRiffle(isActive), {
      initialProps: { isActive: true },
    });
    act(() => {
      vi.advanceTimersByTime(RIFFLE_MS * 2 - 1);
    });
    expect(result.current.step).toBe(1);
    rerender({ isActive: false });
    act(() => {
      vi.advanceTimersByTime(RIFFLE_MS * 3);
    });
    expect(result.current).toMatchObject({ order: [1, 2, 3, 0], step: 1 });
    rerender({ isActive: true });
    act(() => {
      vi.advanceTimersByTime(RIFFLE_MS);
    });
    expect(result.current).toMatchObject({ order: [2, 3, 0, 1], step: 2, dealing: 1 });
  });
});
