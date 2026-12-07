import { useRef } from 'react';
import { useTranslation } from 'react-i18next';

import { EVENT_TYPES } from '@/features/invitation-renderer';
import { cx, Lozenge, useIsHydrated } from '@/ui';

import { motionClass, MotionToggle, useAmbientMotion, usePrefersReducedMotion } from '../motion';
import { PAGE_WIDTH } from './band';

/** The occasions an invitation names, in its own words; not "Celebration", its catch-all. */
const OCCASIONS = EVENT_TYPES.filter((type) => type !== 'OTHER');

function OccasionList({ label, isCopy = false }: { label?: string; isCopy?: boolean }) {
  const { t } = useTranslation('invitation');
  return (
    <ul
      aria-label={label}
      aria-hidden={isCopy || undefined}
      className={cx(
        'occasion-list m-0 flex list-none flex-wrap items-center justify-center gap-x-8 gap-y-2 p-0',
        isCopy && 'is-copy',
      )}
    >
      {OCCASIONS.map((type) => (
        <li key={type} className="group flex items-center gap-8">
          <span className="type-heading-2 text-heading whitespace-nowrap">
            {t(`occasion.${type}`)}
          </span>
          {/* Between occasions; after the last only when the list loops into its copy. */}
          <Lozenge className="occasion-mark" />
        </li>
      ))}
    </ul>
  );
}

/**
 * The occasions Aveline's invitations are made for, gliding past once a minute between two
 * hairlines (design PD-218, ⚠ DESIGN_SYSTEM §8). The list is drawn twice end to end, the copy
 * hidden from screen readers, so it loops without a seam; until the page's script runs, the one
 * row stands still and scrolls. Centred and wrapped under reduced motion; held by the page's one
 * pause, whose button ends the band.
 */
export function OccasionsBand() {
  const { t } = useTranslation('landing');
  const band = useRef<HTMLElement>(null);
  const isRunning = useAmbientMotion(band);
  const isReduced = usePrefersReducedMotion();
  const isGliding = useIsHydrated() && !isReduced;
  return (
    <section
      ref={band}
      data-theme="ivory"
      className={cx(
        'occasions bg-surface text-text border-hairline border-y',
        isGliding && 'is-gliding',
        motionClass(isRunning),
      )}
    >
      {/* On a phone the pause sits under the occasions, so they keep the band's whole width. */}
      <div className={cx(PAGE_WIDTH, 'flex flex-col items-center gap-2 py-6 sm:flex-row sm:gap-4')}>
        <div className="occasion-window w-full min-w-0 flex-1 overflow-hidden">
          <div className="ambient-marquee flex justify-center">
            <OccasionList label={t('occasions.label')} />
            <OccasionList isCopy />
          </div>
        </div>
        <MotionToggle className="flex-none" />
      </div>
    </section>
  );
}
