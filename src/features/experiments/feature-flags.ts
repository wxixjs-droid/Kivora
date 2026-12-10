import type { Preferences } from '../settings/settings-state.ts';

export type RuntimeSignals = { available: boolean; lowPower: boolean; thermal: number; active: boolean; maximumFrameRate: number };
export const unavailableSignals: RuntimeSignals = { available: false, lowPower: false, thermal: 0, active: true, maximumFrameRate: 60 };

export function experimentFlags(p: Preferences, safeMode: boolean, signals: RuntimeSignals, levitating = false) {
  const enabled = !safeMode;
  const visual = enabled && signals.active && !signals.lowPower && signals.thermal < 2 && !levitating;
  return {
    adaptive: enabled && p.adaptive,
    swipeTabs: enabled && p.swipeTabs && !levitating,
    restoreLastTab: enabled && p.restoreLastTab,
    interactiveTabs: visual && p.experimentInteractiveTabs,
    springPhysics: visual && p.experimentSpringPhysics,
    unloadScreens: enabled && p.experimentUnloadScreens && !levitating,
    fastScroll: enabled && p.experimentFastScroll && !levitating,
    spatialCards: visual && p.experimentSpatialCards,
    safeStartup: p.experimentSafeStartup,
    levitation: enabled && p.experimentLevitation,
  };
}

export function runtimePreferences(p: Preferences, signals: RuntimeSignals, safeMode: boolean) {
  if (!p.adaptive || safeMode || !signals.available) return p;
  const ceiling = signals.lowPower || signals.thermal >= 2 ? 30 : signals.thermal === 1 ? 60 : signals.maximumFrameRate;
  const limit = Math.min(p.frameRate, ceiling);
  const frameRate = limit >= 120 ? 120 : limit >= 60 ? 60 : 30;
  return { ...p, frameRate, interval: { 30: 5000, 60: 2000, 120: 1000 }[frameRate] };
}
