import { describe, expect, it } from 'vitest';

import {
  ALL_IN,
  ARRIVING,
  arrivedAt,
  closingAt,
  doorsAt,
  EVERYONE,
  fanlightAt,
  PHOTO,
  photoAt,
  photoStart,
  PHOTOS,
  phoneAt,
} from './act-day';
import { REPLYING } from './act-replies';
import { SAMPLE_START } from './story';

/** The act at a thousand and one moments, start and end included. */
const MOMENTS = Array.from({ length: 1001 }, (_, step) => step / 1000);

/** The box round a photograph as it hangs: its frame turned by its angle about its peg. */
function boxOf(local: number, index: number) {
  const photo = photoAt(local, index);
  if (!photo) return null;
  const turn = (Math.abs(photo.rotate) * Math.PI) / 180;
  const halfWidth = (PHOTO.width / 2) * Math.cos(turn) + PHOTO.height * Math.sin(turn);
  return {
    left: photo.at.x - halfWidth,
    right: photo.at.x + halfWidth,
    bottom: photo.at.y + PHOTO.height * Math.cos(turn) + (PHOTO.width / 2) * Math.sin(turn),
  };
}

describe('the day: checked in at the door (PD-218)', () => {
  it('checks in the households who replied, in the same numbers: all eighty-six', () => {
    expect(ARRIVING).toEqual(REPLYING);
    expect(EVERYONE).toBe(SAMPLE_START.coming);
  });

  it('counts arrivals up to everyone by the time all are in, never one fewer on the way', () => {
    const counts = MOMENTS.map((local) => arrivedAt(local).count);
    expect(counts[0]).toBe(0);
    expect(arrivedAt(ALL_IN).count).toBe(EVERYONE);
    expect(ALL_IN).toBeLessThanOrEqual(0.45);
    counts.slice(1).forEach((count, index) => {
      expect(count).toBeGreaterThanOrEqual(counts[index] ?? 0);
    });
  });

  it('lights the fanlight bar by bar as the arrivals pass each share, every bar once all are in', () => {
    expect(fanlightAt(0.17).every((bar) => !bar.isLit)).toBe(true);
    expect(fanlightAt(ALL_IN).every((bar) => bar.isLit)).toBe(true);
    const lit = MOMENTS.map((local) => fanlightAt(local).filter((bar) => bar.isLit).length);
    lit.slice(1).forEach((count, index) => expect(count).toBeGreaterThanOrEqual(lit[index] ?? 0));
  });

  it('lists the newest household at the top of the phone, and steps the phone away before the photographs', () => {
    const rows = phoneAt(0.3).rows;
    expect(rows.length).toBeGreaterThan(1);
    expect(rows.length).toBeLessThanOrEqual(7);
    expect(rows[0]?.y).toBeLessThan(rows[1]?.y ?? 0);
    expect(phoneAt(photoStart(0)).shown).toBe(0);
  });

  it('hangs the photographs inside the picture, apart, and still from three quarters on', () => {
    for (const local of MOMENTS) {
      const boxes = PHOTOS.map((_, index) => boxOf(local, index));
      for (const box of boxes) {
        if (!box) continue;
        expect(box.left).toBeGreaterThanOrEqual(0);
        expect(box.right).toBeLessThanOrEqual(700);
      }
    }
    const resting = PHOTOS.map((_, index) => boxOf(1, index));
    resting.forEach((box) => expect(box?.bottom).toBeLessThanOrEqual(600));
    resting.slice(1).forEach((box, index) => {
      expect(box?.left).toBeGreaterThan(resting[index]?.right ?? Infinity);
    });
    PHOTOS.forEach((_, index) => expect(photoAt(0.75, index)).toEqual(photoAt(1, index)));
  });

  it('ends on the finished picture: the doors open, the arch traced, the keystone in bloom', () => {
    expect(doorsAt(1)).toMatchObject({ drawn: 1, open: 1, inside: 1 });
    expect(closingAt(1)).toEqual({ traced: 1, keystone: 1 });
    expect(phoneAt(1).shown).toBe(0);
    expect(arrivedAt(1)).toMatchObject({ count: EVERYONE, rise: 1, shown: 1 });
  });

  it('starts with the doors closed and nobody in', () => {
    expect(doorsAt(0).open).toBe(0);
    expect(arrivedAt(0).count).toBe(0);
    expect(PHOTOS.map((_, index) => photoAt(0, index))).toEqual([null, null, null]);
  });
});
