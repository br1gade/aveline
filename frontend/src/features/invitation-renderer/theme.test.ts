import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { ERROR_COLOURS, invitationAppearance } from './theme';

function channel(value: number): number {
  return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
}

function contrast(a: string, b: string): number {
  const luminance = (hex: string) =>
    [0.2126, 0.7152, 0.0722].reduce(
      (sum, weight, at) =>
        sum + weight * channel(parseInt(hex.slice(1 + at * 2, 3 + at * 2), 16) / 255),
      0,
    );
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (light + 0.05) / (dark + 0.05);
}

function coloursOf(roles: Record<string, string>) {
  const { style } = invitationAppearance({
    theme: {},
    resolvedTheme: { palette: { name: null, roles } },
  });
  return (name: string) => String(style[`--inv-${name}`]);
}

/** The built-in palettes (docs/API.md §6), then hosts' own colours: dark, coloured and middling. */
const PALETTES = [
  ['ivory-gold', { background: '#F3E9DD', accent: '#C9A227', text: '#2E2A26' }],
  ['sage', { background: '#EDF1EA', accent: '#7A8B74', text: '#2E2A26' }],
  ['paper', { background: '#FFFFFF', text: '#111111', muted: '#8A8A8A' }],
  ['ink', { background: '#14161A', text: '#F5F5F5', muted: '#9AA0A6' }],
  ['black on white', { background: '#FFFFFF', text: '#000000' }],
  ['middling', { background: '#C08A8A', text: '#201010' }],
] as const;

describe.each(PALETTES)('the colours of %s', (_name, roles) => {
  const colour = coloursOf(roles);

  it.each([
    ['text', 'surface'],
    ['surface', 'text'],
  ])('move under the pointer and pressed, and stay readable: %s on %s', (action, label) => {
    const states = [colour(action), colour(`${action}-hover`), colour(`${action}-pressed`)];
    expect(new Set(states).size).toBe(3);
    for (const state of states) {
      expect(contrast(state, colour(label))).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('say an error readably', () => {
    expect(contrast(colour('error'), colour('surface'))).toBeGreaterThanOrEqual(4.5);
  });
});

it('leaves a colour as it is where any move would make its label hard to read', () => {
  const colour = coloursOf({ background: '#FFFFFF', text: '#757575' });
  expect(colour('surface-hover')).toBe('#ffffff');
  expect(contrast(colour('text-hover'), '#FFFFFF')).toBeGreaterThan(contrast('#757575', '#FFFFFF'));
});

it('takes its error colours from the design tokens', () => {
  const file = join(import.meta.dirname, '../../styles/tokens.json');
  const { color } = JSON.parse(readFileSync(file, 'utf8')) as {
    color: { tokens: Array<{ name: string; value: unknown }> };
  };
  const token = (name: string) => color.tokens.find((each) => each.name === name)?.value;
  expect(ERROR_COLOURS).toEqual({ onLight: token('error-ink'), onDark: token('error-on-dark') });
});
