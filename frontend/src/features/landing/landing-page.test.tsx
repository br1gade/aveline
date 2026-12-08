import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { I18nextProvider } from 'react-i18next';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { EXPORT_KINDS } from '@/features/exports';
import { EVENT_TYPES } from '@/features/invitation-renderer';
import { createI18n, LANGUAGES, OFFERED_LANGUAGES, type Language } from '@/lib/i18n';
import { formatEventDay } from '@/lib/time';
import { resources } from '@/locales';
import hy from '@/locales/hy/landing.json';

import { EXPORT_KIND_COUNT } from './components/bands';
import { RIFFLE_MS } from './components/deck';
import { LandingPage } from './components/landing-page';

function show(language: Language = 'en') {
  render(
    <I18nextProvider i18n={createI18n(language)}>
      <MemoryRouter initialEntries={['/']}>
        <LandingPage language={language} />
      </MemoryRouter>
    </I18nextProvider>,
  );
}

const SUPPORT = [
  'VITE_SUPPORT_EMAIL',
  'VITE_SUPPORT_PHONE',
  'VITE_SUPPORT_WHATSAPP',
  'VITE_SUPPORT_TELEGRAM',
];

const hrefOf = (name: string) => screen.getByRole('link', { name }).getAttribute('href');
const hero = () => screen.getByRole('img', { name: /^A sample:/ });
/** The invitation in front of the hero's deck. */
const frontCard = () => hero().querySelector('.deck-card[data-i="0"]');
const sampleDay = (locale: Language) =>
  formatEventDay('2027-06-12T12:00:00.000Z', { locale, timeZone: 'Asia/Yerevan' });

afterEach(() => vi.unstubAllEnvs());

describe('the front page, for hosts (PD-218)', () => {
  it('leads its main action, talking to us, to the contact heading and its focus, with no script', () => {
    show();
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(hrefOf('Talk to us')).toBe('#contact');
    const contact = screen.getByRole('heading', { level: 2, name: 'Let’s begin with your day.' });
    expect(contact).toHaveAttribute('id', 'contact');
    expect(contact).toHaveAttribute('tabindex', '-1');
  });

  it('lists each contact set by its kind, and a messenger takes no referrer', () => {
    vi.stubEnv('VITE_SUPPORT_EMAIL', 'help@example.am');
    vi.stubEnv('VITE_SUPPORT_TELEGRAM', 'aveline_help');
    show();
    const telegram = screen.getByRole('link', { name: 'Telegram: @aveline_help' });
    expect(telegram).toHaveAttribute('href', 'https://t.me/aveline_help');
    expect(telegram).toHaveAttribute('rel', 'noreferrer');
    const email = screen.getByRole('link', { name: 'Email: help@example.am' });
    expect(email).toHaveAttribute('href', 'mailto:help@example.am');
    expect(email).not.toHaveAttribute('rel');
  });

  it('says so when no contact is set', () => {
    for (const name of SUPPORT) vi.stubEnv(name, '');
    show();
    expect(screen.getByText('Ways to reach us aren’t listed here yet.')).toBeVisible();
  });

  it('keeps every way in the front page had: an account, prices, events, Help and privacy', () => {
    show();
    expect(hrefOf('Sign in')).toBe('/sign-in');
    expect(hrefOf('Create an account')).toBe('/register');
    const footer = within(screen.getByRole('navigation', { name: 'About Aveline' }));
    const footerHref = (name: string) => footer.getByRole('link', { name }).getAttribute('href');
    expect(footerHref('Prices')).toBe('/pricing');
    expect(footerHref('Public events')).toBe('/events');
    expect(footerHref('Help and contact')).toBe('/help');
    expect(footerHref('Privacy notice')).toBe('/privacy');
    expect(footerHref('Ask about your data')).toBe('/privacy-request');
  });

  it('offers the pilot’s three languages, each the same page in it, and not French (C-58)', () => {
    show();
    const choice = (name: string) => screen.queryByRole('link', { name, hidden: true });
    expect(choice('Հայերեն')).toHaveAttribute('href', '/?lang=hy');
    expect(choice('Русский')).toHaveAttribute('href', '/?lang=ru');
    expect(choice('English')).toHaveAttribute('href', '/?lang=en');
    expect(choice('Français')).toBeNull();
  });

  it('shows a sample invitation as one picture that says it is a sample, dated in the page’s language', () => {
    show('hy');
    const sample = screen.getByRole('img', { name: hy.sample.label });
    expect(sample).toHaveTextContent(hy.samples.hy.names);
    expect(sample).toHaveTextContent(sampleDay('hy'));
  });

  it('shows in the same picture what follows the invitation: the replies, a table and the door', () => {
    show();
    const sample = screen.getByRole('img', {
      name: resources.en.landing.sample.label,
    });
    for (const words of ['86 coming', '12 still to answer', 'Table 4', '3 seats', '64 / 86']) {
      expect(sample).toHaveTextContent(words);
    }
  });

  it('counts the sample in the grammar of the page’s language', () => {
    show('ru');
    const sample = screen.getByRole('img', { name: /^Пример:/ });
    for (const words of ['86 придут', '12 ещё не ответили', 'Стол 4', '3 места']) {
      expect(sample).toHaveTextContent(words);
    }
  });

  it('greets and seats the same household, and rings the door at its share', () => {
    show();
    const sample = screen.getByRole('img', { name: /^A sample:/ });
    expect(frontCard()).toHaveTextContent('Dear Petrosyan family');
    expect(sample).toHaveTextContent('Table 4Petrosyan family3 seats');
    const ring = sample.querySelector('circle[stroke-dasharray]');
    // 64 of 86 in: the 22/86 of a 15-unit ring still to fill.
    expect(Number(ring?.getAttribute('stroke-dashoffset'))).toBeCloseTo(24.11, 2);
  });

  it('fans the same invitation in Armenian, Russian and English, each in its own words and date', () => {
    show('en');
    const fan = screen.getByRole('img', {
      name: 'The same invitation in Armenian, Russian and English',
    });
    for (const language of OFFERED_LANGUAGES) {
      const card = fan.querySelector(`[lang="${language}"]`);
      expect(card).toHaveTextContent(hy.samples[language].names);
      expect(card).toHaveTextContent(sampleDay(language));
    }
  });

  it.each(LANGUAGES)(
    'keeps the samples and the English tagline the same in %s, as a page holds one language (DQ-5)',
    (language) => {
      const { samples, hero } = resources[language].landing;
      expect(samples).toEqual(resources.en.landing.samples);
      expect(hero.tagline).toBe(resources.en.landing.hero.tagline);
    },
  );

  it('names the occasions once to a screen reader, though the marquee draws them twice', () => {
    show();
    const occasions = screen.getByRole('list', { name: 'Occasions' });
    expect(within(occasions).getAllByRole('listitem')).toHaveLength(EVENT_TYPES.length - 1);
    expect(occasions).toHaveTextContent('Corporate event');
    expect(occasions).not.toHaveTextContent('Celebration');
    expect(occasions.nextElementSibling).toHaveAttribute('aria-hidden', 'true');
  });

  it('counts what the product has: its languages and its exports', () => {
    show();
    expect(EXPORT_KIND_COUNT).toBe(EXPORT_KINDS.length);
    const figures = screen.getByText(/ready-made exports/).closest('ul');
    expect(figures).toHaveTextContent(`${OFFERED_LANGUAGES.length}languages`);
    expect(figures).toHaveTextContent(`${EXPORT_KINDS.length}ready-made exports`);
  });

  it('offers a pause beside each thing that keeps moving', () => {
    show();
    expect(screen.getAllByRole('button', { name: 'Pause motion' })).toHaveLength(2);
  });

  it('speaks the page’s language, with the tagline marked as the English it is (DQ-5)', () => {
    show('hy');
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(hy.hero.title);
    expect(screen.getByText(hy.hero.tagline)).toHaveAttribute('lang', 'en');
  });

  it('lays the hero out as its band’s own content, which the band clips at the window’s edge', () => {
    show();
    // `section:has(> .hero-band)` in landing.css clips only a band whose content is its direct child.
    expect(hero().closest('section > .hero-band')).not.toBeNull();
  });

  it('shows the logo at the top at once, and at the foot when near', () => {
    show();
    const logoIn = (landmark: 'banner' | 'contentinfo') =>
      within(screen.getByRole(landmark)).getByRole('img', { name: 'Aveline Events' });
    expect(logoIn('banner')).toHaveAttribute('loading', 'eager');
    expect(logoIn('contentinfo')).toHaveAttribute('loading', 'lazy');
  });
});

describe('the front page in motion (PD-218, WCAG 2.2.2)', () => {
  let isReduced = false;

  beforeEach(() => {
    vi.useFakeTimers();
    // jsdom answers neither: the visitor asks for no less motion, and the hero counts as on screen.
    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: query.includes('reduce') && isReduced,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    }));
    vi.stubGlobal('IntersectionObserver', undefined);
  });

  afterEach(() => {
    isReduced = false;
    Reflect.deleteProperty(Element.prototype, 'getAnimations');
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  /** The page once its Unsealing is over, which jsdom, playing nothing, ends at once. */
  async function showOpened() {
    show();
    await act(async () => {});
  }

  const riffle = (times = 1) =>
    act(() => {
      vi.advanceTimersByTime(RIFFLE_MS * times);
    });

  /**
   * Ends a CSS animation as a browser would. jsdom has no AnimationEvent, so React listens for the
   * prefixed name there; a browser hears the plain one. Both are sent, and React hears one.
   */
  function endAnimation(element: Element | null, animationName: string) {
    if (!element) throw new Error(`Nothing to end ${animationName} on`);
    for (const type of ['animationend', 'webkitAnimationEnd']) {
      const event = new Event(type, { bubbles: true });
      Object.defineProperty(event, 'animationName', { value: animationName });
      act(() => {
        element.dispatchEvent(event);
      });
    }
  }

  const lifting = () => hero().querySelector('.deck-card.is-lifting');

  const deck = () => hero().querySelector('.hero-deck');

  it('parts the deck to draw the front invitation aside, brings the next household forward and closes over it', async () => {
    await showOpened();
    expect(deck()).not.toHaveClass('is-parting');
    riffle();
    expect(lifting()).toBe(frontCard());
    expect(deck()).toHaveClass('is-parting');
    expect(frontCard()).toHaveTextContent('Dear Petrosyan family');
    expect(hero()).toHaveTextContent('86 coming');
    const petrosyan = lifting();
    endAnimation(petrosyan, 'deal-lift');
    expect(deck()).not.toHaveClass('is-parting');
    expect(frontCard()).toHaveTextContent('Dear Hakobyan family');
    for (const words of ['87 coming', '11 still to answer', 'Table 7Hakobyan family2 seats']) {
      expect(hero()).toHaveTextContent(words);
    }
    expect(hero()).toHaveTextContent('65 / 87');
    expect(petrosyan).toHaveClass('is-settling');
    endAnimation(petrosyan, 'deal-settle');
    expect(hero().querySelector('.is-lifting, .is-settling')).toBeNull();
    expect(deck()).not.toHaveClass('is-parting');
  });

  it('lets a riffle under way finish through a pause, the deck closed and nothing more drawn aside', async () => {
    await showOpened();
    riffle();
    const petrosyan = lifting();
    const [underHero] = screen.getAllByRole('button', { name: 'Pause motion' });
    if (!underHero) throw new Error('No pause under the hero');
    fireEvent.click(underHero);
    endAnimation(petrosyan, 'deal-lift');
    expect(deck()).not.toHaveClass('is-parting');
    expect(frontCard()).toHaveTextContent('Dear Hakobyan family');
    endAnimation(petrosyan, 'deal-settle');
    expect(hero().querySelector('.is-lifting, .is-settling')).toBeNull();
    riffle(3);
    expect(lifting()).toBeNull();
  });

  it('waits for its opening to end before it opens, lights the suite or riffles', async () => {
    let unfolded = () => {};
    const unfolding = new Promise<void>((done) => {
      unfolded = done;
    });
    // jsdom plays nothing: the tools' unfold is the one move under way, seen by a look into the subtree.
    class FakeCSSAnimation {
      readonly animationName = 'unfold';
      readonly finished = unfolding;
    }
    vi.stubGlobal('CSSAnimation', FakeCSSAnimation);
    const unfold = new FakeCSSAnimation();
    Object.defineProperty(Element.prototype, 'getAnimations', {
      configurable: true,
      value: (options?: GetAnimationsOptions) => (options?.subtree ? [unfold] : []),
    });
    await showOpened();
    riffle();
    expect(hero()).not.toHaveClass('is-open');
    expect(lifting()).toBeNull();
    expect(hero().style.getPropertyValue('--ry')).toBe('');
    unfolded();
    await act(async () => {});
    expect(hero()).toHaveClass('is-open');
    riffle();
    expect(lifting()).toBe(frontCard());
    expect(hero().style.getPropertyValue('--ry')).not.toBe('');
  });

  it('holds everything that moves from either pause button, both then offering to play', async () => {
    await showOpened();
    const occasions = screen.getByRole('list', { name: 'Occasions' }).closest('section');
    expect(hero()).not.toHaveClass('motion-paused');
    expect(occasions).toHaveClass('is-gliding');
    expect(occasions).not.toHaveClass('motion-paused');
    const [underHero] = screen.getAllByRole('button', { name: 'Pause motion' });
    if (!underHero) throw new Error('No pause under the hero');
    fireEvent.click(underHero);
    expect(screen.getAllByRole('button', { name: 'Play motion' })).toHaveLength(2);
    expect(hero()).toHaveClass('motion-paused');
    expect(occasions).toHaveClass('motion-paused');
    riffle(3);
    expect(lifting()).toBeNull();
    expect(hero()).toHaveTextContent('86 coming');
  });

  it('never riffles, nor glides the occasions, under reduced motion', async () => {
    isReduced = true;
    await showOpened();
    riffle(3);
    expect(lifting()).toBeNull();
    expect(hero()).toHaveTextContent('86 coming');
    expect(frontCard()).toHaveTextContent('Dear Petrosyan family');
    const occasions = screen.getByRole('list', { name: 'Occasions' }).closest('section');
    expect(occasions).not.toHaveClass('is-gliding');
  });
});
