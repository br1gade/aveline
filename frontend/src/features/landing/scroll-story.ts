/**
 * The scroll story of "After the invitation" (design PD-218): four acts on one stage, each played
 * as the visitor scrolls past its words, which name the tools it shows. Everything here is a pure
 * function of an act's progress (0 as its words reach the focus line, 1 when it has played), so the
 * server and reduced motion draw each act at 1, finished and still.
 */
export const CHAPTERS = [
  { key: 'replies', tools: ['headcount'] },
  { key: 'tables', tools: ['seating'] },
  { key: 'kitchen', tools: ['sheets', 'vendors'] },
  { key: 'day', tools: ['door', 'photos'] },
] as const;

export type Chapter = (typeof CHAPTERS)[number];

const clamp = (value: number) => Math.min(1, Math.max(0, value));

/** Slow at both ends, as a hand would move it. */
function ease(t: number): number {
  const x = clamp(t);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

/**
 * How far an act has played, from its words: it starts as the focus line reaches the top of its
 * step, and has played when the line is nine tenths through, so the finished picture holds a moment
 * before the next act takes the stage.
 */
export function stepProgress(top: number, height: number, focus: number): number {
  if (height <= 0) return 1;
  return clamp((focus - top) / (height * 0.9));
}

/** The act on the stage: the last one begun, or the first before any has. */
export function currentAct(progress: readonly number[]): number {
  return Math.max(
    0,
    progress.findLastIndex((value) => value > 0),
  );
}

/** A count that climbs to `total` as the chapter plays. */
export function countAt(local: number, total: number): number {
  return Math.round(total * ease(local));
}

/** The hall from above: six round tables of eight, as fractions of the picture. */
export const HALL_TABLES = [
  { x: 0.24, y: 0.34 },
  { x: 0.5, y: 0.28 },
  { x: 0.76, y: 0.34 },
  { x: 0.24, y: 0.64 },
  { x: 0.5, y: 0.58 },
  { x: 0.76, y: 0.64 },
] as const;

/** Twelve fictional households, each with its table and seats; two to a table, never above eight. */
export const HALL_GUESTS = [
  { table: 3, seats: 3 },
  { table: 0, seats: 2 },
  { table: 4, seats: 4 },
  { table: 1, seats: 2 },
  { table: 2, seats: 3 },
  { table: 5, seats: 2 },
  { table: 3, seats: 2 },
  { table: 0, seats: 3 },
  { table: 4, seats: 2 },
  { table: 2, seats: 3 },
  { table: 5, seats: 3 },
  { table: 1, seats: 3 },
] as const;

/** Where the households come in. */
export const HALL_ENTRANCE = { x: 0.5, y: 0.94 } as const;

/** Each household's turn: they come in one after another over the chapter's first nine tenths. */
const GLIDE = 0.25;
const STAGGER = (0.9 - GLIDE) / (HALL_GUESTS.length - 1);

export interface Glide {
  /** 0 at the entrance, 1 at the table. */
  p: number;
  x: number;
  y: number;
}

/** A household's place on its way to its table: a gentle curve from the entrance. */
export function glideAt(local: number, index: number): Glide {
  const guest = HALL_GUESTS[index];
  const table = guest ? HALL_TABLES[guest.table] : undefined;
  const p = ease((local - index * STAGGER) / GLIDE);
  if (!table) return { p, x: HALL_ENTRANCE.x, y: HALL_ENTRANCE.y };
  const bendX = (HALL_ENTRANCE.x + table.x) / 2 + (table.x - 0.5) * -0.25;
  const bendY = (HALL_ENTRANCE.y + table.y) / 2 + 0.06;
  const along = (from: number, bend: number, to: number) =>
    (1 - p) * (1 - p) * from + 2 * (1 - p) * p * bend + p * p * to;
  return {
    p,
    x: along(HALL_ENTRANCE.x, bendX, table.x),
    y: along(HALL_ENTRANCE.y, bendY, table.y),
  };
}

/** How many chairs are filled at each table: a household's, once it has sat down. */
export function seatedAt(local: number): number[] {
  const filled = HALL_TABLES.map(() => 0);
  HALL_GUESTS.forEach((guest, index) => {
    if (glideAt(local, index).p >= 1)
      filled[guest.table] = (filled[guest.table] ?? 0) + guest.seats;
  });
  return filled;
}

/** The guests who have sat down, for the count beside the hall. */
export function guestsSeatedAt(local: number): number {
  return seatedAt(local).reduce((sum, seats) => sum + seats, 0);
}

/** A share of the chapter, 0 to 1, between two of its moments. */
export function between(local: number, from: number, to: number): number {
  return ease((local - from) / (to - from));
}
