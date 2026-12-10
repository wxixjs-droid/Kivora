import { createContext, useContext, useEffect, useMemo, useState, type PropsWithChildren } from 'react';
import { nativeRuntime } from '../../adapters/native-runtime';
import { defaultPreferences, type Preferences } from '../settings/settings-state';
import { experimentFlags, unavailableSignals } from './feature-flags';

const context = createContext({ flags: experimentFlags(defaultPreferences, false, unavailableSignals), signals: unavailableSignals, safeMode: false, springCharacter: defaultPreferences.springCharacter, motionLimited: false, unloadRequested: false, retainUi: false });
export const useExperiments = () => useContext(context);

export function ExperimentProvider({ preferences: p, safeMode, ready, children }: PropsWithChildren<{ preferences: Preferences; safeMode: boolean; ready: boolean }>) {
  const [signals, setSignals] = useState(unavailableSignals);
  const watch = !safeMode && (p.adaptive || p.experimentInteractiveTabs || p.experimentSpringPhysics || p.experimentLevitation || p.experimentFastScroll);
  useEffect(() => {
    const native = nativeRuntime();
    if (!native) return;
    let active = true;
    const listener = native.addListener('runtime', (value) => { if (active) setSignals(value); });
    native.watch(watch).then((value) => { if (active) setSignals(value); }).catch(() => {});
    return () => { active = false; listener.remove(); void native.watch(false).catch(() => {}); };
  }, [watch]);
  useEffect(() => { if (ready) void nativeRuntime()?.configureRecovery(p.experimentSafeStartup).catch(() => {}); }, [p.experimentSafeStartup, ready]);
  useEffect(() => { if (ready) void nativeRuntime()?.markInteractive().catch(() => {}); }, [ready]);
  const value = useMemo(() => ({ flags: experimentFlags(p, safeMode, signals), signals, safeMode, springCharacter: p.springCharacter,
    motionLimited: watch && (signals.lowPower || signals.thermal >= 2), unloadRequested: !safeMode && p.experimentUnloadScreens,
    retainUi: !safeMode && (p.experimentUnloadScreens || p.experimentSpatialCards) }), [p, safeMode, signals, watch]);
  return <context.Provider value={value}>{children}</context.Provider>;
}
