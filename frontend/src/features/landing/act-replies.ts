import {
  between,
  bloomAt,
  ease,
  haloAt,
  lerp,
  onRound,
  quadAt,
  within,
  type ScenePoint,
} from './scene-motion';
import { heroHousehold } from './story';

/*
 * Act 1, the replies (design PD-218): the invitation's arch draws itself, and each household's reply
 * flies in as an escort card that becomes a pair of gold laurel leaves, two branches climbing the
 * arch to its keystone, while the count of those coming rises. The households still to answer wait
 * as outlined leaves. The volley closes a little after half the act, then holds. Every frame is a
 * pure function of the act's progress, in the picture's own units (700 × 600).
 */

/** The invitation's arch: its sides, the dome from its spring, and the keystone at its top. */
const ARCH = { left: 150, right: 550, base: 560, spring: 300, radius: 200, centre: 350 } as const;
export const ARCH_PATH = `M${ARCH.left} ${ARCH.base} V${ARCH.spring} A${ARCH.radius} ${ARCH.radius} 0 0 1 ${ARCH.right} ${ARCH.spring} V${ARCH.base}`;
export const KEYSTONE = { x: ARCH.centre, y: ARCH.spring - ARCH.radius } as const;

/** Where the count stands in the dome, its top placing it there; no card crosses it. */
export const COUNT_BOX = { left: 240, right: 460, top: 240, bottom: 312 } as const;

/**
 * The households who reply that they are coming, in the order their replies land: the hero's four
 * (`story.ts`) among them. The keys name their words in `samples.<language>.families`.
 */
export const REPLYING = [
  heroHousehold('sargsyan'),
  { key: 'karapetyan', seats: 9 },
  heroHousehold('petrosyan'),
  { key: 'khachatryan', seats: 8 },
  heroHousehold('hakobyan'),
  { key: 'galstyan', seats: 10 },
  heroHousehold('grigoryan'),
  { key: 'mkrtchyan', seats: 9 },
  { key: 'gasparyan', seats: 10 },
  { key: 'poghosyan', seats: 8 },
  { key: 'stepanyan', seats: 11 },
  { key: 'melkonyan', seats: 10 },
] as const;

export type ReplyingHousehold = (typeof REPLYING)[number];

/** The households still to answer, by their seats: unnamed, as nobody has heard from them yet. */
export const STILL_TO_ANSWER = [3, 4, 2, 3] as const;

const seatsOf = (seats: readonly number[]) => seats.reduce((sum, each) => sum + each, 0);

export const INVITED =
  seatsOf(REPLYING.map((household) => household.seats)) + seatsOf(STILL_TO_ANSWER);

/* The timing, as shares of the act: the arch draws itself, then the volley of replies. */
const DRAWN = 0.06;
const FLIGHT = 0.09;
const LAST_LANDS = 0.55;
const replyStart = (index: number) =>
  DRAWN + index * ((LAST_LANDS - FLIGHT - DRAWN) / (REPLYING.length - 1));

/** When the last reply lands and the wreath closes. */
export const REPLIES_CLOSE = replyStart(REPLYING.length - 1) + FLIGHT;

/**
 * The branches: up the arch's inner sides, 26 within it, from `bottom`, then round its dome to
 * just short of the keystone.
 */
const BRANCH_RADIUS = ARCH.radius - 26;
const BRANCH = {
  x: ARCH.centre - BRANCH_RADIUS,
  bottom: 430,
  spring: ARCH.spring,
  radius: BRANCH_RADIUS,
  centre: ARCH.centre,
} as const;
const STRAIGHT = BRANCH.bottom - BRANCH.spring;
const BRANCH_LENGTH = STRAIGHT + (Math.PI / 2) * BRANCH.radius;
const SLOTS = 8;

/** The two stems, left and right, as drawn, each stopping short of the keystone. */
const STEMS = [0, 1].map((side) => {
  const x = side ? 700 - BRANCH.x : BRANCH.x;
  const end = BRANCH.centre + (side ? 6 : -6);
  return `M${x} ${BRANCH.bottom} V${BRANCH.spring} A${BRANCH.radius} ${BRANCH.radius} 0 0 ${side ? 0 : 1} ${end} ${BRANCH.spring - BRANCH.radius}`;
});

/** A place on a branch, `distance` up it, and the direction the branch grows there. */
export interface BranchPoint extends ScenePoint {
  angle: number;
}

function branchAt(distance: number, side: number): BranchPoint {
  const turn = Math.max(0, distance - STRAIGHT) / BRANCH.radius;
  const onLeft =
    distance <= STRAIGHT
      ? { x: BRANCH.x, y: BRANCH.bottom - distance, angle: -Math.PI / 2 }
      : {
          ...onRound({ x: BRANCH.centre, y: BRANCH.spring }, BRANCH.radius, Math.PI + turn),
          angle: Math.PI + turn + Math.PI / 2,
        };
  return side ? { x: 700 - onLeft.x, y: onLeft.y, angle: Math.PI - onLeft.angle } : onLeft;
}

/** How far up its branch a pair of leaves sits, as a share of the branch. */
const slotShare = (slot: number) => ((slot + 0.35) / SLOTS) * 0.97;
const leafLength = (seats: number) => 16 + seats * 1.3;

/** Each reply's side, place on its branch, moments and the edge of the picture it flies in from. */
const PLACES = REPLYING.map((household, index) => {
  const side = index % 2;
  const reach = slotShare(Math.floor(index / 2));
  const starts = replyStart(index);
  return {
    household,
    side,
    reach,
    at: branchAt(reach * BRANCH_LENGTH, side),
    starts,
    lands: starts + FLIGHT,
    from: { x: side ? 820 : -120, y: 150 + ((index * 97) % 360) },
  };
});

/** The arch drawn, its keystone's outline, and once the wreath closes, the trace, bloom and glow. */
export function archAt(local: number) {
  return {
    drawn: between(local, 0, 0.045),
    keystoneOutline: between(local, 0.025, 0.05),
    traced: between(local, REPLIES_CLOSE, REPLIES_CLOSE + 0.03),
    keystone: bloomAt(within(local, REPLIES_CLOSE + 0.005, 0.03)),
    glow: between(local, REPLIES_CLOSE, REPLIES_CLOSE + 0.05),
  };
}

/** How far a stem has grown: up to its newest leaf, reaching for it just before it lands. */
function reachAt(local: number, side: number): number {
  const grown = PLACES.filter((place) => place.side === side && local >= place.lands - 0.012);
  const last = grown.at(-1);
  if (!last) return 0;
  const before = grown.at(-2)?.reach ?? 0;
  return lerp(before, last.reach, within(local, last.lands - 0.012, 0.012));
}

/** The two stems: a faint track drawn with the arch, and the gold stem grown so far. */
export function stemsAt(local: number) {
  const track = between(local, 0.02, 0.055);
  return STEMS.map((path, side) => ({ path, track, reach: reachAt(local, side) }));
}

/** The pairs of gold leaves of the replies landed so far, each opening with a bloom and a ring. */
export function leavesAt(local: number) {
  return PLACES.filter((place) => local > place.lands).map((place) => ({
    key: place.household.key,
    at: place.at,
    length: leafLength(place.household.seats),
    bloom: bloomAt(within(local, place.lands, 0.02)),
    halo: haloAt(local, place.lands, 6, 12),
  }));
}

/** The outlined pairs near the keystone: the households still to answer. */
export function outlinesAt(local: number) {
  const shown = 0.55 * between(local, 0.035, 0.06);
  return STILL_TO_ANSWER.map((seats, index) => ({
    at: branchAt(slotShare(REPLYING.length / 2 + Math.floor(index / 2)) * BRANCH_LENGTH, index % 2),
    length: leafLength(seats),
    shown,
  }));
}

/** The reply cards in the air: each from its own side, turning straight and shrinking as it lands. */
export function cardsAt(local: number) {
  return PLACES.flatMap((place) => {
    const share = within(local, place.starts, FLIGHT);
    if (share <= 0 || share >= 1) return [];
    const control = { x: place.side ? 640 : 60, y: (place.from.y + place.at.y) / 2 - 40 };
    return [
      {
        key: place.household.key,
        seats: place.household.seats,
        side: place.side,
        at: quadAt(place.from, control, place.at, ease(share)),
        rotate: (1 - ease(share)) * (place.side ? 12 : -12),
        scale: 1 - 0.8 * ease((share - 0.7) / 0.3),
        opacity: 1 - ease((share - 0.85) / 0.15),
      },
    ];
  });
}

/** Those coming so far, how far the last figure has risen, and whether the count shows yet. */
export function comingAt(local: number) {
  const landed = PLACES.filter((place) => place.lands <= local);
  const last = landed.at(-1);
  return {
    count: seatsOf(landed.map((place) => place.household.seats)),
    rise: last ? ease(within(local, last.lands, 0.006)) : 1,
    shown: between(local, 0.03, 0.06),
  };
}
