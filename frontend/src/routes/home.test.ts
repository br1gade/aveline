import { describe, expect, it } from 'vitest';

import en from '@/locales/en/landing.json';
import hy from '@/locales/hy/landing.json';

import { meta } from './home';

type MetaArgs = Parameters<typeof meta>[0];

describe('the home page’s head', () => {
  it('lets search engines list it, described in the page’s language (PD-204)', () => {
    const tags = meta({ loaderData: { language: 'hy' } } as unknown as MetaArgs);
    expect(tags.some((tag) => 'name' in tag && tag.name === 'robots')).toBe(false);
    expect(tags).toContainEqual({ name: 'description', content: hy.hero.lead });
  });

  it('is described in English when no language came, as on an error', () => {
    const tags = meta({ loaderData: undefined } as unknown as MetaArgs);
    expect(tags).toContainEqual({ name: 'description', content: en.hero.lead });
  });
});
