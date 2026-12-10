import { argbFromHex, hexFromArgb, Hct, SchemeContent, SchemeTonalSpot, TonalPalette } from '@material/material-color-utilities';
import type { Preferences } from '../features/settings/settings-state';

const cache = new Map<string, ReturnType<typeof makeColors>>();
export const palettes = [
  { name: 'Lavender', seed: '#8261D1' },
  { name: 'Forest', seed: '#357C55' },
  { name: 'Ocean', seed: '#1678A4' },
  { name: 'Peach', seed: '#D37655' },
  { name: 'Rose', seed: '#AF526D' },
  { name: 'Graphite', seed: '#656779' },
];

export function isDarkTheme(theme: Preferences['theme'], systemDark: boolean) {
  return theme === 'dark' || theme === 'amoled' || ((theme === 'system' || theme === 'tinted') && systemDark);
}

function makeColors(seed: string, theme: Preferences['theme'], contrast: Preferences['contrast'], dark: boolean) {
  const hct = Hct.fromInt(argbFromHex(seed));
  const level = { soft: -0.3, standard: 0, high: 0.75 }[contrast];
  const scheme = theme === 'tinted' ? new SchemeContent(hct, dark, level) : new SchemeTonalSpot(hct, dark, level);
  const surface = theme === 'amoled' ? '#000000' : hexFromArgb(scheme.surface);
  return {
    background: surface,
    surface,
    surfaceContainer: hexFromArgb(scheme.surfaceContainer),
    surfaceElevated: hexFromArgb(scheme.surfaceContainerHigh),
    onSurface: hexFromArgb(scheme.onSurface),
    onSurfaceVariant: hexFromArgb(scheme.onSurfaceVariant),
    primary: hexFromArgb(scheme.primary),
    onPrimary: hexFromArgb(scheme.onPrimary),
    primaryContainer: hexFromArgb(scheme.primaryContainer),
    onPrimaryContainer: hexFromArgb(scheme.onPrimaryContainer),
    secondary: hexFromArgb(scheme.secondary),
    secondaryContainer: hexFromArgb(scheme.secondaryContainer),
    onSecondaryContainer: hexFromArgb(scheme.onSecondaryContainer),
    tertiary: hexFromArgb(scheme.tertiary),
    tertiaryContainer: hexFromArgb(scheme.tertiaryContainer),
    onTertiaryContainer: hexFromArgb(scheme.onTertiaryContainer),
    outline: hexFromArgb(scheme.outline),
    outlineVariant: hexFromArgb(scheme.outlineVariant),
    error: hexFromArgb(scheme.error),
    onError: hexFromArgb(scheme.onError),
    errorContainer: hexFromArgb(scheme.errorContainer),
    onErrorContainer: hexFromArgb(scheme.onErrorContainer),
    success: hexFromArgb(TonalPalette.fromHueAndChroma(150, 45).tone(dark ? 78 : 35)),
    warning: hexFromArgb(TonalPalette.fromHueAndChroma(76, 50).tone(dark ? 80 : 35)),
    scrim: hexFromArgb(scheme.scrim),
    inverse: hexFromArgb(scheme.inverseSurface),
    onInverse: hexFromArgb(scheme.inverseOnSurface),
    inversePrimary: hexFromArgb(scheme.inversePrimary),
  };
}

export type Colors = ReturnType<typeof makeColors>;

export function getColors(seed: string, theme: Preferences['theme'], contrast: Preferences['contrast'], systemDark: boolean) {
  const dark = isDarkTheme(theme, systemDark);
  const key = [seed, theme, contrast, dark].join('/');
  const existing = cache.get(key);
  if (existing) return existing;
  const colors = makeColors(seed, theme, contrast, dark);
  if (cache.size >= 48) cache.delete(cache.keys().next().value!);
  cache.set(key, colors);
  return colors;
}

export function swatch(hue: number, chroma: number, tone: number) {
  return hexFromArgb(Hct.from(hue, chroma, tone).toInt()).toUpperCase();
}
