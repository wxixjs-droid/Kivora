import { useFonts } from 'expo-font';
import { Roboto_400Regular } from '@expo-google-fonts/roboto/400Regular';
import { Roboto_600SemiBold } from '@expo-google-fonts/roboto/600SemiBold';
import { createContext, type PropsWithChildren, useContext, useEffect, useMemo, useState } from 'react';
import { AccessibilityInfo, Platform, useColorScheme } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import type { Tab } from '../domain/tabs';
import { defaultPreferences, type Preferences } from '../features/settings/settings-state';
import { getColors, isDarkTheme, type Colors } from './colors';
import { useExperiments } from '../features/experiments/experiment-context';

export { getColors, type Colors } from './colors';

type Theme = {
  components: Pick<Preferences, 'actionButtonShape' | 'interactiveChipStyle' | 'surfaceStyle' | 'textFieldStyle'
    | 'switchStyle' | 'choicePresentation' | 'sliderStyle' | 'sheetStyle' | 'dialogStyle' | 'checkboxStyle'
    | 'progressStyle' | 'settingsGroupStyle' | 'segmentStyle' | 'showSettingsIcons' | 'headingStyle' | 'timerStyle'
    | 'previewMode' | 'previewSelection' | 'settingDescriptions'>;
  colors: Colors;
  dark: boolean;
  systemDark: boolean;
  radius: number;
  space: number;
  rowHeight: number;
  fontFamily?: string;
  strongFamily?: string;
  fontScale: number;
  reducedMotion: boolean;
  motionSpeed: number;
  motionEffects: Preferences['motionEffects'];
};

const context = createContext<Theme>({
  components: defaultPreferences,
  colors: getColors(defaultPreferences.seed, 'light', 'standard', false),
  dark: false, systemDark: false, radius: 22, space: 16, rowHeight: 56, fontScale: 1, reducedMotion: false,
  motionSpeed: 1, motionEffects: defaultPreferences.motionEffects,
});

export function useTheme() {
  return useContext(context);
}

export function ScreenDensityProvider({ density, children }: PropsWithChildren<{ density: Preferences['density'] }>) {
  const inherited = useTheme();
  const value = useMemo(() => ({ ...inherited, rowHeight: density === 'compact' ? 48 : 56 }), [density, inherited]);
  return <context.Provider value={value}>{children}</context.Provider>;
}

export function customFontFamily(uri: string) {
  return `KivoraFont_${uri.split('/').pop()?.replace(/[^a-zA-Z0-9_]/g, '_') ?? 'Custom'}`;
}

export function ThemeProvider({ preferences, tab, children }: PropsWithChildren<{preferences: Preferences; tab: Tab}>) {
  const { motionLimited } = useExperiments();
  const systemDark = useColorScheme() === 'dark';
  const initialReduced = useReducedMotion();
  const [reduceMotion, setReduceMotion] = useState(initialReduced);
  const [loaded] = useFonts({ Roboto: Roboto_400Regular, RobotoStrong: Roboto_600SemiBold });
  const customName = preferences.customFontUri ? customFontFamily(preferences.customFontUri) : undefined;
  const [customLoaded, setCustomLoaded] = useState<string>();

  useEffect(() => {
    const listener = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduceMotion);
    return () => listener.remove();
  }, []);
  useEffect(() => {
    let current = true;
    if (preferences.font === 'custom' && preferences.customFontUri && customName) {
      import('expo-font').then(({ loadAsync }) => loadAsync(customName, preferences.customFontUri!))
        .then(() => { if (current) setCustomLoaded(customName); })
        .catch(() => { if (current) setCustomLoaded(undefined); });
    }
    return () => { current = false; };
  }, [customName, preferences.customFontUri, preferences.font]);

  const theme = useMemo((): Theme => {
    const { seed, contrast, theme, geometry, radius, density, tabDensity, spacing, font, fontScale } = preferences;
    const fontFamily = font === 'mono' ? Platform.select({ ios: 'Menlo', default: 'monospace' })
      : font === 'roboto' && loaded ? 'Roboto'
      : font === 'custom' && customName === customLoaded ? customLoaded : undefined;
    return {
      components: preferences,
      colors: getColors(seed, theme, contrast, systemDark),
      dark: isDarkTheme(theme, systemDark), systemDark,
      radius: geometry === 'strict' ? 8 : geometry === 'soft' ? radius : 22,
      space: spacing, rowHeight: (tabDensity[tab] ?? density) === 'compact' ? 48 : 56,
      fontFamily, strongFamily: fontFamily === 'Roboto' ? 'RobotoStrong' : fontFamily, fontScale,
      reducedMotion: reduceMotion || preferences.animations === 'minimal' || motionLimited,
      motionSpeed: preferences.animationSpeed, motionEffects: preferences.motionEffects,
    };
  }, [customLoaded, customName, loaded, preferences, reduceMotion, motionLimited, systemDark, tab]);

  return <context.Provider value={theme}>{children}</context.Provider>;
}
