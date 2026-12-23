import type { Page } from '@playwright/test';

import { must } from './support/api';
import { expectAccessible } from './support/checks';
import {
  guestLink,
  publishedWedding,
  replyAsGuest,
  type Host,
  type TestEvent,
  type TestGuest,
} from './support/factories';
import { expect, test } from './support/fixtures';

/** A published invitation in a built-in palette, its guests let to share photos. */
async function weddingIn(host: Host, templateKey: string, palette: string) {
  const { event, household } = await publishedWedding(host);
  const [guest] = household;
  if (!guest) throw new Error('No guest');
  const path = { slug: event.slug };
  await must(
    host.api.POST('/api/v1/invitations/{slug}/template', {
      params: { path },
      body: { templateKey },
    }),
    'choose the template',
  );
  await must(
    host.api.PATCH('/api/v1/invitations/{slug}/theme', { params: { path }, body: { palette } }),
    'choose the palette',
  );
  await must(
    host.api.PATCH('/api/v1/events/{eventId}/gallery/settings', {
      params: { path: { eventId: event.id } },
      body: { uploadsEnabled: true },
    }),
    'let guests share photos',
  );
  return { event, household, link: await guestLink(host, event, guest.id) };
}

for (const choice of [
  { name: 'light', colors: ['#ffffff', '#b76e79', '#202020'], background: 'rgb(255, 255, 255)' },
  { name: 'dark', colors: ['#101010', '#bbbbbb', '#eeeeee'], background: 'rgb(16, 16, 16)' },
  { name: 'custom', colors: ['#e0f0e0', '#336633', '#112211'], background: 'rgb(224, 240, 224)' },
]) {
  test(`renders ${choice.name} colors and Noto fonts with readable reply controls`, async ({
    page,
    host,
  }) => {
    const { event, household } = await publishedWedding(host);
    await must(
      host.api.PATCH('/api/v1/invitations/{slug}/theme', {
        params: { path: { slug: event.slug } },
        body: { colors: choice.colors, headingFont: 'Noto Serif', bodyFont: 'Noto Sans' },
      }),
      'choose the invitation appearance',
    );
    const guest = household[0];
    if (!guest) throw new Error('No guest');
    await page.goto(await guestLink(host, event, guest.id));
    const invitation = page.locator('[data-invitation-theme]');
    await expect(invitation).toHaveCSS('--inv-surface', choice.colors[0] ?? '');
    await expect(invitation.locator('header').first()).toHaveCSS('color', choice.background);
    await expect(page.getByRole('heading', { name: 'Anna & Davit' }).first()).toHaveCSS(
      'font-family',
      /Noto Serif Variable/,
    );
    await expect(page.getByRole('button', { name: 'Send reply' })).toBeEnabled();
    // CSS variables alone missed dark invitation text leaking into the light reply form.
    const card = invitation.locator('[data-theme="ivory"]').first();
    const colors = await card.evaluate((element) => {
      const style = getComputedStyle(element);
      return { color: style.color, background: style.backgroundColor };
    });
    expect(colors).toEqual({ color: 'rgb(36, 21, 25)', background: 'rgb(255, 252, 248)' });
    await expect(invitation).toHaveCSS('font-family', /Noto Sans Variable/);
    const cover = invitation.locator('header').first();
    await cover.evaluate((element) => element.setAttribute('data-photo-cover', 'true'));
    const photo = await cover.evaluate((element) => {
      const style = getComputedStyle(element);
      const color = (name: string) => style.getPropertyValue(name).trim();
      return {
        hover: color('--action-hover'),
        gold: color('--brand-gold'),
        focus: color('--focus'),
        blush: color('--brand-blush'),
      };
    });
    expect(photo.hover).toBe(photo.gold);
    expect(photo.focus).toBe(photo.blush);
  });
}

/** Each built-in palette, as the production seed has it; `ink` is the dark one. */
for (const [templateKey, palette] of [
  ['classic', 'ivory-gold'],
  ['classic', 'sage'],
  ['minimal', 'paper'],
  ['minimal', 'ink'],
] as const) {
  test(`${palette} keeps the guest’s own forms readable, and its buttons answer a press`, async ({
    page,
    host,
  }) => {
    const { link } = await weddingIn(host, templateKey, palette);
    await page.goto(link);
    await expect(page.getByRole('button', { name: 'Send reply' })).toBeEnabled();

    // The name form with an error, and a file that isn't a photo refused.
    await page.getByRole('button', { name: 'Correct my name' }).click();
    await page.getByLabel('First name', { exact: true }).first().fill('');
    await page.getByRole('button', { name: 'Save name' }).click();
    const picker = page.getByLabel('Choose photos');
    await picker.scrollIntoViewIfNeeded();
    await expect(page.getByText('You haven’t shared any photos yet.')).toBeVisible();
    await picker.setInputFiles({
      name: 'note.txt',
      mimeType: 'text/plain',
      buffer: Buffer.from('not a photo'),
    });
    await expectAccessible(page);

    const share = page.locator('#guest-photos button[type="submit"]');
    const background = () =>
      share.evaluate((button) => getComputedStyle(button).getPropertyValue('background-color'));
    const atRest = await background();
    await share.hover();
    // A touch screen has no pointer to answer, only a press.
    if (await page.evaluate(() => matchMedia('(hover: hover)').matches)) {
      await expect.poll(background).not.toBe(atRest);
    }
    await page.mouse.down();
    await expect.poll(background).not.toBe(atRest);
    await page.mouse.move(0, 0);
    await page.mouse.up();
  });
}

/** The whole household coming. The guest's own answer is the reply's, never a member's. */
const replyFor = (event: TestEvent, link: string, [, ...others]: TestGuest[]) =>
  replyAsGuest(event, link, {
    status: 'ATTENDING',
    members: others.map(({ id }) => ({ guestId: id, status: 'ATTENDING' })),
  });

/** The reply bar is for phones and tablets: from 1024 px the cover holds the reply (spec §4.7). */
const isBarOffered = (page: Page) => (page.viewportSize()?.width ?? 0) < 1024;

/** One white pixel: a photo the backend takes. */
const PHOTO = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGP4//8/AAX+Av4N70a4AAAAAElFTkSuQmCC',
  'base64',
);

// What only a press or two brings: the photos' summary on the palette's surface, the statement on a light card.
test('ink keeps what became of the photos, and a statement to sign, readable', async ({
  page,
  host,
}) => {
  const { event, household, link } = await weddingIn(host, 'minimal', 'ink');
  await replyFor(event, link, household);
  await must(
    host.api.POST('/api/v1/invitations/{slug}/questions', {
      params: { path: { slug: event.slug } },
      body: {
        type: 'SIGNATURE',
        prompt: { en: 'I agree to the venue’s photo policy.' },
        required: true,
      },
    }),
    'add a statement after the reply',
  );
  await page.goto(link);

  const picker = page.getByLabel('Choose photos');
  await picker.scrollIntoViewIfNeeded();
  await expect(page.getByText('You haven’t shared any photos yet.')).toBeVisible();
  await picker.setInputFiles({ name: 'dance.png', mimeType: 'image/png', buffer: PHOTO });
  await page.locator('#guest-photos button[type="submit"]').click();
  await expect(page.getByText('Shared: 1 of 1.')).toBeVisible();

  const statement = page.locator('form').filter({
    has: page.getByText('I agree', { exact: true }),
  });
  await statement.getByText('I agree', { exact: true }).click();
  await statement.getByText('Draw my signature', { exact: true }).click();
  await statement.getByRole('button', { name: 'Use this signature' }).click();
  await expect(statement.getByText('Draw your signature first.')).toBeVisible();
  await statement.getByRole('button', { name: 'Agree', exact: true }).click();
  await expectAccessible(page);
});

// A light box of its own keeps light-page buttons: they were near-white on it, as the palette's are.
test('ink keeps the buttons of an error’s notice and of a phone’s reply bar readable', async ({
  page,
  host,
}) => {
  const { event, household, link } = await weddingIn(host, 'minimal', 'ink');
  await replyFor(event, link, household);
  await page.route('**/api/v1/**/gallery*', (route) => route.fulfill({ status: 500, json: {} }));
  await page.goto(link);
  const photos = page.getByRole('heading', { name: 'Photos from guests' });
  await photos.scrollIntoViewIfNeeded();
  await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible();
  // The page is now as long as it gets. The bar stays away while any of the reply section shows.
  await photos.evaluate((heading) =>
    heading.scrollIntoView({ block: 'start', behavior: 'instant' }),
  );
  const bar = page.getByRole('complementary', { name: 'Reply' });
  if (isBarOffered(page))
    await expect(bar.getByRole('link', { name: 'Change reply' })).toBeVisible();
  await expectAccessible(page);
});
