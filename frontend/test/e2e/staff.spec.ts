import { APP_PATHS } from '../../src/route-paths';
import { expectSoundPage } from './support/checks';
import { E2E } from './support/env';
import { expect, inLanguage, LANGUAGES, test } from './support/fixtures';
import { signInPage } from './support/session';

/**
 * Aveline's own pages (design PD-164, PD-200, PD-205): each opens for an administrator and is sound
 * in every language, and tells an ordinary host whose it is. Nothing is changed here: the pages reach
 * across every customer of the stack. No request can make an administrator (FR-157), so one made by
 * hand is named in the environment.
 */
const PAGES = [
  {
    name: 'staff tools',
    address: APP_PATHS.staff,
    heading: 'Aveline staff',
    refusal: 'This page is for Aveline’s staff.',
  },
  {
    name: 'customers',
    address: APP_PATHS.staffCustomers,
    heading: 'Customers',
    refusal: 'This page is for Aveline’s staff.',
  },
  {
    name: 'data requests',
    address: APP_PATHS.staffDataRequests,
    heading: 'Data requests',
    refusal: 'This page is for Aveline’s administrators',
  },
  {
    name: 'access reviews',
    address: APP_PATHS.staffAccessReviews,
    heading: 'Access reviews',
    refusal: 'This page is for Aveline’s administrators.',
  },
  {
    name: 'staff accounts',
    address: APP_PATHS.staffAccounts,
    heading: 'Staff accounts',
    refusal: 'Only Aveline’s administrators manage staff accounts.',
  },
  {
    name: 'pilot totals',
    address: APP_PATHS.staffPilot,
    heading: 'Pilot totals',
    refusal: 'Only Aveline’s administrators see the pilot’s totals.',
  },
] as const;

const NO_ADMINISTRATOR =
  'No administrator: set E2E_STAFF_EMAIL and E2E_STAFF_PASSWORD (README, "Staff pages")';

for (const { name, address, heading, refusal } of PAGES) {
  test(`${name}: open for an administrator, sound in every language`, async ({ page }) => {
    const { staffEmail, staffPassword } = E2E;
    test.skip(!staffEmail || !staffPassword, NO_ADMINISTRATOR);
    if (!staffEmail) return;
    await signInPage(page, staffEmail, staffPassword);
    for (const language of LANGUAGES) {
      await inLanguage(page, language);
      await page.goto(address);
      await page.waitForLoadState('networkidle');
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      if (language === 'en') {
        await expect(page.getByRole('heading', { level: 1, name: heading })).toBeVisible();
        await expect(page.getByText(refusal)).toHaveCount(0);
      }
      await expectSoundPage(page, language);
    }
  });

  test(`${name}: refused to an ordinary host`, async ({ page, host, signedIn }) => {
    await signedIn(host.email);
    await inLanguage(page, 'en');
    await page.goto(address);
    await expect(page.getByText(refusal)).toBeVisible();
  });
}
