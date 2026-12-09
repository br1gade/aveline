/**
 * The hero's sample (design PD-218): four fictional households, each with its invitation in the deck,
 * its table and its seats, and the counts that move as the deck riffles. The keys name their words
 * in `samples.<language>.households`.
 */
export const HOUSEHOLDS = [
  { key: 'petrosyan', table: 4, seats: 3 },
  { key: 'hakobyan', table: 7, seats: 2 },
  { key: 'sargsyan', table: 2, seats: 4 },
  { key: 'grigoryan', table: 5, seats: 2 },
] as const;

export type Household = (typeof HOUSEHOLDS)[number];

/** One of the four households, by its key, with the table and seats its cards give it. */
export function heroHousehold(key: Household['key']): Household {
  const household = HOUSEHOLDS.find((each) => each.key === key);
  if (!household) throw new Error(`The sample has no ${key} household`);
  return household;
}

/** Where the sample starts: who is coming, who is still to answer, who is in at the door. */
export const SAMPLE_START = { coming: 86, waiting: 12, arrived: 64 };

/**
 * Replies until nobody is left to answer, one quiet step on that, then the sample begins again:
 * the first step and the twelve replies, then the hold.
 */
export const STORY_LENGTH = SAMPLE_START.waiting + 2;

export interface StoryFrame {
  coming: number;
  waiting: number;
  arrived: number;
  /** A reply came in at this step, so its numbers rise into place; not on the hold or a restart. */
  hasTicked: boolean;
}

export function storyAt(step: number): StoryFrame {
  const inCycle = step % STORY_LENGTH;
  const answered = Math.min(inCycle, SAMPLE_START.waiting);
  return {
    coming: SAMPLE_START.coming + answered,
    waiting: SAMPLE_START.waiting - answered,
    arrived: SAMPLE_START.arrived + answered,
    hasTicked: inCycle > 0 && inCycle <= SAMPLE_START.waiting,
  };
}
