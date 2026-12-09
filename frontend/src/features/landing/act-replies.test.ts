import { describe, expect, it } from 'vitest';

import {
  archAt,
  cardsAt,
  comingAt,
  COUNT_BOX,
  INVITED,
  leavesAt,
  outlinesAt,
  REPLIES_CLOSE,
  REPLYING,
  STILL_TO_ANSWER,
} from './act-replies';
import { ESCORT_CARD } from './scene-motion';
import { HOUSEHOLDS, SAMPLE_START } from './story';

/** The act at a thousand and one moments, start and end included. */
const MOMENTS = Array.from({ length: 1001 }, (_, step) => step / 1000);
const sum = (values: readonly number[]) => values.reduce((total, value) => total + value, 0);

describe('the replies: a wreath on the invitation’s arch (PD-218)', () => {
  it('adds up to the hero’s sample: 86 coming, 12 still to answer, 98 invited', () => {
    expect(sum(REPLYING.map((household) => household.seats))).toBe(SAMPLE_START.coming);
    expect(sum(STILL_TO_ANSWER)).toBe(SAMPLE_START.waiting);
    expect(INVITED).toBe(SAMPLE_START.coming + SAMPLE_START.waiting);
  });

  it('counts the hero’s four households among the replies, with the seats its cards give them', () => {
    for (const household of HOUSEHOLDS) expect(REPLYING).toContainEqual(household);
  });

  it('flies every card in from its own side, never over the count in the middle', () => {
    const cards = MOMENTS.flatMap((local) => cardsAt(local));
    expect(cards.length).toBeGreaterThan(100);
    for (const card of cards) {
      expect(card.side === 0 ? card.at.x < 350 : card.at.x > 350).toBe(true);
      const halfWidth = (ESCORT_CARD.width / 2) * card.scale;
      const halfHeight = (ESCORT_CARD.height / 2) * card.scale;
      const isClear =
        card.at.x + halfWidth < COUNT_BOX.left ||
        card.at.x - halfWidth > COUNT_BOX.right ||
        card.at.y + halfHeight < COUNT_BOX.top ||
        card.at.y - halfHeight > COUNT_BOX.bottom;
      expect(isClear).toBe(true);
    }
  });

  it('counts from nobody to all eighty-six, never one fewer as the visitor scrolls on', () => {
    const counts = MOMENTS.map((local) => comingAt(local).count);
    expect(counts[0]).toBe(0);
    expect(counts.at(-1)).toBe(SAMPLE_START.coming);
    counts.slice(1).forEach((count, index) => {
      expect(count).toBeGreaterThanOrEqual(counts[index] ?? 0);
    });
  });

  it('closes the wreath a little after half the act, then holds it unchanged to the end', () => {
    expect(REPLIES_CLOSE).toBeLessThanOrEqual(0.55);
    const held = (local: number) => [leavesAt(local), archAt(local), comingAt(local)];
    expect(held(0.61)).toEqual(held(1));
  });

  it('ends on the finished wreath: every leaf out, four outlined, nothing in flight', () => {
    expect(leavesAt(1)).toHaveLength(REPLYING.length);
    expect(leavesAt(1).every((leaf) => leaf.bloom === 1 && leaf.halo === null)).toBe(true);
    expect(outlinesAt(1)).toHaveLength(STILL_TO_ANSWER.length);
    expect(cardsAt(1)).toEqual([]);
    expect(archAt(1)).toMatchObject({ drawn: 1, traced: 1, keystone: 1 });
  });

  it('starts with an empty arch: no leaf, no card, nobody counted', () => {
    expect(leavesAt(0)).toEqual([]);
    expect(cardsAt(0)).toEqual([]);
    expect(comingAt(0).count).toBe(0);
  });
});
