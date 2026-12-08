import { describe, expect, it } from 'vitest';

import { HOUSEHOLDS } from './story';
import {
  CARD,
  chairsAt,
  chairsOf,
  countAt,
  currentAct,
  figuresAt,
  FINALE,
  HALL_GUESTS,
  HALL_HOUSEHOLDS,
  HALL_TABLES,
  hallCountAt,
  openingAt,
  queueSpotAt,
  ripplesAt,
  stepProgress,
  TABLE,
  tableClosesAt,
  trailAt,
  walkAt,
  type HallPoint,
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

/** The act at a thousand and one moments, start and end included. */
const MOMENTS = Array.from({ length: 1001 }, (_, step) => step / 1000);

/** How far a card centred at `at` stays clear of a table's chairs: below zero, it touches them. */
function clearOf(at: HallPoint, table: HallPoint): number {
  const dx = Math.max(Math.abs(table.x - at.x) - CARD.width / 2, 0);
  const dy = Math.max(Math.abs(table.y - at.y) - CARD.height / 2, 0);
  return Math.hypot(dx, dy) - TABLE.reach;
}

/** Every place a card stands in the act, walking or waiting. */
const cardPlaces = MOMENTS.flatMap((local) =>
  HALL_HOUSEHOLDS.flatMap((_, index) =>
    [walkAt(local, index), queueSpotAt(local, index)].filter((at) => at !== null),
  ),
);

const distance = (a: HallPoint, b: HallPoint) => Math.hypot(a.x - b.x, a.y - b.y);

describe('the living seating plan (PD-218)', () => {
  it('fills each of the six tables of eight with two households, side by side', () => {
    expect(HALL_GUESTS).toBe(48);
    for (const table of HALL_TABLES) {
      const households = HALL_HOUSEHOLDS.flatMap((household, index) =>
        household.table === table.number ? [index] : [],
      );
      expect(households).toHaveLength(2);
      const chairs = households.flatMap((index) => chairsOf(index));
      expect([...chairs].sort()).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
      for (const index of households) {
        chairsOf(index)
          .slice(1)
          .forEach((chair, turn) => expect(chair).toBe(((chairsOf(index)[turn] ?? -9) + 1) % 8));
      }
    }
  });

  it('seats the hero’s four households at the tables and in the seats its cards give them', () => {
    for (const household of HOUSEHOLDS) {
      expect(HALL_HOUSEHOLDS).toContainEqual(household);
    }
  });

  it('closes the tables one after another, 2 to 7, all before the finale', () => {
    const closing = HALL_TABLES.map((table) => tableClosesAt(table.number));
    expect(closing).toEqual([...closing].sort((a, b) => a - b));
    expect(new Set(closing).size).toBe(HALL_TABLES.length);
    expect(Math.max(...closing)).toBeLessThan(FINALE);
  });

  it('walks and waits every card along the aisles, never over a table’s chairs', () => {
    expect(cardPlaces.length).toBeGreaterThan(1000);
    for (const at of cardPlaces) {
      for (const table of HALL_TABLES) expect(clearOf(at, table)).toBeGreaterThan(0);
    }
  });

  it('walks every guest round the outside of the chairs, and only into their own', () => {
    MOMENTS.forEach((local) =>
      HALL_HOUSEHOLDS.forEach((household, index) => {
        for (const figure of figuresAt(local, index)) {
          for (const table of HALL_TABLES) {
            const reach = table.number === household.table ? TABLE.chairRing : TABLE.orbit;
            expect(distance(figure, table)).toBeGreaterThanOrEqual(reach - 0.01);
          }
        }
      }),
    );
  });

  it('counts from nobody to all forty-eight, never one fewer as the visitor scrolls on', () => {
    const counts = MOMENTS.map((local) => hallCountAt(local).count);
    expect(counts[0]).toBe(0);
    expect(counts.at(-1)).toBe(HALL_GUESTS);
    counts.slice(1).forEach((count, index) => {
      expect(count).toBeGreaterThanOrEqual(counts[index] ?? 0);
    });
  });

  it('ends on the finished chart: every chair taken, nobody moving, no card, no ripple', () => {
    HALL_TABLES.forEach((_, index) => {
      expect(chairsAt(1, index).every((chair) => chair.isTaken && chair.halo === null)).toBe(true);
    });
    HALL_HOUSEHOLDS.forEach((_, index) => {
      expect(walkAt(1, index)).toBeNull();
      expect(queueSpotAt(1, index)).toBeNull();
      expect(openingAt(1, index)).toBeNull();
      expect(figuresAt(1, index)).toEqual([]);
      expect(trailAt(1, index)).toEqual([]);
    });
    expect(ripplesAt(1)).toEqual([]);
    expect(hallCountAt(1)).toEqual({ count: HALL_GUESTS, rise: 1, shown: 1 });
  });

  it('starts with an empty hall and every household waiting, nobody seated', () => {
    HALL_TABLES.forEach((_, index) => {
      expect(chairsAt(0, index).some((chair) => chair.isTaken)).toBe(false);
    });
    expect(hallCountAt(0).count).toBe(0);
    expect(HALL_HOUSEHOLDS.every((_, index) => walkAt(0, index) === null)).toBe(true);
  });

  it('sends one card at a time: whenever one walks, no other does', () => {
    for (const local of MOMENTS) {
      const walking = HALL_HOUSEHOLDS.filter((_, index) => walkAt(local, index) !== null);
      expect(walking.length).toBeLessThanOrEqual(1);
    }
  });

  it('draws the same picture at the same moment, whichever way the visitor came', () => {
    const frame = (local: number) =>
      HALL_HOUSEHOLDS.map((_, index) => [
        walkAt(local, index),
        queueSpotAt(local, index),
        figuresAt(local, index),
      ]);
    const before = frame(0.47);
    frame(0.93);
    frame(0.12);
    expect(frame(0.47)).toEqual(before);
  });
});
