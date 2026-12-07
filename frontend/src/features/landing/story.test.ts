import { describe, expect, it } from 'vitest';

import { STORY_LENGTH, storyAt } from './story';

describe('the hero’s sample (PD-218)', () => {
  it('starts where the server drew it, nothing yet changed', () => {
    expect(storyAt(0)).toEqual({
      coming: 86,
      waiting: 12,
      arrived: 64,
      hasTicked: false,
    });
  });

  it('turns each riffle into one more coming and one more at the door', () => {
    expect(storyAt(1)).toMatchObject({ coming: 87, waiting: 11, arrived: 65, hasTicked: true });
  });

  it('holds one quiet step once nobody is left to answer, then begins again without a tick', () => {
    expect(storyAt(12)).toMatchObject({ coming: 98, waiting: 0, arrived: 76, hasTicked: true });
    expect(storyAt(13)).toMatchObject({ coming: 98, waiting: 0, hasTicked: false });
    expect(storyAt(STORY_LENGTH)).toEqual(storyAt(0));
  });
});
