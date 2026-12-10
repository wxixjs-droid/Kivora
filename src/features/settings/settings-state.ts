import type { Tab } from '../../domain/tabs';
import { defaultVpnOptions, readVpnOptions, type VpnOptions } from '../../adapters/vpn-options.ts';

export const homeModules = ['connection', 'status', 'server'] as const;
export const statisticsModules = ['quota', 'traffic', 'speed', 'session', 'history'] as const;
export type HomeModule = (typeof homeModules)[number];
export type StatisticsModule = (typeof statisticsModules)[number];
export type Density = 'compact' | 'standard';

const choices = {
  springCharacter: ['soft', 'elastic', 'steady'],
  previewMode: ['visual', 'list'],
  previewSelection: ['outline', 'tonal', 'corner'],
  settingDescriptions: ['detailed', 'minimal'],
  metricPairLayout: ['separate', 'combined'],
  barLayout: ['stacked', 'paired', 'mirrored'],
  navigationLabels: ['always', 'active', 'icons', undefined],
  navigationSize: ['compact', 'standard', 'large'],
  headingStyle: ['large', 'compact', 'center'],
  timerStyle: ['text', 'capsule', 'blocks'],
  profileLayout: ['list', 'grid'],
  subscriptionContainer: ['unified', 'separate'],
  subscriptionHeader: ['minimal', 'information', 'progress'],
  profileSwipeLeft: ['favorite', 'ping', 'information', 'hide'],
  profileSwipeRight: ['favorite', 'ping', 'information', 'hide'],
  actionButtonShape: ['capsule', 'rounded', 'expressive'],
  interactiveChipStyle: ['outlined', 'tonal', 'expressive'],
  surfaceStyle: ['tonal', 'outlined', 'mixed'],
  textFieldStyle: ['filled', 'outlined', 'capsule'],
  switchStyle: ['material', 'expressive', 'minimal'],
  choicePresentation: ['inline', 'sheet', 'menu'],
  sliderStyle: ['material', 'expressive', 'segmented'],
  sheetStyle: ['classic', 'floating', 'expressive'],
  dialogStyle: ['material', 'expressive', 'compact'],
  checkboxStyle: ['square', 'circle', 'expressive'],
  progressStyle: ['thin', 'thick', 'segmented'],
  settingsGroupStyle: ['segments', 'solid'],
  segmentStyle: ['filled', 'outlined', 'expressive'],
  theme: ['system', 'light', 'dark', 'amoled', 'tinted'],
  contrast: ['soft', 'standard', 'high'],
  geometry: ['strict', 'expressive', 'soft'],
  density: ['compact', 'standard'],
  font: ['roboto', 'system', 'mono', 'custom'],
  navigation: ['standard', 'floating', 'split'],
  buttonStyle: ['morph', 'wide', 'circle', 'slider'],
  serverCardStyle: ['compact', 'expressive', 'minimal'],
  animations: ['expressive', 'minimal'],
  snackbarPosition: ['top', 'bottom'],
  chartStyle: ['bar', 'line', 'area'],
  speedUnits: ['bits', 'bytes'],
  retention: [7, 30, 90, 365, 'all'],
  contextMenu: ['longPress', 'ellipsis'],
  latencyStyle: ['number', 'bars', 'both'],
  selectionStyle: ['fill', 'outline', 'indicator'],
  nameLines: [1, 2],
  performance: ['smooth', 'balanced', 'saving', 'custom'],
  customFrameRate: [30, 60, 120],
  hapticIntensity: ['light', 'medium', 'heavy'],
  settingsLayout: ['grouped', 'cards'],
  diagnosticsLevel: ['all', 'errors'],
  profileIconShape: ['rounded', 'circle', 'arch'],
  profileGroupStyle: ['tonal', 'outlined', 'minimal'],
} as const;

const ranges = {
  radius: [0, 36],
  fontScale: [0.85, 1.25],
  spacing: [12, 24],
  buttonSize: [100, 180],
  animationSpeed: [0.5, 2],
  refreshInterval: [0, 1440],
} as const;

const flags = {
  experimentInteractiveTabs: false, experimentSpringPhysics: false, experimentUnloadScreens: false,
  experimentFastScroll: false, experimentSpatialCards: false, experimentSafeStartup: false, experimentLevitation: false,
  hideNavigationOnScroll: false,
  collapseProfilesHeader: false, jumpToSelected: false, showGroupCounts: true, profileSwipes: false,
  showSettingsIcons: true,
  haptics: true, swipeTabs: false, restoreLastTab: false, adaptive: false,
  autoConnect: false, autoReconnect: false, showFlag: true, showProtocol: true,
  showLatency: true, showProfileColor: true, pingOnLaunch: false, refreshOnLaunch: false,
};

const notifications = {
  errors: true, connectionLost: true, expiry: true, connectionSuccess: false, updateSuccess: false,
};
const motionEffects = { morph: true, transitions: true, press: true, lists: true, charts: true, palette: true };
const hapticEvents = { press: true, connect: true, disconnect: true, error: true, selection: true };

export type Preferences = {
  [K in keyof typeof choices]: (typeof choices)[K][number];
} & Record<keyof typeof ranges, number> & typeof flags & {
  seed: string;
  customFontUri?: string;
  tabDensity: Partial<Record<Tab, Density>>;
  homeOrder: HomeModule[];
  hiddenHome: Exclude<HomeModule, 'connection'>[];
  statisticsOrder: StatisticsModule[];
  hiddenStatistics: StatisticsModule[];
  collapsedStatistics: StatisticsModule[];
  notifications: typeof notifications;
  motionEffects: typeof motionEffects;
  hapticEvents: typeof hapticEvents;
  frameRate: 30 | 60 | 120;
  interval: number;
  vpn: VpnOptions;
};

export const defaultPreferences: Preferences = {
  springCharacter: 'soft',
  previewMode: 'visual', previewSelection: 'outline', settingDescriptions: 'detailed', metricPairLayout: 'separate', barLayout: 'stacked',
  navigationLabels: undefined, navigationSize: 'standard', headingStyle: 'large', timerStyle: 'text',
  profileLayout: 'list', subscriptionContainer: 'unified', subscriptionHeader: 'minimal',
  profileSwipeLeft: 'favorite', profileSwipeRight: 'information',
  switchStyle: 'material', choicePresentation: 'inline', sliderStyle: 'material', sheetStyle: 'classic',
  dialogStyle: 'material', checkboxStyle: 'square', progressStyle: 'thin', settingsGroupStyle: 'segments', segmentStyle: 'filled',
  actionButtonShape: 'capsule', interactiveChipStyle: 'expressive', surfaceStyle: 'tonal', textFieldStyle: 'filled',
  ...flags,
  theme: 'system', seed: '#8261D1', contrast: 'standard', geometry: 'expressive', radius: 24,
  density: 'standard', font: 'roboto', fontScale: 1, spacing: 16, tabDensity: {},
  navigation: 'standard', buttonStyle: 'morph', buttonSize: 136, serverCardStyle: 'compact',
  homeOrder: [...homeModules], hiddenHome: [],
  animations: 'expressive', animationSpeed: 1, motionEffects, hapticEvents, hapticIntensity: 'medium',
  snackbarPosition: 'bottom', chartStyle: 'bar', speedUnits: 'bits', retention: 30,
  statisticsOrder: [...statisticsModules], hiddenStatistics: [], collapsedStatistics: [],
  contextMenu: 'longPress', latencyStyle: 'number', selectionStyle: 'fill', nameLines: 1,
  refreshInterval: 0, performance: 'balanced', customFrameRate: 60, frameRate: 60, interval: 2000,
  notifications, settingsLayout: 'grouped', diagnosticsLevel: 'all',
  vpn: defaultVpnOptions,
  profileIconShape: 'rounded', profileGroupStyle: 'tonal',
};

const appearanceKeys = [
  'springCharacter', 'experimentInteractiveTabs', 'experimentSpringPhysics', 'experimentUnloadScreens',
  'experimentFastScroll', 'experimentSpatialCards', 'experimentSafeStartup', 'experimentLevitation',
  'previewMode', 'previewSelection', 'settingDescriptions', 'metricPairLayout', 'barLayout', 'collapsedStatistics',
  'navigationLabels', 'navigationSize', 'headingStyle', 'timerStyle', 'hideNavigationOnScroll',
  'profileLayout', 'subscriptionContainer', 'subscriptionHeader', 'profileSwipeLeft', 'profileSwipeRight',
  'collapseProfilesHeader', 'jumpToSelected', 'showGroupCounts', 'profileSwipes',
  'switchStyle', 'choicePresentation', 'sliderStyle', 'sheetStyle', 'dialogStyle', 'checkboxStyle',
  'progressStyle', 'settingsGroupStyle', 'segmentStyle', 'showSettingsIcons',
  'actionButtonShape', 'interactiveChipStyle', 'surfaceStyle', 'textFieldStyle',
  'theme', 'seed', 'contrast', 'geometry', 'radius', 'density', 'font', 'fontScale', 'spacing',
  'tabDensity', 'navigation', 'buttonStyle', 'buttonSize', 'serverCardStyle', 'homeOrder', 'hiddenHome',
  'animations', 'animationSpeed', 'motionEffects', 'haptics', 'hapticEvents', 'hapticIntensity',
  'snackbarPosition', 'chartStyle', 'speedUnits', 'statisticsOrder', 'hiddenStatistics',
  'contextMenu', 'latencyStyle', 'selectionStyle', 'nameLines', 'showFlag', 'showProtocol', 'showLatency',
  'showProfileColor', 'settingsLayout', 'swipeTabs', 'restoreLastTab', 'adaptive',
  'profileIconShape', 'profileGroupStyle',
] as const satisfies readonly (keyof Preferences)[];

export type Appearance = Pick<Preferences, (typeof appearanceKeys)[number]>;
export type Preset = { id: string; name: string; appearance: Appearance };
export type Settings = {
  networkRecoveryVersion?: number;
  version: 1;
  preferences: Preferences;
  onboardingDone: boolean;
  presets: Preset[];
  activePresetId: string | null;
};

export const initialSettings: Settings = {
  networkRecoveryVersion: 1,
  version: 1, preferences: defaultPreferences, onboardingDone: false, presets: [], activePresetId: null,
};

function record(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? value as Record<string, unknown> : {};
}

function booleans<T extends Record<string, boolean>>(input: unknown, fallback: T): T {
  const values = record(input);
  const result = { ...fallback };
  for (const key of Object.keys(fallback) as (keyof T & string)[]) {
    if (typeof values[key] === 'boolean') Object.assign(result, { [key]: values[key] });
  }
  return result;
}

function readList<T extends string>(input: unknown, allowed: readonly T[], ordered = false): T[] {
  const present = Array.isArray(input) ? [...new Set(input.filter((value): value is T => allowed.includes(value)))] : [];
  return ordered ? [...new Set([...present, ...allowed])] : present;
}

function hydrate(input: unknown, base = defaultPreferences): Preferences {
  const values = record(input);
  const result = { ...base, ...booleans(values, flagsFrom(base)) };
  for (const key of Object.keys(choices) as (keyof typeof choices)[]) {
    if (Object.hasOwn(values, key) && (choices[key] as readonly unknown[]).includes(values[key])) Object.assign(result, { [key]: values[key] });
  }
  for (const key of Object.keys(ranges) as (keyof typeof ranges)[]) {
    const value = values[key];
    const [min, max] = ranges[key];
    if (typeof value === 'number' && value >= min && value <= max) result[key] = value;
  }
  if (typeof values.seed === 'string' && /^#[\da-f]{6}$/i.test(values.seed)) result.seed = values.seed.toUpperCase();
  if (typeof values.customFontUri === 'string' && /^file:\/\//.test(values.customFontUri)) result.customFontUri = values.customFontUri;
  if (values.tabDensity !== undefined) {
    const inputDensity = record(values.tabDensity);
    result.tabDensity = {};
    for (const tab of ['home', 'profiles', 'statistics', 'settings'] as const) {
      const density = inputDensity[tab];
      if (density === 'compact' || density === 'standard') result.tabDensity[tab] = density;
    }
  }
  if (Array.isArray(values.homeOrder)) result.homeOrder = readList(values.homeOrder, homeModules, true);
  if (Array.isArray(values.hiddenHome)) result.hiddenHome = readList(values.hiddenHome, ['status', 'server']);
  if (Array.isArray(values.statisticsOrder)) result.statisticsOrder = readList(values.statisticsOrder, statisticsModules, true);
  if (Array.isArray(values.hiddenStatistics)) result.hiddenStatistics = readList(values.hiddenStatistics, statisticsModules);
  if (Array.isArray(values.collapsedStatistics)) result.collapsedStatistics = readList(values.collapsedStatistics, statisticsModules);
  result.notifications = booleans(values.notifications, base.notifications);
  result.motionEffects = booleans(values.motionEffects, base.motionEffects);
  result.hapticEvents = booleans(values.hapticEvents, base.hapticEvents);
  result.vpn = values.vpn === undefined ? base.vpn : readVpnOptions(values.vpn);
  result.frameRate = result.performance === 'custom' ? result.customFrameRate
    : { smooth: 120, balanced: 60, saving: 30 }[result.performance] as 30 | 60 | 120;
  result.interval = { 30: 5000, 60: 2000, 120: 1000 }[result.frameRate];
  return result;
}

function flagsFrom(preferences: Preferences): typeof flags {
  return Object.fromEntries(Object.keys(flags).map((key) => [key, preferences[key as keyof typeof flags]])) as typeof flags;
}

export function updatePreferences(base: Preferences, input: Partial<Preferences>): Preferences {
  return hydrate(input, base);
}

export function selectAppearance(preferences: Preferences): Appearance {
  return Object.fromEntries(appearanceKeys.map((key) => [key, preferences[key]])) as Appearance;
}

function matchesValue(value: unknown, normalized: unknown): boolean {
  if (Array.isArray(value)) {
    return Array.isArray(normalized) && new Set(value).size === value.length && value.every((item) => normalized.includes(item));
  }
  if (value !== null && typeof value === 'object') {
    const other = record(normalized);
    return Object.entries(value).every(([key, item]) => Object.hasOwn(other, key) && matchesValue(item, other[key]));
  }
  return typeof value === 'string' && typeof normalized === 'string' && value.startsWith('#')
    ? value.toUpperCase() === normalized : value === normalized;
}

function validatedAppearance(value: unknown): Appearance | null {
  const entries = Object.entries(record(value));
  if (entries.length === 0) return null;
  const normalized = selectAppearance(hydrate(value));
  return entries.every(([key, item]) => Object.hasOwn(normalized, key) && matchesValue(item, normalized[key as keyof Appearance]))
    ? normalized : null;
}

function parseJson(json: string): unknown {
  try {
    return JSON.parse(json) as unknown;
  } catch {
    return null;
  }
}

export function deserializeSettings(json: string | null): Settings {
  if (!json) return initialSettings;
  const raw = record(parseJson(json));
  if (raw.version !== 0 && raw.version !== 1) return initialSettings;
  const presets: Preset[] = [];
  if (Array.isArray(raw.presets)) {
    for (const item of raw.presets) {
      const preset = record(item);
      const appearance = validatedAppearance(preset.appearance);
      if (appearance && typeof preset.id === 'string' && typeof preset.name === 'string' && preset.name.trim()
        && !presets.some(({ id }) => id === preset.id)) {
        presets.push({ id: preset.id, name: preset.name, appearance });
      }
    }
  }
  const preferences = hydrate(raw.preferences);
  if (raw.networkRecoveryVersion !== 1) {
    preferences.pingOnLaunch = false;
    preferences.autoConnect = false;
    preferences.restoreLastTab = false;
  }
  return {
    networkRecoveryVersion: 1,
    version: 1, preferences, onboardingDone: raw.onboardingDone === true,
    presets, activePresetId: presets.find(({ id }) => id === raw.activePresetId)?.id ?? null,
  };
}

export function serializePreset(name: string, appearance: Appearance): string {
  return JSON.stringify({ format: 'kivora-preset', version: 1, name, appearance: selectAppearance(hydrate(appearance)) }, null, 2);
}

export function parsePreset(json: string): Omit<Preset, 'id'> | null {
  if (json.length > 200_000) return null;
  const raw = record(parseJson(json));
  if (raw.format !== 'kivora-preset' || raw.version !== 1 || typeof raw.name !== 'string'
    || raw.name.trim().length === 0 || raw.name.length > 80) return null;
  const appearance = validatedAppearance(raw.appearance);
  return appearance ? { name: raw.name.trim(), appearance } : null;
}

export function resetSettings(state: Settings, scope: 'appearance' | 'performance' | 'all'): Settings {
  if (scope === 'appearance') {
    return { ...state, activePresetId: null, preferences: updatePreferences(state.preferences, selectAppearance(defaultPreferences)) };
  }
  if (scope === 'performance') {
    return { ...state, preferences: updatePreferences(state.preferences, {
      performance: 'balanced', customFrameRate: 60, adaptive: false,
    }) };
  }
  return { ...state, activePresetId: null, preferences: defaultPreferences };
}
