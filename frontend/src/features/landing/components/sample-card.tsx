import { useTranslation } from 'react-i18next';

import { ARCH_HAIRLINE, COVER_DATE } from '@/features/invitation-renderer';
import { isOfferedLanguage, type Language, type OfferedLanguage } from '@/lib/i18n';
import { capsSafe } from '@/lib/text';
import { formatEventDay } from '@/lib/time';
import { buttonClass, cx, Divider, Eyebrow } from '@/ui';

import { HOUSEHOLDS, type Household } from '../story';

/** The sample's day, a fixed instant so the page never reads the clock, in its couple's city. */
const SAMPLE_DAY = '2027-06-12T12:00:00.000Z';
const SAMPLE_ZONE = 'Asia/Yerevan';

interface SampleInvitationProps {
  /** The invitation's own language; French, not offered for the pilot, shows the English one. */
  language: Language;
  /** Whom it greets; the first household otherwise. */
  household?: Household;
  /**
   * Printed as couture stationery (`landing.css`): the names in gold foil, the arch's hairline in
   * foil catching the light, a fine paper grain and a soft highlight where the light falls.
   */
  isFoil?: boolean;
  /** Smaller, as one of the three in the fan. */
  isCompact?: boolean;
  className?: string;
}

interface SampleCoverProps {
  own: OfferedLanguage;
  isCompact: boolean;
  isFoil: boolean;
}

/** The cover's top: the occasion, the gold line, the names, the divider and the date. */
function SampleCover({ own, isCompact, isFoil }: SampleCoverProps) {
  const { t } = useTranslation('landing');
  const day = formatEventDay(SAMPLE_DAY, { locale: own, timeZone: SAMPLE_ZONE });
  return (
    <>
      <Eyebrow>{t(`samples.${own}.occasion`)}</Eyebrow>
      <span aria-hidden="true" className="bg-ornament mt-5 h-10 w-px" />
      {/* The cover's light serif at the size of a card in the hand, not of a page. */}
      <p
        className={cx(
          'text-heading m-0 mt-5 font-serif font-light [overflow-wrap:anywhere]',
          isCompact
            ? 'text-[1.75rem] leading-[2.25rem]'
            : 'text-[2rem] leading-[2.5rem] sm:text-[2.5rem] sm:leading-[3rem]',
          isFoil && 'foil-names',
        )}
      >
        {t(`samples.${own}.names`)}
      </p>
      <Divider className="mt-6" />
      <p className={cx(COVER_DATE, 'm-0 mt-5')}>{capsSafe(day)}</p>
    </>
  );
}

/**
 * What a guest receives, drawn as the invitation's cover without a photograph (GUEST_INVITATION
 * §4.2): the cover's top, then the greeting to its household and Reply. Ivory inside the arch and
 * its gold hairline (DESIGN_SYSTEM §5, ⚠ PD-218), with the renderer's own frame and date line, so a
 * change to the cover's look reaches it. Its words are the sample's in its own language
 * (`samples.*`, the same in every locale file, as a browser holds only its page's language and
 * English), marked with that language. A part of a picture that names it to a screen reader; its
 * Reply is a look, not a control: no pointer, no hover.
 */
export function SampleInvitation(props: SampleInvitationProps) {
  const { language, household = HOUSEHOLDS[0], isCompact = false, isFoil = false } = props;
  const { t } = useTranslation('landing');
  const own = isOfferedLanguage(language) ? language : 'en';
  return (
    // A burgundy mat inside the gold hairline, so the card sits clear of the photograph.
    <div
      lang={own}
      className={cx(
        ARCH_HAIRLINE,
        'bg-surface shadow-(--shadow-card)',
        isFoil && 'foil-edge lit-shadow',
        props.className,
      )}
    >
      <div
        data-theme="ivory"
        className={cx(
          'bg-surface text-text flex flex-col items-center rounded-t-full text-center',
          isCompact ? 'px-4 pt-16 pb-6' : 'px-5 pt-20 pb-8 sm:px-8 sm:pt-24',
          isFoil && 'paper-grain paper-glare relative overflow-hidden',
        )}
      >
        <SampleCover own={own} isCompact={isCompact} isFoil={isFoil} />
        <p className="text-text-muted m-0 mt-10">
          {t(`samples.${own}.households.${household.key}.greeting`)}
        </p>
        <span className={buttonClass({ isBlock: true, className: 'pointer-events-none mt-4' })}>
          {capsSafe(t(`samples.${own}.reply`))}
        </span>
      </div>
    </div>
  );
}
