import { clamp } from './scene-motion';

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
