import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { readPublicEnv } from '@/config/env';
import { AvelineMark } from '@/features/invitation-renderer';
import { leavesSite, supportContacts } from '@/lib/support';
import { capsSafe } from '@/lib/text';
import { APP_PATHS, ROUTE_PATHS } from '@/route-paths';
import { cx } from '@/ui';

import { Band, BandOpening, CAPS_LINK, PAGE_WIDTH } from './band';

/** The heading "Talk to us" leads to, so the hero's main action needs no script. */
export const CONTACT_ID = 'contact';

/** The design system's link (§9) at the size of a small heading, in serif. */
const CONTACT_LINK =
  'type-heading-3 text-action inline-flex min-h-11 items-center underline decoration-1 underline-offset-3 hover:decoration-2 [overflow-wrap:anywhere]';

/**
 * How to reach the team: the deployment's own contacts (design C-54), each its kind above its
 * address in serif, as the Help page's list (`ui/support-contacts.tsx`) says them in a line. The
 * kind is in the link's name too, as a number alone doesn't say WhatsApp. A link that leaves the
 * site takes no referrer (`leavesSite`).
 */
function ContactDetails() {
  const { t } = useTranslation('common');
  const contacts = supportContacts(readPublicEnv());
  if (contacts.length === 0) return <p className="m-0">{t('support.none')}</p>;
  return (
    <div className="flex w-full flex-col items-center gap-8">
      <ul className="m-0 flex w-full list-none flex-wrap justify-center gap-x-12 gap-y-8 p-0">
        {contacts.map(({ kind, text, href }) => (
          <li
            key={kind}
            className="border-ornament flex min-w-[12rem] flex-col items-center gap-2 border-t pt-5"
          >
            <span className="type-eyebrow text-label uppercase">
              {capsSafe(t(`support.kind.${kind}`))}
            </span>
            <a
              href={href}
              aria-label={`${t(`support.kind.${kind}`)}: ${text}`}
              className={CONTACT_LINK}
              {...(leavesSite(kind) ? { rel: 'noreferrer' } : {})}
            >
              {text}
            </a>
          </li>
        ))}
      </ul>
      <p className="type-small text-text-muted m-0">{t('support.languages')}</p>
    </div>
  );
}

/** The close of the page: an invitation to write, and how. */
export function ContactBand() {
  const { t } = useTranslation('landing');
  return (
    <Band theme="bordeaux" className="flex flex-col items-center gap-14 text-center">
      <BandOpening
        id={CONTACT_ID}
        label={t('contact.label')}
        heading={t('contact.heading')}
        lead={t('contact.lead')}
        isCentred
      />
      <ContactDetails />
    </Band>
  );
}

/**
 * The page's signature on the same burgundy, under a hairline: the logo, on its own ground (PD-1),
 * and the rest of the public site, with who holds a visitor's data and whom to ask (PD-196). The
 * links sit 8 px apart when they wrap, as neighbouring targets must (DESIGN_SYSTEM §11).
 */
export function LandingFooter() {
  const { t } = useTranslation('landing');
  const { t: common } = useTranslation('common');
  const links = [
    { to: APP_PATHS.pricing, label: t('footer.pricing') },
    { to: APP_PATHS.publicEvents, label: t('footer.browse') },
    { to: APP_PATHS.help, label: common('support.link') },
    { to: APP_PATHS.privacy, label: common('support.privacy') },
    { to: ROUTE_PATHS.privacyRequest, label: common('support.privacyRequest') },
  ];
  return (
    <footer data-theme="bordeaux" className="bg-surface text-text">
      <div
        className={cx(
          PAGE_WIDTH,
          'border-hairline flex flex-col items-center gap-8 border-t py-14',
        )}
      >
        <AvelineMark />
        <nav
          aria-label={t('footer.label')}
          className="flex flex-wrap justify-center gap-x-8 gap-y-2 text-center"
        >
          {links.map((link) => (
            <Link key={link.to} to={link.to} className={CAPS_LINK}>
              {capsSafe(link.label)}
            </Link>
          ))}
        </nav>
      </div>
    </footer>
  );
}
