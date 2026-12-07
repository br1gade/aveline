import { useTranslation } from 'react-i18next';

import type { OfferedLanguage } from '@/lib/i18n';
import { cx } from '@/ui';

import { SampleInvitation } from './sample-card';

/**
 * Russian to the left and English to the right, each turned out a little and set back, as
 * stationery laid on a table; Armenian last, so it lies on top in the middle.
 */
const FAN: ReadonlyArray<{ language: OfferedLanguage; place: string }> = [
  {
    language: 'ru',
    place: 'absolute top-[6%] left-0 origin-bottom -rotate-3 scale-[0.92] sm:-rotate-6',
  },
  {
    language: 'en',
    place: 'absolute top-[6%] right-0 origin-bottom rotate-3 scale-[0.92] sm:rotate-6',
  },
  { language: 'hy', place: 'relative mx-auto' },
];

/**
 * One design, three languages (design PD-218): the same sample invitation in Armenian, Russian
 * and English, fanned. Each card speaks its own language and dates itself in it; together they are
 * one picture to a screen reader.
 */
export function LanguageFan() {
  const { t } = useTranslation('landing');
  return (
    <div role="img" aria-label={t('fan.label')} className="relative mx-auto w-full max-w-[30rem]">
      {FAN.map(({ language, place }) => (
        <SampleInvitation
          key={language}
          language={language}
          isCompact
          className={cx('w-[62%] max-w-[17rem]', place)}
        />
      ))}
    </div>
  );
}
