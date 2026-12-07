import { describe, expect, it } from 'vitest';

import {
  countAt,
  currentAct,
  glideAt,
  guestsSeatedAt,
  HALL_ENTRANCE,
  HALL_GUESTS,
  HALL_TABLES,
  seatedAt,
  stepProgress,
} from './scroll-story';

/** The focus line, and a step of 1000 px whose top is where the test puts it. */
const FOCUS = 500;
const STEP = 1000;

describe('the scroll story’s acts (PD-218)', () => {
  it('starts an act as its step reaches the focus line, and not before', () => {
    expect(stepProgress(FOCUS, STEP, FOCUS)).toBe(0);
    expect(stepProgress(FOCUS + 200, STEP, FOCUS)).toBe(0);
  });

  it('has played an act nine tenths through its step, so its last picture holds before the next', () => {
    expect(stepProgress(FOCUS - 450, STEP, FOCUS)).toBe(0.5);
    expect(stepProgress(FOCUS - 900, STEP, FOCUS)).toBe(1);
    expect(stepProgress(FOCUS - 5000, STEP, FOCUS)).toBe(1);
  });

  it('counts a step with no height as played', () => {
    expect(stepProgress(0, 0, FOCUS)).toBe(1);
  });

  it('puts the last act begun on the stage, and the first before any has', () => {
    expect(currentAct([0, 0, 0, 0])).toBe(0);
    expect(currentAct([0.3, 0, 0, 0])).toBe(0);
    expect(currentAct([1, 0.01, 0, 0])).toBe(1);
    expect(currentAct([1, 1, 1, 1])).toBe(3);
  });

  it('climbs a count from nothing to its total, and no further', () => {
    expect(countAt(0, 86)).toBe(0);
    expect(countAt(0.5, 86)).toBe(43);
    expect(countAt(1, 86)).toBe(86);
    expect(countAt(1.5, 86)).toBe(86);
  });
});

describe('the living seating plan (PD-218)', () => {
  it('seats thirty-two guests, never more at a table than its eight chairs', () => {
    expect(HALL_GUESTS.reduce((sum, guest) => sum + guest.seats, 0)).toBe(32);
    const seated = seatedAt(1);
    expect(seated).toHaveLength(HALL_TABLES.length);
    expect(Math.max(...seated)).toBeLessThanOrEqual(8);
  });

  it('keeps every household at the entrance before the chapter plays', () => {
    HALL_GUESTS.forEach((_, index) => {
      expect(glideAt(0, index)).toEqual({ p: 0, ...HALL_ENTRANCE });
    });
    expect(guestsSeatedAt(0)).toBe(0);
  });

  it('brings the households in one after another: the first sits before the last sets off', () => {
    expect(glideAt(0.25, 0).p).toBe(1);
    expect(glideAt(0.25, HALL_GUESTS.length - 1).p).toBe(0);
  });

  it('has everyone at their table by nine tenths of the chapter', () => {
    HALL_GUESTS.forEach((guest, index) => {
      const glide = glideAt(0.9, index);
      expect(glide.x).toBeCloseTo(HALL_TABLES[guest.table]?.x ?? -1);
      expect(glide.y).toBeCloseTo(HALL_TABLES[guest.table]?.y ?? -1);
    });
    expect(guestsSeatedAt(0.9)).toBe(32);
  });

  it('never empties a chair as the visitor scrolls on', () => {
    const counts = Array.from({ length: 101 }, (_, step) => guestsSeatedAt(step / 100));
    counts.slice(1).forEach((count, index) => {
      expect(count).toBeGreaterThanOrEqual(counts[index] ?? 0);
    });
  });
});
