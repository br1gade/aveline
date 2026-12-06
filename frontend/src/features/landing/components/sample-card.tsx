import { useTranslation } from 'react-i18next';

import { ARCH_HAIRLINE, COVER_DATE } from '@/features/invitation-renderer';
import type { Language } from '@/lib/i18n';
import { capsSafe } from '@/lib/text';
import { formatEventDay } from '@/lib/time';
import { buttonClass, cx, Divider, Eyebrow } from '@/ui';

/** The sample's day, a fixed instant so the page never reads the clock, in its couple's city. */
const SAMPLE_DAY = '2027-06-12T12:00:00.000Z';
const SAMPLE_ZONE = 'Asia/Yerevan';

/**
 * What a guest receives, drawn as the invitation's cover without a photograph (GUEST_INVITATION
 * §4.2): the occasion, the gold line, the names, the divider and the date, then the greeting and
 * Reply. Ivory inside the arch and its gold hairline (DESIGN_SYSTEM §5, ⚠ PD-218), with the
 * renderer's own frame and date line, so a change to the cover's look reaches it. Its words are a
 * fictional couple's, so a screen reader hears one picture with a name that says it is a sample,
 * and its Reply is a look, not a control: no pointer, no hover.
 */
export function SampleCard({ language, className }: { language: Language; className?: string }) {
  const { t } = useTranslation('landing');
  const day = formatEventDay(SAMPLE_DAY, { locale: language, timeZone: SAMPLE_ZONE });
  return (
    <figure className={cx('m-0 flex flex-col items-center gap-5', className)}>
      {/* A burgundy mat inside the gold hairline, so the card sits clear of the photograph. */}
      <div
        role="img"
        aria-label={t('sample.label')}
        className={cx(ARCH_HAIRLINE, 'bg-surface w-full shadow-(--shadow-card)')}
      >
        <div
          data-theme="ivory"
          className="bg-surface text-text cover-rise flex flex-col items-center rounded-t-full px-5 pt-20 pb-8 text-center sm:px-8 sm:pt-24"
        >
          <Eyebrow>{t('sample.occasion')}</Eyebrow>
          <span aria-hidden="true" className="bg-ornament mt-5 h-10 w-px" />
          {/* The cover's light serif at the size of a card in the hand, not of a page. */}
          <p className="text-heading m-0 mt-5 font-serif text-[2rem] leading-[2.5rem] font-light [overflow-wrap:anywhere] sm:text-[2.5rem] sm:leading-[3rem]">
            {t('sample.names')}
          </p>
          <Divider className="mt-6" />
          <p className={cx(COVER_DATE, 'm-0 mt-5')}>{capsSafe(day)}</p>
          <p className="text-text-muted m-0 mt-10">{t('sample.greeting')}</p>
          <span className={buttonClass({ isBlock: true, className: 'pointer-events-none mt-4' })}>
            {capsSafe(t('sample.reply'))}
          </span>
        </div>
      </div>
      <figcaption className="type-eyebrow text-label uppercase">
        {capsSafe(t('sample.caption'))}
      </figcaption>
    </figure>
  );
}
