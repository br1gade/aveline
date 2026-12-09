import type { Page } from '@playwright/test';

import { CHAPTERS } from '../../src/features/landing/scroll-story';
import { expectNoSidewaysScroll } from './support/checks';
import { expect, LANGUAGES, test, type Language } from './support/fixtures';

/**
 * The front page's scroll story in a real browser (design PD-218). Each act's picture is proved in
 * unit tests, pure functions of its progress; what only a browser shows is proved here: the
 * window's scroll driving each act and rewinding it exactly, the paper kept inside the picture, the
 * words fitting their paper in each language, a phone's stage showing counts for names, the count
 * over the replies' picture never covered, each act's length, and the still story under reduced
 * motion. Needs only the client, not the backend.
 */

interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/** Moments through an act, start and end included. */
const MOMENTS = Array.from({ length: 41 }, (_, step) => step / 40);

/** The acts whose paper never passes the picture's sides; the replies' cards fly in from beyond. */
const PAPER_STAYS_IN = new Set(['kitchen', 'day']);

const overlaps = (a: Box, b: Box) =>
  a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;

const isWithin = (inner: Box, outer: Box, slack = 0.5) =>
  inner.left >= outer.left - slack &&
  inner.right <= outer.right + slack &&
  inner.top >= outer.top - slack &&
  inner.bottom <= outer.bottom + slack;

/** Opens the front page at its top, so the story lies below the window and is pinned as it plays. */
async function openStory(page: Page, language: Language): Promise<void> {
  await page.goto(`/?lang=${language}`);
  await page.locator('.story.is-pinned').waitFor();
}

/**
 * Scrolls to where act `act` has played `local` of its way: its step's top past the focus line by
 * nine tenths of its height times `local`, as `stepProgress` reads it. Instant, as the page itself
 * scrolls smoothly. The act is brought to the line first, so the sticky marker stands where it stays.
 */
async function scrollToAct(page: Page, act: number, local: number): Promise<void> {
  await page.evaluate(
    ({ act, local }) => {
      const step = document.querySelectorAll('.story-step')[act];
      const focus = document.querySelector('.story-focus');
      if (!step || !focus) throw new Error('No pinned story on the page');
      step.scrollIntoView({ block: 'center', behavior: 'instant' });
      const box = step.getBoundingClientRect();
      const line = focus.getBoundingClientRect().top;
      const top = box.top + window.scrollY - line + local * 0.9 * box.height;
      window.scrollTo({ top: Math.round(top), behavior: 'instant' });
    },
    { act, local },
  );
}

/** An act's picture once two reads agree: WebKit lands a scroll's update a frame after the scroll. */
async function settledScene(page: Page, act: number): Promise<string> {
  let last = '';
  for (let read = 0; read < 12; read += 1) {
    const now = await page.evaluate(
      (act) =>
        new Promise<string>((resolve) => {
          requestAnimationFrame(() =>
            requestAnimationFrame(() =>
              resolve(document.querySelectorAll('.story-scene')[act]?.innerHTML ?? ''),
            ),
          );
        }),
      act,
    );
    if (now === last) return now;
    last = now;
  }
  return last;
}

/** The boxes, in the window, of an act's elements that `selector` names, and of the act itself. */
async function boxesIn(page: Page, act: number, selector: string): Promise<Box[]> {
  return page.evaluate(
    ({ act, selector }) => {
      const scene = document.querySelectorAll('.story-scene')[act];
      const found =
        selector === ':scope' ? [scene] : [...(scene?.querySelectorAll(selector) ?? [])];
      return found.flatMap((element) => {
        if (!element) return [];
        const { left, top, right, bottom } = element.getBoundingClientRect();
        return [{ left, top, right, bottom }];
      });
    },
    { act, selector },
  );
}

async function sceneBox(page: Page, act: number): Promise<Box> {
  const [box] = await boxesIn(page, act, ':scope');
  if (!box) throw new Error(`No picture for act ${act + 1}`);
  return box;
}

/** The act on the stage. */
const currentAct = (page: Page) =>
  page.evaluate(() =>
    [...document.querySelectorAll('.story-scene')].findIndex((scene) =>
      scene.classList.contains('is-current'),
    ),
  );

/**
 * Pairs of a piece of text and the paper it is written on, as drawn, for the act's paper groups:
 * each `text` shown in the group (not hidden on this screen) and all of the group's paper, as an
 * opening card is two halves.
 */
async function wordsOnPaper(page: Page, act: number): Promise<Array<[Box, Box]>> {
  return page.evaluate((act) => {
    const scene = document.querySelectorAll('.story-scene')[act];
    const box = (element: Element) => {
      const { left, top, right, bottom } = element.getBoundingClientRect();
      return { left, top, right, bottom };
    };
    const shown = (element: Element) => getComputedStyle(element).display !== 'none';
    return [...(scene?.querySelectorAll('g[data-theme="ivory"]') ?? [])].flatMap((group) => {
      const papers = [...group.querySelectorAll(':scope > rect.scene-paper')].map(box);
      if (papers.length === 0) return [];
      const paper = {
        left: Math.min(...papers.map((each) => each.left)),
        top: Math.min(...papers.map((each) => each.top)),
        right: Math.max(...papers.map((each) => each.right)),
        bottom: Math.max(...papers.map((each) => each.bottom)),
      };
      return [...group.querySelectorAll(':scope > text')]
        .filter(shown)
        .map((text) => [box(text), paper] as [Box, Box]);
    });
  }, act);
}

/** Each vendor's name and the tab it is written on, once the sheet has torn. */
async function namesOnTabs(page: Page): Promise<Array<[Box, Box]>> {
  return page.evaluate(() => {
    const box = (element: Element) => {
      const { left, top, right, bottom } = element.getBoundingClientRect();
      return { left, top, right, bottom };
    };
    return [...document.querySelectorAll('.kitchen-tab')].flatMap((name) => {
      const tab = name.parentElement?.querySelector('rect.scene-paper');
      return tab ? [[box(name), box(tab)] as [Box, Box]] : [];
    });
  });
}

/** The phone's list at the door: each shown name and count, and the screen they are on. */
async function rowsOnScreen(page: Page): Promise<Array<[Box, Box]>> {
  return page.evaluate(() => {
    const box = (element: Element) => {
      const { left, top, right, bottom } = element.getBoundingClientRect();
      return { left, top, right, bottom };
    };
    const screen = document.querySelector('.day-screen');
    if (!screen) return [];
    return [...document.querySelectorAll('.day-row-name, .day-row-seats')]
      .filter((row) => getComputedStyle(row).display !== 'none')
      .map((row) => [box(row), box(screen)] as [Box, Box]);
  });
}

test.describe('the scroll story (PD-218)', () => {
  CHAPTERS.forEach(({ key }, act) => {
    test(`plays the ${key} act with the scroll and rewinds it exactly`, async ({ page }) => {
      await openStory(page, 'en');
      const down = new Map<number, string>();
      for (const local of MOMENTS) {
        await scrollToAct(page, act, local);
        down.set(local, await settledScene(page, act));
        if (local > 0) expect(await currentAct(page), `act on the stage at ${local}`).toBe(act);
      }
      expect(new Set(down.values()).size, 'frames that differ as it plays').toBeGreaterThan(10);
      for (const local of [...MOMENTS].reverse()) {
        await scrollToAct(page, act, local);
        expect(await settledScene(page, act), `the ${key} act at ${local} on the way back`).toBe(
          down.get(local),
        );
      }
    });

    test(`keeps the ${key} act inside its picture, the page never widened`, async ({ page }) => {
      await openStory(page, 'en');
      for (const local of PAPER_STAYS_IN.has(key) ? MOMENTS : []) {
        await scrollToAct(page, act, local);
        await settledScene(page, act);
        const scene = await sceneBox(page, act);
        for (const paper of await boxesIn(page, act, 'g[data-theme="ivory"]')) {
          expect(paper.left, `paper past the left at ${local}`).toBeGreaterThanOrEqual(
            scene.left - 1,
          );
          expect(paper.right, `paper past the right at ${local}`).toBeLessThanOrEqual(
            scene.right + 1,
          );
        }
      }
      await scrollToAct(page, act, 1);
      await settledScene(page, act);
      const scene = await sceneBox(page, act);
      for (const paper of await boxesIn(page, act, 'g[data-theme="ivory"]')) {
        expect(isWithin(paper, scene), 'paper inside the picture at rest').toBe(true);
      }
      await expectNoSidewaysScroll(page);
    });
  });

  for (const width of [undefined, 1440]) {
    for (const language of LANGUAGES) {
      test(`fits each act's words to their paper in ${language}${width ? ` at ${width} px` : ''}`, async ({
        page,
      }, info) => {
        test.skip(
          Boolean(width) && info.project.name !== 'desktop',
          'a wide width, on the desktop project',
        );
        if (width) await page.setViewportSize({ width, height: 900 });
        await openStory(page, language);
        const moments: Array<[number, number]> = [
          [0, 0.3],
          [1, 0.25],
          [2, 1],
        ];
        for (const [act, local] of moments) {
          await scrollToAct(page, act, local);
          await settledScene(page, act);
          for (const [words, paper] of await wordsOnPaper(page, act)) {
            expect(isWithin(words, paper), `act ${act + 1}'s words on their paper`).toBe(true);
          }
        }
        for (const [name, tab] of await namesOnTabs(page)) {
          expect(isWithin(name, tab), 'a vendor’s name on its tab').toBe(true);
        }
        await scrollToAct(page, 3, 0.4);
        await settledScene(page, 3);
        for (const [row, screen] of await rowsOnScreen(page)) {
          expect(row.left, 'a row inside the phone’s screen').toBeGreaterThanOrEqual(
            screen.left - 0.5,
          );
          expect(row.right, 'a row inside the phone’s screen').toBeLessThanOrEqual(
            screen.right + 0.5,
          );
        }
      });
    }

    test(`shows a phone's stage the counts, not the names${width ? ` at ${width} px` : ''}`, async ({
      page,
    }, info) => {
      test.skip(
        Boolean(width) && info.project.name !== 'desktop',
        'a wide width, on the desktop project',
      );
      if (width) await page.setViewportSize({ width, height: 900 });
      await openStory(page, 'en');
      await scrollToAct(page, 1, 0.25);
      await settledScene(page, 1);
      const { stage, full, short } = await page.evaluate(() => {
        const card = document.querySelectorAll('.story-scene')[1]?.querySelector('.escort-card');
        const display = (selector: string) => {
          const element = card?.querySelector(selector);
          return element ? getComputedStyle(element).display : '';
        };
        return {
          stage: document.querySelectorAll('.story-scene')[1]?.getBoundingClientRect().width ?? 0,
          full: display('.escort-card-full'),
          short: display('.escort-card-short'),
        };
      });
      const isNarrow = stage < 34 * 16;
      expect(full === 'none', `names hidden on a ${Math.round(stage)} px stage`).toBe(isNarrow);
      expect(short === 'none', `counts hidden on a ${Math.round(stage)} px stage`).toBe(!isNarrow);
    });
  }

  for (const language of LANGUAGES) {
    test(`never covers the replies' count with a card in ${language}`, async ({ page }) => {
      await openStory(page, language);
      for (const local of MOMENTS) {
        await scrollToAct(page, 0, local);
        await settledScene(page, 0);
        const [count] = await boxesIn(page, 0, '.replies-count-figure');
        if (!count) throw new Error('No count in the replies’ picture');
        for (const card of await boxesIn(page, 0, '.escort-card')) {
          expect(overlaps(card, count), `a card over the count at ${local}`).toBe(false);
        }
      }
    });
  }

  test('gives each act its own length, the seating act the longest', async ({ page }) => {
    await openStory(page, 'en');
    const { heights, base } = await page.evaluate(() => ({
      heights: [...document.querySelectorAll('.story-step')].map(
        (step) => step.getBoundingClientRect().height,
      ),
      base: window.innerHeight * (window.innerWidth >= 1024 ? 0.75 : 0.5),
    }));
    const [replies = 0, tables = 0, kitchen = 0, day = 0] = heights;
    expect(tables, 'the seating act longer than the kitchen').toBeGreaterThan(kitchen);
    expect(kitchen, 'the kitchen longer than the day').toBeGreaterThan(day);
    expect(day, 'the day longer than the replies').toBeGreaterThan(replies);
    for (const height of heights) {
      expect(height, 'an act at least two and a half base steps long').toBeGreaterThanOrEqual(
        2.5 * base,
      );
    }
  });

  test('stands every act finished and still when motion is unwelcome', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/?lang=en');
    await expect(page.locator('.story-stage')).toHaveCount(0);
    const scenes = page.locator('.story-scene');
    await expect(scenes.nth(0).locator('.replies-leaf')).toHaveCount(24);
    await expect(scenes.nth(0).locator('.replies-count-figure')).toHaveText('86 coming');
    await expect(scenes.nth(1).locator('.scene-count-figure')).toHaveText('48 / 48');
    await expect(scenes.nth(2).locator('circle.scene-seal')).toHaveCount(3);
    await expect(scenes.nth(2).locator('.kitchen-figure')).toHaveText(['9', '14', '23']);
    await expect(scenes.nth(3).locator('.day-sketch')).toHaveCount(3);
    await expect(scenes.nth(3).locator('.scene-count-figure')).toHaveText('86 / 86');
  });
});
