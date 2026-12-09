import { describe, expect, it } from 'vitest';

import { currentAct, stepProgress } from './scroll-story';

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
});
