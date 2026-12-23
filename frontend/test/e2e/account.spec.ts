import { must } from './support/api';
import { appLink, forgetMail, hasMailpit, isMailSlow, waitForMail } from './support/mailpit';
import { newHost, PASSWORD, testAddress } from './support/factories';
import { expect, test } from './support/fixtures';

/**
 * An account's way in (setup proposal §12): registering, the organization, signing in and out,
 * a forgotten password by email, and two tabs sharing one rotating session.
 */
test.describe('an account', () => {
  test('registers, sets up its organization and arrives at its events', async ({ page }) => {
    await page.goto('/register');
    await page.getByLabel('Your name').fill('Ani Hakobyan');
    await page.getByLabel('Email').fill(testAddress());
    await page.getByLabel('Password').fill(PASSWORD);
    await page.getByRole('button', { name: 'Create an account' }).click();

    await expect(page.getByRole('heading', { name: 'Set up your organization' })).toBeVisible();
    await page.getByLabel('Name', { exact: true }).fill('Ani and Aram');
    await page.getByRole('radio', { name: 'A couple or a family' }).check();
    await page.getByRole('button', { name: 'Continue' }).click();

    await expect(page.getByRole('heading', { name: 'Your events' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Create your first event' })).toBeVisible();
  });

  test('signs out, and back in through the form', async ({ page, host, signedIn }) => {
    await signedIn(host.email);
    await page.goto('/app');
    await expect(page.getByRole('heading', { name: 'Your events' })).toBeVisible();

    await page.getByRole('button', { name: 'Sign out', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible();
    await page.goto('/app');
    await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible();

    await page.getByLabel('Email').fill(host.email);
    await page.getByLabel('Password').fill('not the password');
    await page.getByRole('button', { name: 'Sign in' }).click();
    await expect(page.getByText('That email and password don’t match an account.')).toBeVisible();

    await page.getByLabel('Password').fill(PASSWORD);
    await page.getByRole('button', { name: 'Sign in' }).click();
    await expect(page.getByRole('heading', { name: 'Your events' })).toBeVisible();
  });

  // The link signs its account in without signing the last one out (FR-160).
  test('leaves a page open for one account when a reset link signs in another', async ({
    page,
    host,
    signedIn,
    browser,
  }) => {
    test.skip(!(await hasMailpit()), 'No Mailpit on this stack to read the link from');
    test.slow(await isMailSlow(), 'The outbox sends once a minute on this stack');
    const other = await newHost('Other Host');
    await forgetMail(other.email);
    await signedIn(host.email);
    await page.goto('/app/suppressions');
    await expect(page.getByText('Nobody is on the list.')).toBeVisible();

    const elsewhere = await browser.newContext();
    const asking = await elsewhere.newPage();
    await asking.goto('/reset-password');
    await asking.getByLabel('Email').fill(other.email);
    await asking.getByRole('button', { name: 'Send the link' }).click();
    await expect(asking.getByRole('heading', { name: 'Check your email' })).toBeVisible();
    await elsewhere.close();

    const second = await page.context().newPage();
    await second.goto(appLink(await waitForMail(other.email), /^\/reset-password$/u));
    await second.getByLabel('New password').fill('another long password');
    await second.getByRole('button', { name: 'Save the new password' }).click();
    await expect(second.getByRole('heading', { name: 'Your events' })).toBeVisible();

    // The first page still shows the first account's list: what is added there is saved nowhere.
    await page.getByLabel('Their address').fill('guest@demo.test');
    await page.getByRole('button', { name: 'Add to the list' }).click();
    await expect(page.getByRole('heading', { name: 'Your events' })).toBeVisible();
    await second.goto('/app/suppressions');
    await expect(second.getByText('Nobody is on the list.')).toBeVisible();
    const kept = await must(host.api.GET('/api/v1/suppressions'), 'read the first account’s list');
    expect(kept.items).toEqual([]);
    await second.close();
  });

  test('chooses a new password from the emailed link', async ({ page }) => {
    test.skip(!(await hasMailpit()), 'No Mailpit on this stack to read the link from');
    test.slow(await isMailSlow(), 'The outbox sends once a minute on this stack');
    const host = await newHost();
    await forgetMail(host.email);

    await page.goto('/reset-password');
    await page.getByLabel('Email').fill(host.email);
    await page.getByRole('button', { name: 'Send the link' }).click();
    await expect(page.getByRole('heading', { name: 'Check your email' })).toBeVisible();

    const link = appLink(await waitForMail(host.email), /^\/reset-password$/u);
    await page.goto(link);
    // The link's token leaves the address as soon as the page holds it.
    await expect(page).toHaveURL(/\/reset-password$/u);
    await page.getByLabel('New password').fill('another long password');
    await page.getByRole('button', { name: 'Save the new password' }).click();
    // A confirmed reset signs the owner in (FR-160).
    await expect(page.getByRole('heading', { name: 'Your events' })).toBeVisible();

    await page.getByRole('button', { name: 'Sign out', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible();
    await page.getByLabel('Email').fill(host.email);
    await page.getByLabel('Password').fill('another long password');
    await page.getByRole('button', { name: 'Sign in' }).click();
    await expect(page.getByRole('heading', { name: 'Your events' })).toBeVisible();
  });

  test('stays signed in in two tabs that refresh at once', async ({ page, host, signedIn }) => {
    await signedIn(host.email);
    await page.goto('/app');
    await expect(page.getByRole('heading', { name: 'Your events' })).toBeVisible();

    // A second tab of the same browser shares the stored refresh token. Both lose their access
    // token on loading and refresh together: one rotation, both signed in (frontend/CLAUDE.md §4).
    const other = await page.context().newPage();
    await Promise.all([page.reload(), other.goto('/app')]);
    await expect(page.getByRole('heading', { name: 'Your events' })).toBeVisible();
    await expect(other.getByRole('heading', { name: 'Your events' })).toBeVisible();

    await Promise.all([page.reload(), other.reload()]);
    await expect(page.getByRole('heading', { name: 'Your events' })).toBeVisible();
    await expect(other.getByRole('heading', { name: 'Your events' })).toBeVisible();
  });
});
