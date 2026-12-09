import { REPLYING } from './act-replies';
import {
  between,
  bloomAt,
  ease,
  haloAt,
  lerp,
  onRound,
  within,
  type ScenePoint,
} from './scene-motion';

/*
 * Act 4, the day (design PD-218): double doors drawn in gold under the invitation's arch open in
 * depth onto a room hung with lights; the households who replied are checked in on the phone at the
 * door, each sliding into its list with a gold tick, and the door answers where it stands: a bar of
 * its fanlight lights and the room grows warmer, until everyone is in and the keystone blooms. Then a
 * garland, and three photographs drawn in gold. Every frame is a pure function of the act's
 * progress, in the picture's own units (700 × 600).
 */

/** The doorway: its sides, the spring of its arch, its foot, and the arch's radius and centre. */
export const DOOR = {
  left: 220,
  right: 480,
  spring: 250,
  base: 540,
  radius: 130,
  centre: 350,
} as const;
export const DOOR_ARCH = `M${DOOR.left} ${DOOR.base} V${DOOR.spring} A${DOOR.radius} ${DOOR.radius} 0 0 1 ${DOOR.right} ${DOOR.spring} V${DOOR.base}`;
export const DOORWAY = `${DOOR_ARCH} Z`;

/** The households who replied in the first act check in here, in the same numbers. */
export const ARRIVING = REPLYING;
export const EVERYONE = ARRIVING.reduce((sum, household) => sum + household.seats, 0);

const FIRST_IN = 0.18;
const LAST_IN = 0.45;
const checkIn = (index: number) =>
  FIRST_IN + index * ((LAST_IN - FIRST_IN) / (ARRIVING.length - 1));

/** When the last household is checked in. */
export const ALL_IN = checkIn(ARRIVING.length - 1);

/** The doors and fanlight drawn, the doors' opening, the room within lit. */
export function doorsAt(local: number) {
  return {
    drawn: between(local, 0, 0.05),
    open: between(local, 0.04, 0.16),
    inside: between(local, 0.06, 0.18),
    fanlight: between(local, 0.03, 0.08),
  };
}

/** Where a point of a door leaf, `u` across from its hinge and `v` down, is seen as it swings. */
function projected(side: number, u: number, v: number, open: number): ScenePoint {
  const width = (DOOR.right - DOOR.left) / 2;
  const turn = (open * 100 * Math.PI) / 180;
  const hinge = side ? DOOR.right : DOOR.left;
  const flat = hinge + (side ? -1 : 1) * u * width * Math.cos(turn);
  const near = 650 / (650 + u * width * Math.sin(turn));
  const vanish = { x: DOOR.centre, y: 395 };
  const y = DOOR.spring + v * (DOOR.base - DOOR.spring);
  return { x: vanish.x + (flat - vanish.x) * near, y: vanish.y + (y - vanish.y) * near };
}

const quad = (side: number, open: number, [u0, u1, v0, v1]: readonly number[]) =>
  [
    projected(side, u0 ?? 0, v0 ?? 0, open),
    projected(side, u1 ?? 1, v0 ?? 0, open),
    projected(side, u1 ?? 1, v1 ?? 1, open),
    projected(side, u0 ?? 0, v1 ?? 1, open),
  ] as const;

/** A door leaf, left (0) or right (1): its outline, its two panels and its handle, as it swings. */
export function leafAt(local: number, side: number) {
  const { open } = doorsAt(local);
  return {
    outline: quad(side, open, [0, 1, 0, 1]),
    panels: [
      quad(side, open, [0.14, 0.86, 0.07, 0.44]),
      quad(side, open, [0.14, 0.86, 0.53, 0.93]),
    ],
    handle: projected(side, 0.88, 0.5, open),
  };
}

/** Everyone checked in so far, how far the count's last figure has risen, and whether it shows. */
export function arrivedAt(local: number) {
  const inside = ARRIVING.filter((_, index) => checkIn(index) <= local);
  const last = inside.length - 1;
  return {
    count: inside.reduce((sum, household) => sum + household.seats, 0),
    rise: last >= 0 ? ease(within(local, checkIn(last), 0.006)) : 1,
    shown: between(local, 0.1, 0.16),
    last,
  };
}

const BARS = 9;

/** When each of the fanlight's bars lights: as the arrivals pass its share of everyone. */
const BAR_LIT_AT = Array.from({ length: BARS }, (_, bar) => {
  let total = 0;
  const index = ARRIVING.findIndex((household) => {
    total += household.seats;
    return total >= (EVERYONE * (bar + 1)) / BARS - 0.5;
  });
  return checkIn(index);
});

/** The fanlight's nine bars, from the inner half-round to the arch, each lit in its turn. */
export function fanlightAt(local: number) {
  return BAR_LIT_AT.map((litAt, bar) => {
    const angle = Math.PI + ((bar + 1) * Math.PI) / (BARS + 1);
    const centre = { x: DOOR.centre, y: DOOR.spring };
    const to = onRound(centre, DOOR.radius - 4, angle);
    return {
      from: onRound(centre, 34, angle),
      to,
      drawn: between(local, 0.03 + bar * 0.004, 0.07 + bar * 0.004),
      isLit: local >= litAt,
      halo: haloAt(local, litAt, 3, 12),
    };
  });
}

/** Once everyone is in: the arch traced in brighter gold and the lozenge blooming at its keystone. */
export function closingAt(local: number) {
  return {
    traced: between(local, ALL_IN, ALL_IN + 0.04),
    keystone: bloomAt(within(local, ALL_IN + 0.005, 0.03)),
  };
}

/** The phone at the door, beside the doorway. */
export const PHONE = { x: 560, y: 452 } as const;
const ROW = 22;

/**
 * The phone: shown while the check-ins run, its list the latest households, the newest sliding in
 * at the top with its gold tick as the others move down.
 */
export function phoneAt(local: number) {
  const { last } = arrivedAt(local);
  const slide = last >= 0 ? ease(within(local, checkIn(last), 0.008)) : 1;
  const newestFirst = ARRIVING.slice(Math.max(0, last - 6), last + 1).reverse();
  const rows = newestFirst.map((household, row) => {
    const index = last - row;
    return {
      key: household.key,
      seats: household.seats,
      y: -48 + (row - (1 - slide)) * ROW,
      opacity: row === 0 ? slide : 1,
      tick: row === 0 ? bloomAt(within(local, checkIn(index) + 0.002, 0.012)) : 1,
    };
  });
  return {
    shown: between(local, 0.1, 0.16) * (1 - between(local, 0.48, 0.52)),
    rows,
    halo: last >= 0 ? haloAt(local, checkIn(last), 4, 9) : null,
  };
}

/** The garland across the room, and where along it a photograph is pegged. */
const ROPE = { from: 70, to: 630, ends: 352, low: 412 } as const;
export const GARLAND = `M${ROPE.from} ${ROPE.ends} Q${(ROPE.from + ROPE.to) / 2} ${ROPE.low} ${ROPE.to} ${ROPE.ends}`;
const garlandY = (x: number) => {
  const t = (x - ROPE.from) / (ROPE.to - ROPE.from);
  return (1 - t) ** 2 * ROPE.ends + 2 * (1 - t) * t * ROPE.low + t * t * ROPE.ends;
};

export function garlandAt(local: number): number {
  return between(local, 0.5, 0.55);
}

/** A photograph's frame, hanging from its peg. */
export const PHOTO = { width: 116, height: 140 } as const;
export const PHOTOS = [
  { x: 185, rotate: -5, sketch: 'dance' },
  { x: 350, rotate: 2, sketch: 'toast' },
  { x: 515, rotate: 6, sketch: 'cake' },
] as const;

export const photoStart = (index: number) => 0.52 + index * 0.04;

/** A photograph rising from below and turning to hang from its peg, its gold sketch drawing in. */
export function photoAt(local: number, index: number) {
  const photo = PHOTOS[index];
  const share = within(local, photoStart(index), 0.09);
  if (!photo || share <= 0) return null;
  const peg = { x: photo.x, y: garlandY(photo.x) };
  return {
    sketch: photo.sketch,
    peg,
    at: { x: photo.x, y: lerp(peg.y + 280, peg.y, ease(share)) },
    rotate: photo.rotate + (1 - ease(share)) * 12 * (index - 1),
    pegShown: between(local, photoStart(index) + 0.07, photoStart(index) + 0.09),
    drawn: between(local, photoStart(index) + 0.08, photoStart(index) + 0.14),
  };
}

/** How far the label has turned from the door to the photographs. */
export function photographsAt(local: number): number {
  return between(local, 0.5, 0.54);
}
