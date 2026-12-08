import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { AvelineMark, MARK_FLUSH_LEFT } from '@/features/invitation-renderer';
import { OFFERED_LANGUAGES, type Language } from '@/lib/i18n';
import { capsSafe } from '@/lib/text';
import { APP_PATHS, ROUTE_PATHS } from '@/route-paths';
import { ButtonLink, buttonClass, cx, Eyebrow, LanguageSwitcher } from '@/ui';

import { Band, CAPS_LINK, GOLD_RULE, PAGE_WIDTH } from './band';
import { CONTACT_ID } from './closing';
import { HeroPicture } from './hero-picture';

/**
 * The logo, on its own ground, with the way in for hosts who have an account and the language.
 * On a phone the two controls sit above the logo, which needs the width. The logo's letters line
 * up with the text below; its clear space stays empty, out in the gutter.
 */
export function LandingHeader({ language }: { language: Language }) {
  const { t } = useTranslation('landing');
  return (
    <header data-theme="bordeaux" className="bg-surface text-text">
      <div className={cx(PAGE_WIDTH, 'flex flex-wrap items-center justify-between gap-x-6 pt-4')}>
        <div className={MARK_FLUSH_LEFT}>
          <AvelineMark isEager widthClassName="w-[182px] md:w-[220px] lg:w-[260px]" />
        </div>
        <div className="order-first flex w-full items-center justify-end gap-4 sm:order-none sm:w-auto">
          <Link to={ROUTE_PATHS.signIn} className={CAPS_LINK}>
            {capsSafe(t('signIn'))}
          </Link>
          <LanguageSwitcher
            current={language}
            available={OFFERED_LANGUAGES}
            hrefFor={(next) => `/?lang=${next}`}
            align="end"
          />
        </div>
      </div>
    </header>
  );
}

/**
 * What Aveline is, in one line, and the two ways to begin: talking to the team first, as hosts in
 * this market expect (PRODUCT_SPEC §11), or an account of one's own. Beside it, what a guest
 * receives and what the hosts get from it (`HeroPicture`). The words rise on load from where the
 * server drew them (`cover-rise`) as the picture opens from its envelope; both stay still under
 * reduced motion.
 */
export function Hero({ language }: { language: Language }) {
  const { t } = useTranslation('landing');
  return (
    <Band
      theme="bordeaux"
      className="hero-band grid items-start gap-16 pt-12 lg:grid-cols-12 lg:gap-8 lg:pt-20"
    >
      <div className="cover-rise flex flex-col gap-7 lg:col-span-6">
        {/* The tagline exists in English only (C-1, DQ-5), so it is marked as English. */}
        <Eyebrow>
          <span lang="en">{t('hero.tagline')}</span>
        </Eyebrow>
        <h1 className="type-display-xl text-heading m-0 [overflow-wrap:anywhere]">
          {t('hero.title')}
        </h1>
        {/* Draws itself in from the left as the page opens (`rule-draw-now`). */}
        <span aria-hidden="true" className={cx(GOLD_RULE, 'rule-draw-now w-24 origin-left')} />
        <p className="type-lead m-0 max-w-[32rem]">{t('hero.lead')}</p>
        <div className="flex flex-col gap-3 pt-2 sm:flex-row">
          <ButtonLink href={`#${CONTACT_ID}`}>{t('hero.talk')}</ButtonLink>
          <Link to={APP_PATHS.register} className={buttonClass({ variant: 'secondary' })}>
            {capsSafe(t('hero.register'))}
          </Link>
        </div>
      </div>
      <HeroPicture language={language} />
    </Band>
  );
}
