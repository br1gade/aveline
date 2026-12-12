import { must } from './support/api';
import { guestLink, publishedWedding } from './support/factories';
import { expect, test } from './support/fixtures';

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
