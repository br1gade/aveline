/**
 * The scroll story's motion (design PD-218): pure functions of an act's progress, `local`, from 0 as
 * its words reach the focus line to 1 when it has played. Every act's picture is built from these,
 * so each plays with the scroll, rewinds exactly, and stands finished at 1.
 */

/** A point in an act's picture, in the picture's own units (700 wide, 600 tall). */
export interface ScenePoint {
  x: number;
  y: number;
}

/** An escort card, as the seating plan and the replies draw it, and how far its halves part. */
export const ESCORT_CARD = { width: 92, height: 28, opened: 8 } as const;

export const clamp = (value: number) => Math.min(1, Math.max(0, value));

/** Slow at both ends, as a hand would move it. */
export function ease(t: number): number {
  const x = clamp(t);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

/** A share of the act, 0 to 1, between two of its moments, eased. */
export function between(local: number, from: number, to: number): number {
  return ease((local - from) / (to - from));
}

/** How far through a moment that lasts `span` from `from`, unshaped. */
export const within = (local: number, from: number, span: number) => clamp((local - from) / span);

export const lerp = (from: number, to: number, share: number) => from + (to - from) * share;

/** Grown to full size with a slight swell past it, as a flower opens: the scale of a bloom. */
export function bloomAt(share: number): number {
  return ease(share) * (1 + 0.22 * Math.sin(Math.PI * share));
}

/** A place on a round about `centre`, `angle` clockwise from the right. */
export function onRound(centre: ScenePoint, radius: number, angle: number): ScenePoint {
  return { x: centre.x + radius * Math.cos(angle), y: centre.y + radius * Math.sin(angle) };
}

/** A point on a gentle curve from `from` to `to`, bent toward `control`. */
export function quadAt(
  from: ScenePoint,
  control: ScenePoint,
  to: ScenePoint,
  t: number,
): ScenePoint {
  const curve = (a: number, b: number, c: number) =>
    (1 - t) ** 2 * a + 2 * (1 - t) * t * b + t * t * c;
  return { x: curve(from.x, control.x, to.x), y: curve(from.y, control.y, to.y) };
}

/** A soft ring that widens and fades as something arrives: a guest sitting, a leaf, a check-in. */
export interface Halo {
  radius: number;
  opacity: number;
}

/** The ring of something that arrived at `at`, from `base` outward, or none outside its moment. */
export function haloAt(local: number, at: number, base: number, grow = 10): Halo | null {
  const share = within(local, at, 0.014);
  if (share <= 0 || share >= 1) return null;
  return { radius: base + grow * ease(share), opacity: 0.7 * (1 - share) };
}

/** The gold seal pressed on at `at`: how far it has bloomed, and its ring. */
export function sealAt(local: number, at: number, radius: number) {
  return { bloom: bloomAt(within(local, at, 0.026)), halo: haloAt(local, at + 0.01, radius, 12) };
}
