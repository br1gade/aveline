import type { Page } from '@playwright/test';

import { expectNoSidewaysScroll } from './support/checks';
import { expect, test } from './support/fixtures';

/**
 * The front page's riffle in a real browser (design PD-218): the deck parts, and the drawn
 * invitation goes to the back where no card covers it, so the change of layer is never seen. Only
 * layout can tell, so this is where it is proved: clear of every card at the swap, the page never
 * widened, the hero's words beside the picture uncovered, and the caption under it showing.
 */

type Point = readonly [number, number];
type Quad = readonly Point[];

/** Separating-axis distance between two convex quads: above 0 they are that far apart. */
function gap(a: Quad, b: Quad): number {
  let best = -Infinity;
  for (const poly of [a, b]) {
    poly.forEach(([x1, y1], i) => {
      const [x2, y2] = poly[(i + 1) % poly.length] ?? [x1, y1];
      const length = Math.hypot(y2 - y1, x1 - x2);
      const on = (quad: Quad) => quad.map(([x, y]) => (x * (y2 - y1) + y * (x1 - x2)) / length);
      best = Math.max(
        best,
        Math.min(...on(b)) - Math.max(...on(a)),
        Math.min(...on(a)) - Math.max(...on(b)),
      );
    });
  }
  return best;
}

/** A card's corners, as fractions of its box, where a probe is pinned to read them. */
const CORNERS: readonly Point[] = [
  [0, 0],
  [1, 0],
  [1, 1],
  [0, 1],
];

/** A card's real corners, from probes pinned inside it: a turned card's box is not its outline. */
async function pinCorners(page: Page): Promise<void> {
  // Before React runs, markup of our own is a mismatch with the server's. The page's buttons work once
  // it has.
  await expect(page.locator('button:disabled')).toHaveCount(0);
  await page.evaluate((corners) => {
    for (const card of document.querySelectorAll<HTMLElement>('.deck-card')) {
      card.style.position = 'relative';
      for (const [x, y] of corners) {
        const probe = document.createElement('i');
        probe.className = 'corner';
        probe.style.cssText = `position:absolute;left:${x * 100}%;top:${y * 100}%`;
        card.append(probe);
      }
    }
  }, CORNERS);
}

/** Opens the front page with the hero's picture in view, where its motion may run. */
async function openHero(page: Page, language: string): Promise<void> {
  await page.goto(`/?lang=${language}`);
  await page.evaluate(() => {
    const top = document.querySelector('.hero-stage')?.getBoundingClientRect().top ?? 0;
    window.scrollTo({ top: top + window.scrollY - 40, behavior: 'instant' });
  });
  await page.locator('.hero-stage.is-open').waitFor({ timeout: 15_000 });
  await pinCorners(page);
}

/** How far the caption's top lies below the deck's lowest corner, once nothing on it moves. */
async function captionClearance(page: Page): Promise<number> {
  await page.waitForFunction(() =>
    (document.querySelector('.hero-deck')?.getAnimations({ subtree: true }) ?? []).every(
      (move) => move instanceof CSSAnimation && move.animationName === 'sheen',
    ),
  );
  return page.evaluate(() => {
    const corners = [...document.querySelectorAll('.deck-card > .corner')];
    const lowest = Math.max(...corners.map((corner) => corner.getBoundingClientRect().top));
    const caption = document.querySelector('.hero-figure figcaption');
    return (caption?.getBoundingClientRect().top ?? -Infinity) - lowest;
  });
}

interface Held {
  drawn: Quad;
  others: Quad[];
  /** Every line of the hero's words outside the picture. */
  words: Quad[];
}

/**
 * The deck held where the swap happens, at the lift's end (0.6 s), as parted as it gets: every move
 * on it paused there, the foil's sheen apart. Then where each card and each line of words stands.
 */
async function heldAtTheSwap(page: Page): Promise<Held> {
  await page.locator('.deck-card.is-lifting').waitFor({ timeout: 15_000 });
  await page.evaluate(() => {
    const moves = document.querySelector('.hero-deck')?.getAnimations({ subtree: true }) ?? [];
    for (const move of moves.filter(
      (m) => !(m instanceof CSSAnimation && m.animationName === 'sheen'),
    )) {
      move.pause();
      move.currentTime = 599;
    }
  });
  return page.evaluate(() => {
    const quad = (card: Element) =>
      [...card.querySelectorAll(':scope > .corner')].map((corner) => {
        const { left, top } = corner.getBoundingClientRect();
        return [left, top] as const;
      });
    // Each line of words as set, not its block's box, which runs to the column's edge.
    const lines = (band: Element, picture: Element | null | undefined) => {
      const found: (readonly (readonly [number, number])[])[] = [];
      const walker = document.createTreeWalker(band, NodeFilter.SHOW_TEXT);
      for (let text = walker.nextNode(); text; text = walker.nextNode()) {
        if (!text.textContent?.trim() || picture?.contains(text)) continue;
        const range = document.createRange();
        range.selectNodeContents(text);
        for (const r of range.getClientRects()) {
          found.push([
            [r.left, r.top],
            [r.right, r.top],
            [r.right, r.bottom],
            [r.left, r.bottom],
          ]);
        }
      }
      return found;
    };
    const band = document.querySelector('.hero-band') ?? document.body;
    return {
      drawn: quad(document.querySelector('.deck-card.is-lifting') ?? document.body),
      others: [...document.querySelectorAll('.deck-card:not(.is-lifting)')].map(quad),
      words: lines(band, document.querySelector('.hero-figure')?.parentElement),
    };
  });
}

/** Where the drawn card stands from the others and from the words, the nearest of each. */
function clearances({ drawn, others, words }: Held) {
  return {
    apart: Math.min(...others.map((other) => gap(drawn, other))),
    fromWords: Math.min(Infinity, ...words.map((line) => gap(drawn, line))),
  };
}

/** Each side of where the card turns left (768 px) and where the words come beside (1024 px). */
const WIDE = [767, 768, 1024, 1440];

test.describe('the hero’s riffle (PD-218)', () => {
  test('draws the front invitation clear of every card, inside the window, the caption showing', async ({
    page,
  }) => {
    await openHero(page, 'en');
    expect(await captionClearance(page), 'caption under the deck').toBeGreaterThan(0);
    const { apart } = clearances(await heldAtTheSwap(page));
    expect(apart, 'drawn card clear of the others').toBeGreaterThan(0);
    await expectNoSidewaysScroll(page);
  });

  for (const width of WIDE) {
    for (const language of ['en', 'hy', 'ru']) {
      test(`does so at ${width} px in ${language}, off the hero’s words`, async ({
        page,
      }, info) => {
        test.skip(info.project.name !== 'desktop', 'wide widths, on the desktop project');
        await page.setViewportSize({ width, height: 900 });
        await openHero(page, language);
        expect(await captionClearance(page), 'caption under the deck').toBeGreaterThan(0);
        const { apart, fromWords } = clearances(await heldAtTheSwap(page));
        expect(apart, 'drawn card clear of the others').toBeGreaterThan(0);
        expect(fromWords, 'drawn card off the words').toBeGreaterThan(0);
        await expectNoSidewaysScroll(page);
      });
    }
  }

  test('rests whole with its caption showing when motion is unwelcome', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/?lang=en');
    await pinCorners(page);
    expect(await captionClearance(page), 'caption under the deck').toBeGreaterThan(0);
    await expect(page.locator('.deck-card.is-lifting')).toHaveCount(0);
  });
});
