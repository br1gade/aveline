import type { MetaDescriptor } from 'react-router';

import { createI18n, type Language } from '@/lib/i18n';

/** Search engines may list it (provisional, PD-204), described in the page's language. */
export function landingMeta(language: Language): MetaDescriptor[] {
  const t = createI18n(language).getFixedT(language, 'landing');
  return [{ title: 'Aveline' }, { name: 'description', content: t('hero.lead') }];
}
