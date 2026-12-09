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
  '.hero-deck.is-parting',
  '.story.is-pinned',
  '.story-stage',
  ".story-step[data-act='replies']",
  ".story-step[data-act='tables']",
  ".story-step[data-act='kitchen']",
  ".story-step[data-act='day']",
];

/**
 * The only things that fade or wait folded away (⚠ DESIGN_SYSTEM §8): the Unsealing's envelope and
 * seal, the hero's tool cards until the deck has risen out of it (`unfold`), and the scroll story's
 * scenes as one act hands the stage to the next. All are decoration, inside a picture named for
 * screen readers or hidden from them, finished at rest and under reduced motion. The riffle hides
 * nothing: its invitation goes behind the others where none covers it.
 */
const HIDING = [
  '@keyframes env-life',
  '@keyframes seal-left',
  '@keyframes seal-right',
  '@keyframes unfold',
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

  it('gilds the envelope’s sides and foot, not the fold at its top, so no line crosses the rising cards', () => {
    // The fold is the back's top edge, and a fold is not gilded.
    expect(ruleOf('.env-back {')).not.toMatch(/border/);
    // Of every rule that names the edge, in order, the last border declaration leaves its top bare.
    const edge = [...motion.matchAll(/\.env-edge \{[^}]*\}/g)].map(([rule]) => rule).join('\n');
    const borders = edge.match(/border[\w-]*:[^;]*;/g) ?? [];
    expect(borders.at(-1)).toBe('border-width: 0 1px 1px;');
  });

  it('shows no envelope at all unless motion is welcome', () => {
    expect(elsewhere).toMatch(/\.env-part \{\s*display: none;/);
  });

  it('hides only the envelope, its seal, the folded tools and the story’s scenes, so no content waits', () => {
    const rest = HIDING.reduce((text, name) => text.replace(ruleOf(name), ''), motion);
    expect(rest).not.toMatch(/opacity|visibility|scale:\s*0;|scale\(0\)/);
  });

  it('raises the deck as one square stack where script will open it, so its fan arrives by transition', () => {
    const withScript = ruleOf('@media (scripting: enabled)');
    expect(withScript).toContain('.hero-stage:not(.is-open) .hero-deck .deck-card {');
    expect(withScript).toMatch(/transform: none;/);
    expect(ruleOf('.hero-stage:not(.is-open) .hero-deck .deck-card {')).not.toMatch(/transform:/);
  });

  it('lets a riffle’s move under way finish through a pause, so the deck is never held parted', () => {
    expect(motion).not.toMatch(/\.motion-paused[^{,]*(deck|is-lifting|is-settling|is-parting)/);
  });

  it('eases the photograph, the deck and the tools into their depth', () => {
    const depth = ruleOf('.hero-photo,');
    expect(depth).toMatch(/\.hero-tool \{/);
    expect(depth).toMatch(/transition: transform/);
  });

  it('parts the deck so the drawn invitation changes place clear of the others, held there till then', () => {
    expect(ruleOf('.deck-card.is-lifting {')).toMatch(/ forwards;/);
    // One pose, the lift's end and the settle's start, so the swap moves nothing.
    expect(motion).toMatch(
      /--drawn: translate\(calc\(var\(--side\) \* var\(--card-out\)\), -2cqw\)/,
    );
    expect(ruleOf('@keyframes deal-lift')).toMatch(/to \{\s*transform: var\(--drawn\);/);
    expect(ruleOf('@keyframes deal-settle')).toMatch(/from \{\s*transform: var\(--drawn\);/);
    expect(ruleOf('.hero-deck.is-parting .deck-card:not(.is-lifting) {')).toMatch(
      /translate: calc\(var\(--side\) \* -1 \* var\(--deck-out\)\) 0;/,
    );
    expect(ruleOf('@media (min-width: 768px)')).toMatch(/--side: -1;/);
  });

  it('keeps a card drawn past a phone’s edge from widening the page', () => {
    expect(ruleOf('section:has(> .hero-band) {')).toMatch(/overflow-x: clip;/);
    // Only while motion is welcome, where a card is ever drawn aside.
    expect(elsewhere).not.toContain('.hero-band');
  });

  it('animates nothing outside the motion block', () => {
    expect(elsewhere).not.toMatch(/\banimation\b|@keyframes/);
  });
});
