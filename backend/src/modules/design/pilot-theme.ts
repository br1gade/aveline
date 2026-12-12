import { Prisma } from '@prisma/client';

/** Approved free-pilot fonts. Legacy pins remain immutable; their presentation is normalized. */
export const PILOT_FONTS = ['Noto Serif Armenian', 'Noto Sans Armenian', 'Noto Serif', 'Noto Sans'];
const RETIRED_FONTS: Record<string, string> = {
  Inter: 'Noto Sans Armenian',
  Mardoto: 'Noto Sans Armenian',
  'Cormorant Garamond': 'Noto Serif Armenian',
};
const PALETTE_ROLES: Record<string, Record<string, number>> = {
  classic: { background: 0, accent: 1, text: 2 },
  minimal: { background: 0, text: 1, muted: 2 },
};

export function pilotTheme(theme: Record<string, unknown>) {
  const font = (value: unknown) =>
    typeof value === 'string' && PILOT_FONTS.includes(value)
      ? value
      : (RETIRED_FONTS[String(value)] ?? 'Noto Serif Armenian');
  return {
    ...theme,
    headingFont: font(theme.headingFont ?? theme.bodyFont),
    bodyFont: font(theme.bodyFont ?? theme.headingFont),
  };
}

export function legacyFonts(version: { provenance?: string; allowedFonts: string[] }): string[] {
  return version.provenance === 'AUTHORED' ? version.allowedFonts : PILOT_FONTS;
}

export function presentedTheme(
  version: { provenance?: string },
  theme: unknown,
): Prisma.JsonObject {
  const record =
    theme && typeof theme === 'object' && !Array.isArray(theme)
      ? (theme as Record<string, unknown>)
      : {};
  return (version.provenance === 'AUTHORED' ? record : pilotTheme(record)) as Prisma.JsonObject;
}

/** Roles are explicit per built-in template; unknown legacy layouts stay unresolved. */
export function legacyPaletteTheme(
  template: { key: string; palettes?: Prisma.JsonValue | undefined },
  theme: Record<string, unknown>,
) {
  const positions = PALETTE_ROLES[template.key];
  if (!positions || !Array.isArray(template.palettes)) return undefined;
  const palettes = template.palettes as unknown as { name: string; colors: string[] }[];
  const palette = palettes.find((entry) => entry.name === theme.palette);
  const colors = Array.isArray(theme.colors) ? theme.colors : palette?.colors;
  if (!colors) return undefined;
  const roles = Object.fromEntries(
    Object.entries(positions).flatMap(([role, position]) =>
      typeof colors[position] === 'string' && /^#[a-f\d]{6}$/i.test(colors[position])
        ? [[role, colors[position]]]
        : [],
    ),
  );
  return {
    ...pilotTheme(theme),
    palette: { name: typeof theme.palette === 'string' ? theme.palette : null, roles },
  };
}
