import type { CSSProperties } from 'react';

/** Compatibility fallback for older payloads with no resolved roles. */
export type PaletteName = 'bordeaux';

export interface InvitationPalette {
  name: PaletteName;
  /** The name the payload asked for, when it was not one this module holds. */
  replaced?: string;
  /** The design-system theme of the cover, the reply band and the footer. */
  coverTheme: 'bordeaux';
  /** The design-system theme of the letter. */
  letterTheme: 'ivory';
}

const PALETTES: Record<PaletteName, Omit<InvitationPalette, 'replaced'>> = {
  bordeaux: { name: 'bordeaux', coverTheme: 'bordeaux', letterTheme: 'ivory' },
};

function isPaletteName(value: unknown): value is PaletteName {
  return typeof value === 'string' && Object.hasOwn(PALETTES, value);
}

/** Reads only `theme.palette`, the field docs/API.md documents (PD-22). */
export function invitationPalette(theme: Record<string, unknown>): InvitationPalette {
  const requested = theme.palette;
  if (isPaletteName(requested)) {
    return PALETTES[requested];
  }
  return typeof requested === 'string'
    ? { ...PALETTES.bordeaux, replaced: requested }
    : PALETTES.bordeaux;
}

/** The server owns palette positions; the browser consumes named roles only. */
export function invitationAppearance(invitation: {
  theme: Record<string, unknown>;
  resolvedTheme?: ResolvedInvitationTheme | undefined;
}) {
  const resolved = invitation.resolvedTheme;
  const colors = paletteStyles(resolved?.palette.roles);
  const headingFont = fontStack(
    resolved?.headingFont ?? invitation.theme.headingFont ?? invitation.theme.bodyFont,
  );
  const bodyFont = fontStack(resolved?.bodyFont ?? invitation.theme.bodyFont);
  return {
    name: resolved?.palette.name ?? invitationPalette(invitation.theme).name,
    hasPalette: Object.keys(colors).length > 0,
    style: {
      '--inv-heading-font': headingFont,
      '--inv-body-font': bodyFont,
      '--family-serif': headingFont,
      '--family-sans': bodyFont,
      fontFamily: bodyFont,
      ...colors,
    } as CSSProperties & Record<`--${string}`, string>,
  };
}

export interface ResolvedInvitationTheme {
  headingFont?: string | undefined;
  bodyFont?: string | undefined;
  palette: { name: string | null; roles: Record<string, string> };
}

function hexColor(value: unknown): string | undefined {
  return typeof value === 'string' && /^#[\da-f]{6}$/i.test(value) ? value : undefined;
}

const FONT_STACKS: Record<string, string> = {
  'Noto Serif Armenian': '"Noto Serif Armenian Variable", "Noto Serif Variable", serif',
  'Noto Serif': '"Noto Serif Variable", "Noto Serif Armenian Variable", serif',
  'Noto Sans Armenian': '"Noto Sans Armenian Variable", "Noto Sans Variable", sans-serif',
  'Noto Sans': '"Noto Sans Variable", "Noto Sans Armenian Variable", sans-serif',
};
function fontStack(value: unknown): string {
  return typeof value === 'string'
    ? (FONT_STACKS[value] ?? FONT_STACKS['Noto Serif Armenian'] ?? 'serif')
    : (FONT_STACKS['Noto Serif Armenian'] ?? 'serif');
}
function luminance(color: string): number {
  const rgb = [1, 3, 5]
    .map((position) => parseInt(color.slice(position, position + 2), 16) / 255)
    .map((value) => (value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4));
  return (rgb[0] ?? 0) * 0.2126 + (rgb[1] ?? 0) * 0.7152 + (rgb[2] ?? 0) * 0.0722;
}
function readable(color: string | undefined, surface: string): string {
  const background = luminance(surface);
  if (color) {
    const foreground = luminance(color);
    if (
      (Math.max(background, foreground) + 0.05) / (Math.min(background, foreground) + 0.05) >=
      4.5
    )
      return color;
  }
  return background > 0.179 ? '#000000' : '#FFFFFF';
}

function paletteStyles(roles: Record<string, string> | undefined) {
  const surface = hexColor(roles?.background);
  if (!surface) return {};
  const text = readable(hexColor(roles?.text), surface);
  return {
    '--inv-surface': surface,
    '--inv-text': text,
    '--inv-muted': readable(hexColor(roles?.muted), surface),
    '--inv-accent': hexColor(roles?.accent) ?? text,
  };
}
