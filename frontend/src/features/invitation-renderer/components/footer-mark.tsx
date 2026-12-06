import { useTranslation } from 'react-i18next';

import { readPublicEnv } from '@/config/env';
import { cx } from '@/ui';

/** The supplied logo file, unchanged (public/brand/ holds a byte-identical copy). */
export const LOGO_SRC = '/brand/aveline-events-logo.png';

/**
 * Moves the mark left by its own left clear space, 374 of the crop's 3,298 px, so the letters stand
 * on a column's edge while the clear space stays empty, out in the gutter.
 */
export const MARK_FLUSH_LEFT = '-translate-x-[11.34%]';

/**
 * The Aveline Events logo, once, at the foot of the invitation (C-12, PD-1). The file's ground is
 * exactly `brand-burgundy`, so on a burgundy band it shows no edge. A link to Aveline's website once
 * `VITE_SITE_URL` is set (design C-35), sending no referrer, so no guest's address leaves with it;
 * until then, a plain mark.
 */
export function FooterMark() {
  const site = readPublicEnv().VITE_SITE_URL;
  const mark = <AvelineMark />;
  return (
    <footer className="bg-brand-burgundy flex justify-center px-5 py-12">
      {site ? (
        <a href={site} rel="noreferrer" className="inline-flex focus-visible:outline-2">
          {mark}
        </a>
      ) : (
        mark
      )}
    </footer>
  );
}

interface AvelineMarkProps {
  /** On the first screen it loads at once; at a page's foot it waits until near. */
  isEager?: boolean;
  /** Its width, never below 182 px, where the lockup is 140 px wide (BRAND_BRIEF §3.4). */
  widthClassName?: string;
}

/**
 * The logo, cropped with CSS to the lockup and one cap height of clear space (source box
 * x 668–3966, y 1984–3456 of 4500 × 5625). Only on a `brand-burgundy` ground: the file's own ground
 * shows anywhere else (PD-1). Lazy unless asked, because it is 166 KB until a web export exists
 * (DQ-1).
 */
export function AvelineMark({ isEager = false, widthClassName = 'w-[220px]' }: AvelineMarkProps) {
  const { t } = useTranslation('invitation');
  return (
    <div
      className={cx('relative aspect-[3298/1472] min-w-[182px] overflow-hidden', widthClassName)}
    >
      <img
        src={LOGO_SRC}
        alt={t('footer.logo')}
        width={4500}
        height={5625}
        loading={isEager ? 'eager' : 'lazy'}
        decoding="async"
        className="absolute top-[-134.78%] left-[-20.255%] h-auto w-[136.446%] max-w-none"
      />
    </div>
  );
}
