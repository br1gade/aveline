import { describe, expect, it } from 'vitest';

import {
  briefsAt,
  columnAt,
  LINES,
  perforationAt,
  sealFrom,
  sheetAt,
  SLIP,
  slipAt,
  TAB,
} from './act-kitchen';

/** The act at a thousand and one moments, start and end included. */
const MOMENTS = Array.from({ length: 1001 }, (_, step) => step / 1000);

/** The box round a slip as drawn: its paper turned by its angle, its tab above, its seal below. */
function boxOf(local: number, index: number) {
  const slip = slipAt(local, index);
  const turn = (Math.abs(slip.rotate) * Math.PI) / 180;
  const halfWidth = (SLIP.width / 2) * Math.cos(turn) + (SLIP.height / 2) * Math.sin(turn);
  const halfHeight = (SLIP.width / 2) * Math.sin(turn) + (SLIP.height / 2) * Math.cos(turn);
  return {
    left: slip.at.x - halfWidth,
    right: slip.at.x + halfWidth,
    top: slip.at.y - halfHeight - TAB.height,
    bottom: slip.at.y + halfHeight + 14,
  };
}

describe('kitchen and vendors: one sheet torn in three (PD-218)', () => {
  it('counts each line of the sheet up to its figure, never back down', () => {
    LINES.forEach((line, index) => {
      const figures = MOMENTS.map((local) => columnAt(local, index).figure);
      expect(figures[0]).toBe(0);
      expect(figures.at(-1)).toBe(line.count);
      figures.slice(1).forEach((figure, at) => {
        expect(figure).toBeGreaterThanOrEqual(figures[at] ?? 0);
      });
    });
    expect(LINES.map((line) => line.count)).toEqual([9, 14, 23]);
  });

  it('gives each vendor its own slip, carrying its line and nothing more', () => {
    expect(new Set(LINES.map((line) => line.vendor)).size).toBe(LINES.length);
    expect(LINES.map((line) => line.vendor)).toEqual(['caterer', 'bar', 'musicians']);
  });

  it('keeps every slip inside the picture and clear of the others, at every moment', () => {
    for (const local of MOMENTS) {
      const boxes = LINES.map((_, index) => boxOf(local, index));
      for (const box of boxes) {
        expect(box.left).toBeGreaterThanOrEqual(0);
        expect(box.right).toBeLessThanOrEqual(700);
        expect(box.bottom).toBeLessThanOrEqual(600);
      }
      boxes.slice(1).forEach((box, index) => {
        expect(box.left).toBeGreaterThanOrEqual((boxes[index]?.right ?? 0) - 0.5);
      });
    }
  });

  it('tears only after the perforation has run, and presses every seal before the end', () => {
    expect(sheetAt(0.47).tear).toBe(0);
    expect(perforationAt(0.44).shown).toBeGreaterThan(0);
    expect(sheetAt(0.63).tear).toBe(1);
    LINES.forEach((_, index) => {
      expect(sealFrom(index) + 0.026).toBeLessThanOrEqual(0.82);
    });
  });

  it('ends on the briefs: the slips apart and still, the headcount on its own strip, the label turned', () => {
    LINES.forEach((line, index) => {
      expect(slipAt(1, index)).toMatchObject({ rotate: line.rotate, tab: 1, thread: 1 });
      expect(slipAt(1, index).at.y).toBe(line.y);
    });
    expect(perforationAt(1).shown).toBe(0);
    expect(sheetAt(1)).toMatchObject({ rise: 1, tear: 1 });
    expect(briefsAt(1)).toBe(1);
  });

  it('starts with nothing on the stage', () => {
    expect(sheetAt(0).rise).toBe(0);
    expect(briefsAt(0)).toBe(0);
  });
});
