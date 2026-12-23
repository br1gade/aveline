import type { MetaDescriptor } from 'react-router';

import { createI18n, type Language } from '@/lib/i18n';

export function unsubscribeMeta(language: Language): MetaDescriptor[] {
  const t = createI18n(language).getFixedT(language, 'unsubscribe');
  return [{ title: t('metaTitle') }, { name: 'robots', content: 'noindex, nofollow' }];
}
