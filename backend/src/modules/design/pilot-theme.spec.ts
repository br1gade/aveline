import { legacyPaletteTheme, pilotTheme, PILOT_FONTS } from './pilot-theme';

it.each([
  [
    'classic',
    ['#F3E9DD', '#C9A227', '#2E2A26'],
    { background: '#F3E9DD', accent: '#C9A227', text: '#2E2A26' },
  ],
  [
    'minimal',
    ['#FFFFFF', '#111111', '#8A8A8A'],
    { background: '#FFFFFF', text: '#111111', muted: '#8A8A8A' },
  ],
])('resolves %s palette roles from its declared legacy layout', (key, colors, roles) => {
  expect(
    legacyPaletteTheme({ key, palettes: [{ name: 'chosen', colors }] }, { palette: 'chosen' })
      ?.palette.roles,
  ).toEqual(roles);
});
it('uses custom colors and never invents roles for an unknown template', () => {
  const template = {
    key: 'classic',
    palettes: [{ name: 'chosen', colors: ['#ffffff', '#eeeeee', '#000000'] }],
  };
  expect(
    legacyPaletteTheme(template, { palette: 'chosen', colors: ['#123456', '#abcdef', '#654321'] })
      ?.palette.roles.background,
  ).toBe('#123456');
  expect(
    legacyPaletteTheme({ ...template, key: 'unknown' }, { palette: 'chosen' }),
  ).toBeUndefined();
});
it('maps retired pilot fonts to the approved bundled Noto families', () => {
  expect(pilotTheme({ bodyFont: 'Inter', headingFont: 'Cormorant Garamond' })).toMatchObject({
    bodyFont: 'Noto Sans Armenian',
    headingFont: 'Noto Serif Armenian',
  });
  for (const font of PILOT_FONTS) expect(pilotTheme({ bodyFont: font }).bodyFont).toBe(font);
});
