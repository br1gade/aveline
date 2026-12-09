import { between, ease, lerp, within } from './scene-motion';

/*
 * Act 3, kitchen and vendors (design PD-218): one catering sheet rises, its three lines counted up
 * in serif; a gold perforation runs along its seams; it tears, and each column drifts away as a slip
 * for its own vendor, a tab slid up behind it with the vendor's name and the gold seal pressed on.
 * The headcount and running order are said once, on the strip left at the top. Every frame is a
 * pure function of the act's progress, in the picture's own units (700 × 600).
 */

/**
 * The sheet's three lines, each for one vendor, and where its slip comes to rest: offset from its
 * column, how low, and turned how far.
 */
export const LINES = [
  { key: 'vegetarian', count: 9, vendor: 'caterer', dx: -18, y: 436, rotate: -3 },
  { key: 'noAlcohol', count: 14, vendor: 'bar', dx: 0, y: 448, rotate: 1.5 },
  { key: 'songs', count: 23, vendor: 'musicians', dx: 18, y: 436, rotate: 3.5 },
] as const;

export type SheetLine = (typeof LINES)[number];

/** The sheet: its left edge, width, top, the headcount strip's height and the whole height. */
export const SHEET = { x: 70, width: 560, top: 120, head: 44, height: 212 } as const;

/**
 * A slip, one column of the sheet, and the vendor's tab behind it: wide enough for the longest
 * vendor's name at a phone's size ("Երաժիշտներ", which ran past a narrower tab in WebKit).
 */
export const SLIP = { width: SHEET.width / 3, height: SHEET.height - SHEET.head } as const;
export const TAB = { width: 140, height: 25 } as const;

/** Where the strip with the headcount comes to rest once the sheet has torn. */
const HEAD_AT_REST = 92;
const SEAM = SHEET.top + SHEET.head;
const TEAR = { from: 0.48, to: 0.62 } as const;

const columnX = (index: number) => SHEET.x + SLIP.width * (index + 0.5);

/** When each slip's seal is pressed: one after another, like a chord. */
export const sealFrom = (index: number) => 0.74 + index * 0.025;

/** The sheet rising, how far it has torn, and where its headcount strip stands. */
export function sheetAt(local: number) {
  const tear = between(local, TEAR.from, TEAR.to);
  return {
    rise: between(local, 0, 0.07),
    tear,
    headY: lerp(SHEET.top + SHEET.head / 2, HEAD_AT_REST, ease(tear)),
    headWords: between(local, 0.04, 0.1),
  };
}

/** A column's gold mark drawing itself, its figure counting up, and its words appearing. */
export function columnAt(local: number, index: number) {
  const from = 0.14 + index * 0.07;
  return {
    mark: between(local, 0.1 + index * 0.05, 0.16 + index * 0.05),
    figure: Math.round((LINES[index]?.count ?? 0) * between(local, from, from + 0.12)),
    figureShown: between(local, from - 0.02, from + 0.02),
    wordsShown: between(local, from + 0.02, from + 0.05),
  };
}

/** The gold perforation along the seams, gone as the sheet tears, and the sparks running down it. */
export function perforationAt(local: number) {
  return {
    shown: between(local, 0.4, 0.46) * (1 - between(local, TEAR.from, TEAR.from + 0.02)),
    run: within(local, 0.4, 0.08),
  };
}

/**
 * A slip on its way from its column to its place: drifting apart and down, turning a little past
 * its angle and back; its tab sliding up behind it, the thread to the headcount, its seal.
 */
export function slipAt(local: number, index: number) {
  const line = LINES[index] ?? LINES[0];
  const tear = ease(between(local, TEAR.from, TEAR.to));
  const x = columnX(index);
  /* The turn builds more slowly than the drift, so neighbours part before they turn. */
  const turn = tear * tear;
  const swell = turn < 1 ? Math.sin(Math.PI * turn) * 0.8 : 0;
  return {
    line,
    at: { x: lerp(x, x + line.dx, tear), y: lerp(SEAM + SLIP.height / 2, line.y, tear) },
    rotate: line.rotate * (turn + swell),
    tab: between(local, 0.6 + index * 0.015, 0.66 + index * 0.015),
    thread: between(local, 0.6 + index * 0.02, 0.7 + index * 0.02),
    threadFrom: { x, y: HEAD_AT_REST + SHEET.head / 2 },
    sealFrom: sealFrom(index),
    glintFrom: 0.9 + index * 0.025,
  };
}

/** How far the label has turned from the catering sheet to the briefs. */
export function briefsAt(local: number): number {
  return between(local, 0.9, 0.94);
}
