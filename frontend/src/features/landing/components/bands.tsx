import { useTranslation } from 'react-i18next';

import { OFFERED_LANGUAGES } from '@/lib/i18n';
import { capsSafe } from '@/lib/text';
import { cx, Divider } from '@/ui';

import { LANDING_PHOTOS, type LandingPhotoPlace } from '../photos';
import { Band, BAND_HEADING, BandOpening, GOLD_RULE } from './band';
import { Photo } from './photo';

/** Each names something already built, never a promise (design PD-218). */
const POINTS = ['page', 'languages', 'replies'] as const;
const OPERATIONS = ['headcount', 'seating', 'sheets', 'door', 'vendors', 'photos'] as const;
const STEPS = ['tell', 'prepare', 'follow'] as const;
const DETAILS = ['table', 'flowers', 'stationery'] as const satisfies readonly LandingPhotoPlace[];

/** A photograph the full width of the page, wordless: a pause before the statement. */
export function PhotoBand() {
  return (
    <Photo
      photo={LANDING_PHOTOS.wide}
      sizes="100vw"
      className="aspect-[4/5] w-full sm:aspect-[3/2] lg:aspect-[21/9]"
    />
  );
}

/**
 * The three scripts an invitation speaks, each line in its own language whatever the page's, so a
 * screen reader says it as it is written. The words are the same in every locale file, as the
 * languages' own names are, because a browser holds only its page's language and English.
 */
function LanguageShowcase() {
  const { t } = useTranslation('landing');
  const { t: common } = useTranslation('common');
  return (
    <ul className="m-0 flex list-none flex-col p-0">
      {OFFERED_LANGUAGES.map((language) => (
        <li
          key={language}
          lang={language}
          className="border-ornament flex flex-col gap-2 border-t py-7 last:border-b"
        >
          <span className="type-eyebrow text-label uppercase">
            {capsSafe(common(`language.${language}`))}
          </span>
          <span className="type-display-l text-heading">{t(`invited.${language}`)}</span>
        </li>
      ))}
    </ul>
  );
}

/** What a guest receives: their own page, in their language, asking what the day needs. */
export function InvitationBand() {
  const { t } = useTranslation('landing');
  return (
    <Band className="grid gap-16 lg:grid-cols-12 lg:gap-8">
      <div className="flex flex-col gap-12 lg:col-span-6">
        <BandOpening
          label={t('invitation.label')}
          heading={t('invitation.heading')}
          lead={t('invitation.lead')}
        />
        <ul className="m-0 flex list-none flex-col gap-8 p-0">
          {POINTS.map((point) => (
            <li key={point} className="flex flex-col gap-2">
              <h3 className="type-heading-3 text-heading m-0">
                {t(`invitation.points.${point}.title`)}
              </h3>
              <p className="m-0 max-w-[32rem]">{t(`invitation.points.${point}.body`)}</p>
            </li>
          ))}
        </ul>
      </div>
      <div className="lg:col-span-5 lg:col-start-8 lg:self-center">
        <LanguageShowcase />
      </div>
    </Band>
  );
}

/**
 * One line on the deepest burgundy under a divider: the page's promise, said once. The page's
 * other divider is the sample invitation's own, as the design system allows two (§9).
 */
export function StatementBand() {
  const { t } = useTranslation('landing');
  return (
    <Band theme="bordeaux" isSunken className="flex flex-col items-center gap-10 text-center">
      <Divider isLong />
      <p className={cx(BAND_HEADING, 'max-w-[44rem]')}>{t('statement')}</p>
    </Band>
  );
}

/** What the replies become for the hosts, set like a menu card (PRODUCT_SPEC §6). */
export function OperationsBand() {
  const { t } = useTranslation('landing');
  return (
    <Band isSunken className="grid gap-12 lg:grid-cols-12 lg:gap-8">
      <div className="lg:col-span-5">
        <div className="flex flex-col gap-10 lg:sticky lg:top-12">
          <BandOpening label={t('operations.label')} heading={t('operations.heading')} />
          <div className="grid grid-cols-3 gap-3">
            {DETAILS.map((place) => (
              <Photo
                key={place}
                photo={LANDING_PHOTOS[place]}
                sizes="(min-width: 1024px) 160px, (min-width: 768px) 220px, 30vw"
                className="aspect-[4/5] w-full"
              />
            ))}
          </div>
        </div>
      </div>
      <ul className="m-0 flex list-none flex-col p-0 lg:col-span-6 lg:col-start-7">
        {OPERATIONS.map((item) => (
          <li
            key={item}
            className="border-ornament flex flex-col gap-2 border-t py-7 last:border-b"
          >
            <h3 className="type-heading-2 text-heading m-0">
              {t(`operations.items.${item}.title`)}
            </h3>
            <p className="m-0">{t(`operations.items.${item}.body`)}</p>
          </li>
        ))}
      </ul>
    </Band>
  );
}

/** How a host and the team work together, concierge first (PRODUCT_SPEC §11). */
export function ProcessBand() {
  const { t } = useTranslation('landing');
  return (
    <Band>
      <BandOpening label={t('process.label')} heading={t('process.heading')} />
      <ol className="m-0 grid list-none gap-12 p-0 md:grid-cols-3 md:gap-8">
        {STEPS.map((step, index) => (
          <li key={step} className="flex flex-col gap-4">
            <div className="flex items-center gap-4">
              <span className="type-numeral-l text-heading">{index + 1}</span>
              <span aria-hidden="true" className={cx(GOLD_RULE, 'w-24')} />
            </div>
            <h3 className="type-heading-2 text-heading m-0">{t(`process.steps.${step}.title`)}</h3>
            <p className="m-0">{t(`process.steps.${step}.body`)}</p>
          </li>
        ))}
      </ol>
    </Band>
  );
}
