import { HOUSEHOLDS, type Household } from './story';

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

/** A share of the chapter, 0 to 1, between two of its moments. */
export function between(local: number, from: number, to: number): number {
  return ease((local - from) / (to - from));
}

/* ---------- The living seating plan: the hall from above, in the picture's own units ---------- */

/** A point in the hall's picture, which is 700 wide and 600 tall. */
export interface HallPoint {
  x: number;
  y: number;
}

/** The picture's size, in its own units. */
export const HALL_VIEW = { width: 700, height: 600 } as const;

/**
 * A round table of eight: its radius; the ring its chairs stand on and a chair's radius; how far
 * the chairs reach; the round its guests walk, clear of the chairs; the ring of a household's arc;
 * and how far below it an escort card stops, in the aisle.
 */
export const TABLE = {
  radius: 32,
  chairRing: 50,
  chair: 7,
  reach: 57,
  orbit: 68,
  arc: 62,
  stop: 90,
} as const;

const CHAIRS = 8;

/** Six round tables in two rows, numbered as on a printed chart; the head table is the first. */
export const HALL_TABLES = [
  { number: 2, x: 125, y: 230 },
  { number: 3, x: 350, y: 230 },
  { number: 4, x: 575, y: 230 },
  { number: 5, x: 125, y: 410 },
  { number: 6, x: 350, y: 410 },
  { number: 7, x: 575, y: 410 },
] as const;

export type HallTable = (typeof HALL_TABLES)[number];

/** The head table, the couple's two seats behind it, and the hall's walls with the door at the foot. */
export const HEAD = { x: 350, y: 112, width: 160, height: 16 } as const;
export const COUPLE_SEATS = [
  { x: 335, y: 92 },
  { x: 365, y: 92 },
] as const;
export const HALL_WALLS = 'M304 584 H24 V16 H676 V584 H396';

/**
 * The aisles a card walks: the front one under the near row and the middle one between the rows,
 * each where a card stops below its table, and the two between the columns.
 */
const AISLE = { front: 410 + TABLE.stop, middle: 230 + TABLE.stop, left: 238, right: 462 } as const;

/** An escort card, and how far its halves part as it opens. */
export const CARD = { width: 92, height: 28, opened: 8 } as const;

/** The cards waiting at the door: the head of the row, five in a line, the rest in a pile. */
const QUEUE = { x: 150, y: 552, gap: 100, shown: 5 } as const;

/** One of the hero's four households, by its key, with the table and seats its cards give it. */
function heroHousehold(key: Household['key']): Household {
  const household = HOUSEHOLDS.find((each) => each.key === key);
  if (!household) throw new Error(`The hero has no ${key} household`);
  return household;
}

/** The household that fills the rest of a hero household's table. */
function sharing<Key extends string>(heroKey: Household['key'], key: Key) {
  const hero = heroHousehold(heroKey);
  return { key, table: hero.table, seats: CHAIRS - hero.seats };
}

/**
 * Twelve fictional households, two to a table, filling its eight chairs, in the order they come in
 * so the tables fill in turn. The hero's four sit where its cards put them (`story.ts`). The keys
 * name their words in `samples.<language>.families`.
 */
export const HALL_HOUSEHOLDS = [
  heroHousehold('sargsyan'),
  sharing('sargsyan', 'avetisyan'),
  { key: 'vardanyan', table: 3, seats: 3 },
  { key: 'babayan', table: 3, seats: 5 },
  heroHousehold('petrosyan'),
  sharing('petrosyan', 'ghazaryan'),
  heroHousehold('grigoryan'),
  sharing('grigoryan', 'manukyan'),
  { key: 'avagyan', table: 6, seats: 5 },
  { key: 'simonyan', table: 6, seats: 3 },
  heroHousehold('hakobyan'),
  sharing('hakobyan', 'arakelyan'),
] as const;

export type HallHousehold = (typeof HALL_HOUSEHOLDS)[number];

/*
 * The act's timing, as shares of it: the room draws itself; one card leaves the row each `WALK`,
 * as the one before arrives, and its guests sit while the next walks; then the finale.
 */
const ROOM_END = 0.15;
const SEATING_END = 0.89;
export const FINALE = 0.9;
const WALK = (SEATING_END - ROOM_END) / (HALL_HOUSEHOLDS.length + 1);
const STEP_OUT = WALK * 0.95;
const FIGURE = 0.026;
const TABLE_STAGGER = 0.012;
const DOWN = Math.PI / 2;

const lerp = (from: number, to: number, share: number) => from + (to - from) * share;
const mod = (value: number, by: number) => ((value % by) + by) % by;

/** How far through a moment that lasts `span` from `from`, unshaped. */
const within = (local: number, from: number, span: number) => clamp((local - from) / span);

/** A place on a round about `centre`, `angle` clockwise from the right. */
function onRound(centre: HallPoint, radius: number, angle: number): HallPoint {
  return { x: centre.x + radius * Math.cos(angle), y: centre.y + radius * Math.sin(angle) };
}

/** A chair's direction from its table's centre: chair 0 faces the aisle below, then clockwise. */
function chairAngle(chair: number): number {
  return DOWN + (chair * 2 * Math.PI) / CHAIRS;
}

function tableNumbered(number: number): HallTable {
  const table = HALL_TABLES.find((each) => each.number === number);
  if (!table) throw new Error(`The hall has no table ${number}`);
  return table;
}

/** A stretch of a card's way, and how far along the way it starts. */
interface Leg {
  from: HallPoint;
  to: HallPoint;
  start: number;
  length: number;
}

interface Route {
  legs: Leg[];
  total: number;
}

/** The aisles' corners from the head of the row to the place below a table. */
function cornersTo(table: HallTable): HallPoint[] {
  const start = { x: QUEUE.x, y: QUEUE.y };
  const front = { x: QUEUE.x, y: AISLE.front };
  const stop = { x: table.x, y: table.y + TABLE.stop };
  if (stop.y === AISLE.front) return [start, front, stop];
  const aisle = table.x > HEAD.x ? AISLE.right : AISLE.left;
  return [start, front, { x: aisle, y: AISLE.front }, { x: aisle, y: AISLE.middle }, stop];
}

/** A corner turned on a curve rather than a point, in nine steps. */
function turn(before: HallPoint, at: HallPoint, after: HallPoint): HallPoint[] {
  const inward = distanceBetween(before, at);
  const outward = distanceBetween(at, after);
  const radius = Math.min(22, inward / 2, outward / 2);
  const from = {
    x: at.x - ((at.x - before.x) / inward) * radius,
    y: at.y - ((at.y - before.y) / inward) * radius,
  };
  const to = {
    x: at.x + ((after.x - at.x) / outward) * radius,
    y: at.y + ((after.y - at.y) / outward) * radius,
  };
  return Array.from({ length: 9 }, (_, step) => {
    const t = step / 8;
    const curve = (a: number, b: number, c: number) =>
      (1 - t) ** 2 * a + 2 * (1 - t) * t * b + t * t * c;
    return { x: curve(from.x, at.x, to.x), y: curve(from.y, at.y, to.y) };
  });
}

function distanceBetween(a: HallPoint, b: HallPoint): number {
  return Math.hypot(b.x - a.x, b.y - a.y);
}

/** A card's way to its table: up to the front aisle, along the aisles, never across a table. */
function routeTo(table: HallTable): Route {
  const corners = cornersTo(table);
  const points = corners.flatMap((at, index) => {
    const before = corners[index - 1];
    const after = corners[index + 1];
    return before && after ? turn(before, at, after) : [at];
  });
  const legs: Leg[] = [];
  let total = 0;
  points.forEach((to, index) => {
    const from = points[index - 1];
    if (!from) return;
    const length = distanceBetween(from, to);
    legs.push({ from, to, start: total, length });
    total += length;
  });
  return { legs, total };
}

/** Where a card is, `share` of its way along. */
function pointAlong(route: Route, share: number): HallPoint {
  const distance = clamp(share) * route.total;
  const leg = route.legs.find((each) => distance <= each.start + each.length) ?? route.legs.at(-1);
  if (!leg) return { x: QUEUE.x, y: QUEUE.y };
  const t = leg.length > 0 ? (distance - leg.start) / leg.length : 0;
  return { x: lerp(leg.from.x, leg.to.x, t), y: lerp(leg.from.y, leg.to.y, t) };
}

/**
 * A household's chairs, side by side: the first household at a table sits round chair 0, nearest
 * the aisle, and each one after takes the chairs that follow clockwise.
 */
export function chairsOf(index: number): number[] {
  const household = HALL_HOUSEHOLDS[index];
  if (!household) return [];
  const before = HALL_HOUSEHOLDS.slice(0, index).filter((each) => each.table === household.table);
  const first = before[0] ?? household;
  const start = before.reduce((sum, each) => sum + each.seats, -Math.floor((first.seats - 1) / 2));
  return Array.from({ length: household.seats }, (_, seat) => mod(start + seat, CHAIRS));
}

/** A guest's way to a chair: when they step out of the card and when they sit. */
interface Seat {
  chair: number;
  starts: number;
  sits: number;
}

/** Nearest the card first, so each walks round those already seated. */
const nearness = (chair: number) => Math.min(chair, CHAIRS - chair);

function seatsFor(chairs: number[], arrives: number): Seat[] {
  const order = [...chairs].sort((a, b) => nearness(a) - nearness(b) || a - b);
  const stagger = order.length > 1 ? (STEP_OUT - FIGURE) / (order.length - 1) : 0;
  return order.map((chair, turnOf) => {
    const starts = arrives + turnOf * stagger;
    return { chair, starts, sits: starts + FIGURE };
  });
}

/** Each household's table, way, moments and seats, worked out once. */
const PLACES = HALL_HOUSEHOLDS.map((household, index) => {
  const table = tableNumbered(household.table);
  const departs = ROOM_END + index * WALK;
  const arrives = departs + WALK;
  const chairs = chairsOf(index);
  return {
    household,
    table,
    route: routeTo(table),
    departs,
    arrives,
    chairs,
    seats: seatsFor(chairs, arrives),
  };
});

type Place = (typeof PLACES)[number];

/** When each chair of a table is taken, by its number. */
const SITS_AT = new Map<number, number[]>(
  HALL_TABLES.map((table) => {
    const sits = Array.from({ length: CHAIRS }, () => Infinity);
    PLACES.filter((place) => place.table === table).forEach((place) => {
      place.seats.forEach((seat) => (sits[seat.chair] = seat.sits));
    });
    return [table.number, sits];
  }),
);

/** Every guest's moment of sitting, in order: the count's steps. */
const SITTINGS = PLACES.flatMap((place) => place.seats.map((seat) => seat.sits)).sort(
  (a, b) => a - b,
);

/** Everyone the act seats: forty-eight. */
export const HALL_GUESTS = SITTINGS.length;

/** When a table's last guest sits, and its moment begins. */
export function tableClosesAt(number: number): number {
  return Math.max(...(SITS_AT.get(number) ?? [1]));
}

/** A soft ring that widens and fades as a guest sits. */
export interface Halo {
  radius: number;
  opacity: number;
}

function haloAt(local: number, sits: number): Halo | null {
  const share = within(local, sits, 0.014);
  if (share <= 0 || share >= 1) return null;
  return { radius: TABLE.chair + 10 * ease(share), opacity: 0.7 * (1 - share) };
}

/** The room drawing itself: the walls, then the head table, the couple's seats lit, their names. */
export function roomAt(local: number) {
  const coupleSits = 0.06;
  return {
    walls: between(local, 0, 0.05),
    head: between(local, 0.02, 0.055),
    names: between(local, 0.055, 0.08),
    isCoupleSeated: local >= coupleSits,
    halo: haloAt(local, coupleSits),
  };
}

/**
 * A table's moments: its ring drawn and its number set, in turn with the others; and once its
 * eighth guest sits, its ring traced in brighter gold, its number gilded, the lozenge blooming at
 * its centre and a warm glow under it.
 */
export function tableAt(local: number, index: number) {
  const drawn = 0.04 + index * TABLE_STAGGER;
  const closes = tableClosesAt(HALL_TABLES[index]?.number ?? 0);
  const bloom = within(local, closes + 0.004, 0.024);
  return {
    ring: between(local, drawn, drawn + 0.035),
    number: between(local, drawn + 0.035, drawn + 0.055),
    trace: between(local, closes, closes + 0.022),
    traced: 1 - 0.35 * between(local, closes + 0.02, closes + 0.04),
    gold: between(local, closes, closes + 0.012),
    bloom: ease(bloom) * (1 + 0.22 * Math.sin(Math.PI * bloom)),
    glow: between(local, closes, closes + 0.035),
  };
}

/** A table's eight chairs, from its centre: each drawn in turn, then taken as its guest sits. */
export function chairsAt(local: number, index: number) {
  const sits = SITS_AT.get(HALL_TABLES[index]?.number ?? 0) ?? [];
  return Array.from({ length: CHAIRS }, (_, chair) => {
    const appears = 0.06 + index * TABLE_STAGGER + chair * 0.003;
    const sitsAt = sits[chair] ?? Infinity;
    return {
      chair,
      ...onRound({ x: 0, y: 0 }, TABLE.chairRing, chairAngle(chair)),
      size: TABLE.chair * between(local, appears, appears + 0.01),
      isTaken: local >= sitsAt,
      halo: haloAt(local, sitsAt),
    };
  });
}

/** The arc that joins a household's chairs once its last guest sits: households kept together. */
export function householdArcAt(local: number, index: number) {
  const place = PLACES[index];
  if (!place) return null;
  const last = Math.max(...place.seats.map((seat) => seat.sits));
  const drawn = between(local, last, last + 0.02);
  if (drawn <= 0) return null;
  const from = chairAngle(place.chairs[0] ?? 0) - 0.3;
  const span = ((place.chairs.length - 1) * 2 * Math.PI) / CHAIRS + 0.6;
  return { centre: place.table, from, to: from + span, drawn };
}

/** Where a waiting card stands in the row, which closes up as each card ahead of it leaves. */
function slotAt(local: number, index: number): number {
  return PLACES.slice(0, index).reduce(
    (slot, ahead) => slot - between(local, ahead.departs + 0.012, ahead.departs + 0.03),
    index,
  );
}

/** A card waiting at the door, after it has come up into the row and until it leaves. */
export function queueSpotAt(local: number, index: number) {
  const place = PLACES[index];
  if (!place || local >= place.departs) return null;
  const order = Math.min(index, QUEUE.shown + 2);
  const opacity = between(local, 0.08 + order * 0.008, 0.12 + order * 0.008);
  if (opacity <= 0) return null;
  const slot = slotAt(local, index);
  const pile = Math.min(Math.max(0, slot - (QUEUE.shown - 1)), 3) * 2.5;
  const x = QUEUE.x + Math.min(slot, QUEUE.shown - 1) * QUEUE.gap + pile;
  return { x, y: QUEUE.y - pile + (1 - opacity) * 14, opacity };
}

/** A card on its way along the aisles, or null when it is not walking. */
export function walkAt(local: number, index: number): HallPoint | null {
  const place = PLACES[index];
  if (!place || local < place.departs || local >= place.arrives) return null;
  return pointAlong(place.route, between(local, place.departs, place.arrives));
}

/** A card arrived below its table, its halves parting and fading as its guests step out. */
export function openingAt(local: number, index: number) {
  const place = PLACES[index];
  if (!place || local < place.arrives) return null;
  const opacity = 1 - between(local, place.arrives + 0.006, place.arrives + 0.03);
  if (opacity <= 0) return null;
  const at = { x: place.table.x, y: place.table.y + TABLE.stop };
  return { at, part: CARD.opened * between(local, place.arrives, place.arrives + 0.02), opacity };
}

/** A guest on their way: out of the card, round the table outside the chairs, into their chair. */
function figureAt(local: number, seat: Seat, place: Place): HallPoint {
  const share = within(local, seat.starts, FIGURE);
  const offset = chairAngle(seat.chair) - DOWN;
  const turnBy = Math.atan2(Math.sin(offset), Math.cos(offset));
  const radius =
    lerp(TABLE.stop - 8, TABLE.orbit, ease(share / 0.3)) -
    (TABLE.orbit - TABLE.chairRing) * ease((share - 0.8) / 0.2);
  return onRound(place.table, radius, DOWN + turnBy * ease((share - 0.2) / 0.65));
}

/** The household's guests stepping out and walking to their chairs at this moment. */
export function figuresAt(local: number, index: number): HallPoint[] {
  const place = PLACES[index];
  if (!place) return [];
  return place.seats
    .filter((seat) => local > seat.starts && local < seat.sits)
    .map((seat) => figureAt(local, seat, place));
}

/** The faint gold trail behind a walking card, brightest at the card, fading once it arrives. */
export function trailAt(local: number, index: number) {
  const place = PLACES[index];
  if (!place || local < place.departs) return [];
  const fade = 1 - between(local, place.arrives, place.arrives + 0.03);
  if (fade <= 0) return [];
  const head = between(local, place.departs, place.arrives);
  const tail = Math.max(0, head - 0.5);
  const parts = 14;
  return Array.from({ length: parts }, (_, part) => ({
    from: pointAlong(place.route, lerp(tail, head, part / parts)),
    to: pointAlong(place.route, lerp(tail, head, (part + 1) / parts)),
    opacity: 0.75 * ((part + 1) / parts) * fade,
  }));
}

/** The finale's two rings of light, spreading out from the head table and gone by the end. */
export function ripplesAt(local: number) {
  return [FINALE, FINALE + 0.025].flatMap((from) => {
    const share = within(local, from, 1 - from);
    if (share <= 0 || share >= 1) return [];
    const opacity = 0.75 * (1 - share) * Math.min(1, share * 10);
    return [{ from, radius: 16 + 720 * ease(share), opacity }];
  });
}

/** How far the label has turned from "six tables" to "every table set". */
export function everyTableSetAt(local: number): number {
  return between(local, 0.92, 0.96);
}

/** The count beside the hall: who has sat, how far the last one's figure has risen, and whether it shows. */
export function hallCountAt(local: number) {
  const seated = SITTINGS.filter((sits) => sits <= local);
  const last = seated.at(-1);
  return {
    count: seated.length,
    rise: last === undefined ? 1 : ease(within(local, last, 0.006)),
    shown: between(local, 0.1, 0.15),
  };
}
