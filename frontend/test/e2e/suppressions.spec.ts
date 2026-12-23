import { must } from './support/api';
import { expectTokenKept } from './support/checks';
import {
  addHousehold,
  addVenue,
  newEvent,
  publish,
  testAddress,
  type Host,
} from './support/factories';
import { expect, test } from './support/fixtures';
import { hasMailpit, isMailSlow, unsubscribePage, waitForMail } from './support/mailpit';

/** The addresses on the host's list, as the API gives them. */
async function suppressed(host: Host): Promise<string[]> {
  const list = await must(host.api.GET('/api/v1/suppressions'), 'read the list');
  return list.items.map(({ address }) => address ?? '');
}

/**
 * Who must not be contacted (docs/API.md §6, "Suppression"; design PD-114, PD-115): a phone typed
 * with spaces is stored compact, and the same number typed another way is known to be listed
 * already (FR-99).
 */
test.describe('who must not be contacted', () => {
  test('stores a spaced phone compact, and knows it typed another way', async ({
    page,
    host,
    signedIn,
  }) => {
    await signedIn(host.email);
    await page.goto('/app/suppressions');
    await expect(page.getByText('Nobody is on the list.')).toBeVisible();

    await page.getByRole('radio', { name: 'Phone, by text message' }).check();
    await page.getByLabel('Their address').fill('+374 91 000 000');
    await page.getByRole('button', { name: 'Add to the list' }).click();
    await expect(page.getByText('+37491000000', { exact: true })).toBeVisible();

    // Adding resets the form to email.
    await page.getByRole('radio', { name: 'Phone, by text message' }).check();
    await page.getByLabel('Their address').fill('00374 (91) 000-000');
    await page.getByRole('button', { name: 'Add to the list' }).click();
    await expect(page.getByText(/is already on the list/u)).toBeVisible();
    await expect(page.getByText('+37491000000', { exact: true })).toHaveCount(1);
  });

  // Mail scanners open every link, so opening the page must stop nothing (design PD-210).
  test('puts a guest on it only once they press, never as the page opens', async ({
    page,
    host,
    seen,
  }) => {
    test.skip(!(await hasMailpit()), 'No Mailpit on this stack to read the link from');
    test.slow(await isMailSlow(), 'The outbox sends once a minute on this stack');
    const email = testAddress('guest');
    const event = await newEvent(host);
    await addVenue(host, event);
    await addHousehold(host, event, [{ firstName: 'Armen', lastName: 'Petrosyan', email }]);
    await publish(host, event);
    await must(
      host.api.POST('/api/v1/invitations/{slug}/send', {
        params: { path: { slug: event.slug } },
        body: {},
      }),
      'send the invitation',
    );
    await waitForMail(email);
    const link = await unsubscribePage(email);

    await page.goto(link);
    await page.waitForLoadState('networkidle');
    const stop = page.getByRole('button', { name: 'Stop these emails' });
    await expect(stop).toBeEnabled();
    expect(await suppressed(host)).toEqual([]);

    await stop.click();
    await expect(page.getByRole('heading', { name: 'These emails have stopped' })).toBeVisible();
    expect(await suppressed(host)).toEqual([email]);
    await expectTokenKept(page, link.split('/').at(-1) ?? '', seen, (address) =>
      address.includes('/email-unsubscribe/'),
    );
  });
});
