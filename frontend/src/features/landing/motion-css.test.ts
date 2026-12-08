// @vitest-environment node
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

const css = readFileSync(join(import.meta.dirname, 'landing.css'), 'utf8');
const shared = readFileSync(join(import.meta.dirname, '../../styles/app.css'), 'utf8');
const OPENING = '@media (prefers-reduced-motion: no-preference) {';

/** The block that opens at `start`, to its matching brace. */
function blockFrom(text: string, start: number): string {
  let depth = 0;
  for (let at = text.indexOf('{', start); at < text.length; at += 1) {
    if (text[at] === '{') depth += 1;
    if (text[at] === '}') depth -= 1;
    if (depth === 0) return text.slice(start, at + 1);
  }
  throw new Error('No end to the block');
}

/** One rule or keyframes block of the motion block, by what it starts with. */
function ruleOf(name: string): string {
  const at = motion.indexOf(name);
  if (at < 0) throw new Error(`No ${name}`);
  return blockFrom(motion, at);
}

const start = css.indexOf(OPENING);
const motion = blockFrom(css, start);
const elsewhere = css.slice(0, start) + css.slice(start + motion.length);

/** What moves on its own and must therefore hold with the page's pause (WCAG 2.2.2). */
const ONGOING = ['.ambient-marquee', '.foil-names'];
const FRONT_PAGE_MOTION = [
  '.tick-rise',
  '.rule-draw',
  '.rule-draw-now',
  '@keyframes card-rise',
  '@keyframes unfold',
  '@keyframes deal-lift',
  '@keyframes deal-settle',
  '@keyframes sheen',
  '@keyframes env-life',
  '@keyframes flap-open',
  '.ambient-marquee',
  '.deck-card.is-lifting',
  '.deck-card.is-settling',
  '.story.is-pinned',
  '.story-stage',
];

/**
 * The only things that fade or wait folded away (⚠ DESIGN_SYSTEM §8): the Unsealing's envelope and
 * seal, the hero's tool cards until the deck has risen out of it (`unfold`), the riffle's front
 * invitation as it lifts away and settles behind the stack, and the scroll story's scenes as one
 * act hands the stage to the next. All are decoration, inside a picture named for screen readers
 * or hidden from them, finished at rest and under reduced motion.
 */
const HIDING = [
  '@keyframes env-life',
  '@keyframes seal-left',
  '@keyframes seal-right',
  '@keyframes unfold',
  '@keyframes deal-lift',
  '@keyframes deal-settle',
  '.stage-scene {',
  '.stage-scene.is-current {',
];

describe('the front page’s motion rules (PD-218)', () => {
  it.each(FRONT_PAGE_MOTION)(
    '%s moves only when motion is welcome, and only on the front page',
    (selector) => {
      expect(motion).toContain(selector);
      expect(elsewhere).not.toContain(selector);
      expect(shared).not.toContain(selector);
    },
  );

  it.each(ONGOING)('holds %s with the page’s pause', (selector) => {
    expect(motion).toContain(`.motion-paused ${selector}`);
  });

  it('shows no envelope at all unless motion is welcome', () => {
    expect(elsewhere).toMatch(/\.env-part \{\s*display: none;/);
  });

  it('hides only the envelope, its seal, the folded tools, the riffle’s lifted invitation and the story’s scenes, so no content waits', () => {
    const rest = HIDING.reduce((text, name) => text.replace(ruleOf(name), ''), motion);
    expect(rest).not.toMatch(/opacity|visibility|scale:\s*0;|scale\(0\)/);
  });

  it('raises the deck as one square stack where script will open it, so its fan arrives by transition', () => {
    const withScript = ruleOf('@media (scripting: enabled)');
    expect(withScript).toContain('.hero-stage:not(.is-open) .hero-deck .deck-card {');
    expect(withScript).toMatch(/transform: none;/);
    expect(ruleOf('.hero-stage:not(.is-open) .hero-deck .deck-card {')).not.toMatch(/transform:/);
  });

  it('lets a riffle’s move under way finish through a pause, so no half-gone invitation is held', () => {
    expect(motion).not.toMatch(/\.motion-paused \.deck-card/);
  });

  it('eases the photograph, the deck and the tools into their depth', () => {
    const depth = ruleOf('.hero-photo,');
    expect(depth).toMatch(/\.hero-tool \{/);
    expect(depth).toMatch(/transition: transform/);
  });

  it('turns the stack over unseen: the lift ends invisible and held, the settle starts so', () => {
    expect(ruleOf('.deck-card.is-lifting {')).toMatch(/ forwards;/);
    expect(ruleOf('@keyframes deal-lift')).toMatch(/to \{\s*opacity: 0;/);
    expect(ruleOf('@keyframes deal-settle')).toMatch(/from \{\s*opacity: 0;/);
  });

  it('animates nothing outside the motion block', () => {
    expect(elsewhere).not.toMatch(/\banimation\b|@keyframes/);
  });
});
