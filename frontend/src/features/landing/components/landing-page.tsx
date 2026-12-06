import type { Language } from '@/lib/i18n';

import { InvitationBand, OperationsBand, PhotoBand, ProcessBand, StatementBand } from './bands';
import { ContactBand, LandingFooter } from './closing';
import { Hero, LandingHeader } from './hero';

/**
 * Aveline's front page, for hosts (design PD-218): what a guest receives, what follows the
 * invitation, how the team works, and how to reach it. Burgundy opens, breaks and closes the page;
 * plain links throughout, so it works before and without JavaScript. Guests never need it: they
 * arrive on their personal links.
 */
export function LandingPage({ language }: { language: Language }) {
  return (
    <div className="flex min-h-svh flex-col">
      <LandingHeader language={language} />
      <main className="flex-auto">
        <Hero language={language} />
        <InvitationBand />
        <PhotoBand />
        <StatementBand />
        <OperationsBand />
        <ProcessBand />
        <ContactBand />
      </main>
      <LandingFooter />
    </div>
  );
}
