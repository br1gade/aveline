import { describe, expect, it } from 'vitest';

import { ringOffset } from './story-visuals';

const RING = 2 * Math.PI * 15;

describe('the door’s ring (PD-218)', () => {
  it('is empty before anyone arrives, half drawn at half, full once all are in', () => {
    expect(ringOffset(0, 86)).toBeCloseTo(RING);
    expect(ringOffset(43, 86)).toBeCloseTo(RING / 2);
    expect(ringOffset(86, 86)).toBe(0);
  });

  it('never draws past full, though more arrive than were counted', () => {
    expect(ringOffset(98, 86)).toBe(0);
  });
});
