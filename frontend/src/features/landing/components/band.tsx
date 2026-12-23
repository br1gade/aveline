import type { ReactNode } from 'react';

import { cx, Eyebrow, useRiseOnEnter } from '@/ui';

/** The page's width: 72 rem of content inside the gutters of DESIGN_SYSTEM §4.3. */
export const PAGE_WIDTH = 'mx-auto w-full max-w-[80rem] px-5 sm:px-8 md:px-10 lg:px-16';

/**
 * The design system's link (DESIGN_SYSTEM §9: a 1 px underline 3 px below, 2 px on hover) set in
 * tracked capitals, as a label is, for the header and the footer: at least 44 px each way, `action`
 * in colour, burgundy on Ivory and blush on Bordeaux. Its words go through `capsSafe` first (Armenian "և").
 */
export const CAPS_LINK =
  'text-action type-button-text inline-flex min-h-11 min-w-11 items-center justify-center uppercase underline decoration-1 underline-offset-3 hover:decoration-2';

/**
 * A gold rule, 48 to 96 px long: the design system's ornament (§5), here without its lozenge. In a
 * band it draws itself in from its start as the band rises into view (`rule-draw`); still under
 * reduced motion and on the first screen.
 */
export const GOLD_RULE = 'bg-ornament block h-px';
export const DRAWN_RULE = cx(GOLD_RULE, 'rule-draw');

/**
 * A headline for a band, a step below the hero's: `display-l` in `heading`. A word wider than a
 * phone ("հաղորդագրությունից") breaks rather than push the page sideways (DESIGN_SYSTEM §3.3).
 */
export const BAND_HEADING = 'type-display-l text-heading m-0 [overflow-wrap:anywhere]';

interface BandOpeningProps {
  label: string;
  heading: string;
  lead?: string;
  /** Makes the h2 a target a link can lead to and focus. */
  id?: string;
  isCentred?: boolean;
}

/** A band's opening: its label, its headline, a short gold rule and, when it has one, a lead. */
export function BandOpening({ label, heading, lead, id, isCentred = false }: BandOpeningProps) {
  const target = id ? { id, tabIndex: -1 } : {};
  return (
    <div className={cx('flex flex-col gap-5', isCentred && 'items-center text-center')}>
      <Eyebrow>{label}</Eyebrow>
      <h2 {...target} className={cx(BAND_HEADING, 'scroll-mt-6')}>
        {heading}
      </h2>
      <span
        aria-hidden="true"
        className={cx(DRAWN_RULE, 'w-16', isCentred ? 'origin-center' : 'origin-left')}
      />
      {lead ? <p className="type-lead m-0 max-w-[32rem]">{lead}</p> : null}
    </div>
  );
}

interface BandProps {
  /** Bordeaux for the hero, the statement and the close, Ivory between them (DESIGN_SYSTEM §2.4). */
  theme?: 'ivory' | 'bordeaux';
  /** The theme's sunken ground: Linen on Ivory, burgundy-deep on Bordeaux. */
  isSunken?: boolean;
  /** The inner layout; a column of blocks unless a band lays itself out. */
  className?: string;
  children: ReactNode;
  /** Laid out the band's full width under its content, as a stage that meets the window's edge. */
  after?: ReactNode;
}

/**
 * One full-width band of the front page, its content held to the page's width. The content, not
 * the band, rises 8 px as it first enters the screen (`useRiseOnEnter`), so the coloured grounds
 * never shift and open a seam between them.
 */
export function Band({ theme = 'ivory', isSunken = false, className, children, after }: BandProps) {
  const content = useRiseOnEnter<HTMLDivElement>();
  return (
    <section
      data-theme={theme}
      className={cx(isSunken ? 'bg-surface-sunken' : 'bg-surface', 'text-text')}
    >
      <div
        ref={content}
        className={cx(PAGE_WIDTH, 'py-20 lg:py-32', className ?? 'flex flex-col gap-12')}
      >
        {children}
      </div>
      {after}
    </section>
  );
}
