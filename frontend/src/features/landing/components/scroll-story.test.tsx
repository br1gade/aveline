import { fireEvent, render, screen } from '@testing-library/react';
import { renderToString } from 'react-dom/server';
import { I18nextProvider } from 'react-i18next';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { createI18n } from '@/lib/i18n';
import { resources } from '@/locales';

import { CHAPTERS } from '../scroll-story';
import { ScrollStory } from './scroll-story';

const story = (
  <I18nextProvider i18n={createI18n('en')}>
    <ScrollStory />
  </I18nextProvider>
);

const ITEMS = resources.en.landing.operations.items;
const HALL = resources.en.landing.story.hall;
const EVERY_TABLE_SET = resources.en.landing.story.everyTableSet;
/** The replies' legend: everyone invited. */
const INVITED = resources.en.landing.story.invited_other.replace('{{count}}', '98');
/** The focus line, and each act's step: 600 px tall, one under another from the line down. */
const FOCUS = 400;
const STEP = 600;
/** How far the steps have been scrolled up past the focus line. */
let scrolled = 0;
/** Where the still story's top lies as the page wakes: by default below jsdom's 768 px window. */
let wokeAt = 1000;
let isReduced = false;

/** jsdom lays nothing out: the focus marker sits on its line, each step where the scroll puts it. */
function boxOf(element: HTMLElement): DOMRect {
  if (element.classList.contains('story-focus')) return { top: FOCUS, height: 0 } as DOMRect;
  if (element.classList.contains('story-still')) return { top: wokeAt, height: 0 } as DOMRect;
  const index = Array.from(element.parentElement?.children ?? []).indexOf(element);
  return { top: FOCUS + index * STEP - scrolled, height: STEP } as DOMRect;
}

beforeAll(() => {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: query.includes('reduce') && isReduced,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }));
  vi.stubGlobal('requestAnimationFrame', (measure: FrameRequestCallback) => {
    measure(0);
    return 0;
  });
  vi.stubGlobal('cancelAnimationFrame', () => undefined);
});

beforeEach(() => {
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
    this: HTMLElement,
  ) {
    return boxOf(this);
  });
});

afterEach(() => {
  isReduced = false;
  scrolled = 0;
  wokeAt = 1000;
  window.location.hash = '';
  vi.restoreAllMocks();
});

afterAll(() => vi.unstubAllGlobals());

const scrollTo = (distance: number) => {
  scrolled = distance;
  fireEvent.scroll(window);
};

/** The scene that holds the stage, by a line of its own. */
const sceneOf = (text: string) => screen.getByText(text).closest('.stage-scene');
/** Scrolled just past the start of the second act's step, by more than a quantum of progress. */
const INTO_TABLES = STEP + 10;
/** The hall's count on the stage, "seated / everyone". */
const hallCount = () => document.querySelector('.stage-scene .scene-count-figure')?.textContent;

describe('the scroll story (PD-218)', () => {
  it('names every tool the operations list has, as headings under its act', () => {
    render(story);
    const named = CHAPTERS.flatMap((chapter) => chapter.tools);
    expect(new Set(named)).toEqual(new Set(Object.keys(ITEMS)));
    expect(
      screen.getAllByRole('heading', { level: 3 }).map((heading) => heading.textContent),
    ).toEqual(named.map((tool) => ITEMS[tool].title));
  });

  it('draws each act finished beside its words on the server, with no stage, readable with no script', () => {
    const html = renderToString(story);
    expect(html).not.toContain('story-stage');
    expect(html.match(/class="story-scene"/g)).toHaveLength(CHAPTERS.length);
    const page = document.createElement('div');
    page.innerHTML = html;
    expect(page).toHaveTextContent('48 / 48');
    expect(page).toHaveTextContent(EVERY_TABLE_SET);
    expect(html).toContain(ITEMS.photos.title);
  });

  it('stands still, every act finished, for a visitor who asks for reduced motion', () => {
    isReduced = true;
    const { container } = render(story);
    expect(screen.queryByText(HALL)?.closest('.story-stage')).toBeNull();
    for (const words of [
      '86 coming',
      '12 still to answer',
      '48 / 48',
      EVERY_TABLE_SET,
      '86 guests · the running order',
      'Caterer',
      'Bar',
      'Musicians',
      '86 / 86',
    ]) {
      expect(container).toHaveTextContent(words);
    }
    // The sheet's lines, each its figure over its words, carried each on its own slip.
    const lines = [...container.querySelectorAll('.kitchen-figure')].map((figure) => [
      figure.textContent,
      figure.nextElementSibling?.textContent,
    ]);
    expect(lines).toEqual([
      ['9', 'vegetarian'],
      ['14', 'without alcohol'],
      ['23', 'songs requested'],
    ]);
  });

  it('keeps the still acts for a visit that wakes with the story already on screen or passed', () => {
    for (const top of [767, -2000]) {
      wokeAt = top;
      const { unmount } = render(story);
      expect(screen.queryByText(HALL)?.closest('.story-stage')).toBeNull();
      unmount();
    }
  });

  it('keeps the still acts for a visit that arrives at a place in the page, still on its way', () => {
    window.location.hash = '#contact';
    render(story);
    expect(screen.queryByText(HALL)?.closest('.story-stage')).toBeNull();
  });

  it('once woken with the story below, sets the four acts on one stage hidden from screen readers', () => {
    render(story);
    const stage = screen.getByText(HALL).closest('.story-stage');
    expect(stage).toHaveAttribute('aria-hidden', 'true');
    expect(stage?.querySelectorAll('.stage-scene')).toHaveLength(CHAPTERS.length);
    expect(sceneOf(INVITED)).toHaveClass('is-current');
    expect(stage?.querySelector('.replies-count-figure')).toHaveTextContent('0 coming');
    expect(sceneOf(HALL)).not.toHaveClass('is-current');
  });

  it('hands the stage to the act whose words cross the focus line, and back on the way up', () => {
    render(story);
    const steps = screen.getAllByRole('listitem');
    scrollTo(INTO_TABLES);
    expect(sceneOf(HALL)).toHaveClass('is-current');
    expect(steps[1]).toHaveClass('is-current');
    expect(steps[0]).not.toHaveClass('is-current');
    scrollTo(0);
    expect(steps[0]).toHaveClass('is-current');
    expect(sceneOf(HALL)).not.toHaveClass('is-current');
  });

  it('plays the hall with the scroll, seating all forty-eight, and rewinds it', () => {
    render(story);
    scrollTo(INTO_TABLES);
    expect(hallCount()).toBe('0 / 48');
    scrollTo(STEP + STEP * 0.9);
    expect(hallCount()).toBe('48 / 48');
    scrollTo(INTO_TABLES);
    expect(hallCount()).toBe('0 / 48');
  });

  it('gives each act its own step, so the seating act can be the longer one', () => {
    render(story);
    expect(screen.getAllByRole('listitem').map((step) => step.dataset.act)).toEqual(
      CHAPTERS.map((chapter) => chapter.key),
    );
  });
});
