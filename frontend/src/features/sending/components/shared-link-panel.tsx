import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { generatePath } from 'react-router';

import { copyCapabilityLink, type CopyOutcome } from '@/lib/links';
import { ROUTE_PATHS } from '@/route-paths';
import { WRAPPING_BUTTON } from '@/ui/app-form';
import { Button } from '@/ui/kit/button';

/** Hands the invitation's own link to the clipboard: no guest's token, so nobody can reply by it. */
const copyLink = (slug: string) =>
  copyCapabilityLink(
    (origin) => new URL(generatePath(ROUTE_PATHS.genericInvitation, { slug }), origin).href,
  );

/**
 * One link for a group chat (docs/API.md §6, "Read an invitation"; design PD-220). Only for an event
 * that isn't private: a private one's generic address is a 404, as if there were no invitation.
 */
export function SharedLinkPanel({ slug }: { slug: string }) {
  const { t } = useTranslation('sending');
  const [outcome, setOutcome] = useState<CopyOutcome | null>(null);
  return (
    <section aria-labelledby="shared-link-title" className="flex max-w-[40rem] flex-col gap-3">
      <h2 id="shared-link-title" className="m-0 text-lg font-medium">
        {t('shared.title')}
      </h2>
      <p className="m-0">{t('shared.lead')}</p>
      <Button
        variant="outline"
        className={`${WRAPPING_BUTTON} self-start`}
        onClick={() => void copyLink(slug).then(setOutcome)}
      >
        {t('shared.copy')}
      </Button>
      <p role="status" className="m-0 text-sm">
        {outcome ? t(`shared.${outcome}`) : ''}
      </p>
    </section>
  );
}
