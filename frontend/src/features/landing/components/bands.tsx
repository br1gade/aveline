import { useTranslation } from 'react-i18next';

import { OFFERED_LANGUAGES } from '@/lib/i18n';
import { cx, Divider } from '@/ui';

import { LANDING_PHOTOS, type LandingPhotoPlace } from '../photos';
import { Band, BAND_HEADING, BandOpening, DRAWN_RULE } from './band';
import { LanguageFan } from './language-fan';
import { Photo } from './photo';
import { ScrollStory } from './scroll-story';

/** Each names something already built, never a promise (design PD-218). */
const POINTS = ['page', 'languages', 'replies'] as const;
const STEPS = ['tell', 'prepare', 'follow'] as const;
const DETAILS = ['table', 'flowers', 'stationery'] as const satisfies readonly LandingPhotoPlace[];

/**
 * The exports an event offers: the guest list, the seating chart, place cards, the catering and bar
 * sheets, the playlist and the ticket manifest (`EXPORT_KINDS` in `features/exports`, which a test
 * holds this to; imported here it would bring the exports page into the front page's bundle).
 */
export const EXPORT_KIND_COUNT = 7;

/** A guest's personal link and the team a host talks to: one of each, by design. */
const FIGURES = [
  { key: 'languages', value: OFFERED_LANGUAGES.length },
  { key: 'link', value: 1 },
  { key: 'exports', value: EXPORT_KIND_COUNT },
  { key: 'team', value: 1 },
] as const;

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

/** What a guest receives: their own page, in their language, asking what the day needs. */
export function InvitationBand() {
  const { t } = useTranslation('landing');
  return (
    <Band className="grid gap-16 lg:grid-cols-12 lg:items-center lg:gap-8">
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
      <div className="px-4 sm:px-10 lg:col-span-6 lg:col-start-7">
        <LanguageFan />
      </div>
    </Band>
  );
}

/** Four figures in gold under the statement, each with its words, as an editorial strip. */
function Figures() {
  const { t } = useTranslation('landing');
  return (
    <ul className="m-0 grid w-full list-none grid-cols-2 gap-x-6 gap-y-10 p-0 text-left sm:gap-x-8 lg:grid-cols-4">
      {FIGURES.map(({ key, value }) => (
        <li key={key} className="border-ornament flex flex-col gap-2 border-t pt-6">
          <span className="type-numeral-l text-label">{value}</span>
          <span className="type-small text-text-muted max-w-[16rem]">
            {t(`figures.${key}`, { count: value })}
          </span>
        </li>
      ))}
    </ul>
  );
}

/**
 * The page's promise, said once on the deepest burgundy under a divider that draws itself in, with
 * four figures under it. It is the page's own divider; the sample invitations carry theirs, as an
 * invitation does (⚠ DESIGN_SYSTEM §9).
 */
export function StatementBand() {
  const { t } = useTranslation('landing');
  return (
    <Band theme="bordeaux" isSunken className="flex flex-col items-center gap-10 text-center">
      <Divider isLong isDrawnIn />
      <p className={cx(BAND_HEADING, 'max-w-[44rem]')}>{t('statement')}</p>
      <Figures />
    </Band>
  );
}

/**
 * What the replies become for the hosts (PRODUCT_SPEC §6): its opening and three details, then the
 * scroll story the band's full width, whose four acts name all six tools.
 */
export function OperationsBand() {
  const { t } = useTranslation('landing');
  return (
    <Band
      isSunken
      className="grid gap-10 lg:grid-cols-12 lg:items-end lg:gap-8"
      after={<ScrollStory />}
    >
      <div className="lg:col-span-6">
        <BandOpening label={t('operations.label')} heading={t('operations.heading')} />
      </div>
      <div className="grid grid-cols-3 gap-3 lg:col-span-5 lg:col-start-8">
        {DETAILS.map((place) => (
          <Photo
            key={place}
            photo={LANDING_PHOTOS[place]}
            sizes="(min-width: 1024px) 160px, (min-width: 768px) 220px, 30vw"
            className="aspect-[4/5] w-full"
          />
        ))}
      </div>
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
              <span aria-hidden="true" className={cx(DRAWN_RULE, 'w-24 origin-left')} />
            </div>
            <h3 className="type-heading-2 text-heading m-0">{t(`process.steps.${step}.title`)}</h3>
            <p className="m-0">{t(`process.steps.${step}.body`)}</p>
          </li>
        ))}
      </ol>
    </Band>
  );
}
