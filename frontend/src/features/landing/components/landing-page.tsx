import type { Language } from '@/lib/i18n';

import { MotionProvider } from '../motion';
import { InvitationBand, OperationsBand, PhotoBand, ProcessBand, StatementBand } from './bands';
import { ContactBand, LandingFooter } from './closing';
import { Hero, LandingHeader } from './hero';
import { OccasionsBand } from './occasions';

/**
 * Aveline's front page, for hosts (design PD-218): what a guest receives and what follows it, the
 * occasions, the invitation in three languages, the figures, how the team works, and how to reach
 * it. Burgundy opens, breaks and closes the page; plain links throughout, so it works before and
 * without JavaScript. Its motion is quiet, has one pause, and stays still for those who ask.
 * Guests never need it: they arrive on their personal links.
 */
export function LandingPage({ language }: { language: Language }) {
  return (
    <MotionProvider>
      <div className="flex min-h-svh flex-col">
        <LandingHeader language={language} />
        <main className="flex-auto">
          <Hero language={language} />
          <OccasionsBand />
          <InvitationBand />
          <PhotoBand />
          <StatementBand />
          <OperationsBand />
          <ProcessBand />
          <ContactBand />
        </main>
        <LandingFooter />
      </div>
    </MotionProvider>
  );
}
