import { render, screen } from '@testing-library/react';
import { I18nextProvider } from 'react-i18next';
import { MemoryRouter } from 'react-router';
import { describe, expect, it, vi } from 'vitest';

import { createI18n } from '@/lib/i18n';

import { LandingPage } from './components/landing-page';

/** Every place filled, as it will be before launch (PLACEHOLDER_IMAGES, SL-01 to SL-05). */
vi.mock('./photos', () => {
  const photo = (name: string) => ({
    src: `/landing/${name}-1600.webp`,
    srcSet: `/landing/${name}-800.webp 800w, /landing/${name}-1600.webp 1600w`,
    width: 1600,
    height: 2000,
  });
  return {
    LANDING_PHOTOS: {
      hero: photo('hero'),
      wide: photo('wide'),
      table: photo('table'),
      flowers: photo('flowers'),
      stationery: photo('stationery'),
    },
  };
});

describe('the front page with its photographs in', () => {
  it('shows all five as decoration: the hero’s at once, the others when near', () => {
    render(
      <I18nextProvider i18n={createI18n('en')}>
        <MemoryRouter initialEntries={['/']}>
          <LandingPage language="en" />
        </MemoryRouter>
      </I18nextProvider>,
    );
    const photos = screen.getAllByRole('presentation');
    const loading = Object.fromEntries(
      photos.map(
        (photo) => [photo.getAttribute('src') ?? '', photo.getAttribute('loading')] as const,
      ),
    );
    expect(loading).toEqual({
      '/landing/hero-1600.webp': 'eager',
      '/landing/wide-1600.webp': 'lazy',
      '/landing/table-1600.webp': 'lazy',
      '/landing/flowers-1600.webp': 'lazy',
      '/landing/stationery-1600.webp': 'lazy',
    });
  });
});
