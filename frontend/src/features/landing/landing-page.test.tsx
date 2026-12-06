import { render, screen, within } from '@testing-library/react';
import { I18nextProvider } from 'react-i18next';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { createI18n, LANGUAGES, type Language } from '@/lib/i18n';
import { formatEventDay } from '@/lib/time';
import { resources } from '@/locales';
import hy from '@/locales/hy/landing.json';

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
    expect(sample).toHaveTextContent(hy.sample.names);
    expect(sample).toHaveTextContent(sampleDay('hy'));
  });

  it('writes each invited line in its own language, whatever the page’s', () => {
    show();
    for (const [language, words] of Object.entries(hy.invited)) {
      expect(screen.getByText(words).closest('li')).toHaveAttribute('lang', language);
    }
  });

  it.each(LANGUAGES)(
    'keeps the invited lines and the English tagline unchanged in %s (DQ-5)',
    (language) => {
      const { invited, hero } = resources[language].landing;
      expect(invited).toEqual(resources.en.landing.invited);
      expect(hero.tagline).toBe(resources.en.landing.hero.tagline);
    },
  );

  it('speaks the page’s language, with the tagline marked as the English it is (DQ-5)', () => {
    show('hy');
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(hy.hero.title);
    expect(screen.getByText(hy.hero.tagline)).toHaveAttribute('lang', 'en');
  });

  it('shows the logo at the top at once, and at the foot when near', () => {
    show();
    const logoIn = (landmark: 'banner' | 'contentinfo') =>
      within(screen.getByRole(landmark)).getByRole('img', { name: 'Aveline Events' });
    expect(logoIn('banner')).toHaveAttribute('loading', 'eager');
    expect(logoIn('contentinfo')).toHaveAttribute('loading', 'lazy');
  });
});
