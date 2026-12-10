import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type PropsWithChildren } from 'react';
import { AppState } from 'react-native';
import type { Tab } from '../domain/tabs';
import { useExperiments } from '../features/experiments/experiment-context';
import { isFastScroll, type ScrollSample } from '../features/experiments/scroll-policy';

const context = createContext({ hidden: false, fast: false, report: (_tab: Tab, _y: number) => {} });
export const useScrollNavigation = () => useContext(context);

export function ScrollNavigationProvider({ tab, enabled, children }: PropsWithChildren<{ tab: Tab; enabled: boolean }>) {
  const [hiddenByTab, setHidden] = useState<Partial<Record<Tab, boolean>>>({});
  const { flags } = useExperiments();
  const [fast, setFast] = useState(false);
  const fastRef = useRef(false);
  const samples = useRef<Partial<Record<Tab, ScrollSample>>>({});
  const stopTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const reset = useCallback(() => {
    if (stopTimer.current) clearTimeout(stopTimer.current);
    stopTimer.current = null;
    fastRef.current = false; setFast(false);
  }, []);
  useEffect(() => {
    let active = true;
    samples.current = {};
    queueMicrotask(() => { if (active) reset(); });
    const listener = flags.fastScroll ? AppState.addEventListener('change', (state) => { if (state !== 'active') reset(); }) : null;
    return () => { active = false; if (stopTimer.current) clearTimeout(stopTimer.current); listener?.remove(); };
  }, [flags.fastScroll, reset, tab]);
  const previous = useRef<Partial<Record<Tab, number>>>({});
  const report = useCallback((source: Tab, y: number) => {
    if (source !== tab || !Number.isFinite(y)) return;
    if (flags.fastScroll) {
      const current = { y, time: Date.now() };
      if (isFastScroll(samples.current[source], current)) { fastRef.current = true; setFast(true); }
      samples.current[source] = current;
      if (fastRef.current) {
        if (stopTimer.current) clearTimeout(stopTimer.current);
        stopTimer.current = setTimeout(reset, 180);
      }
    }
    if (!enabled || source === 'home') return;
    const last = previous.current[source] ?? 0;
    if (y > 8 && Math.abs(y - last) < 12) return;
    previous.current[source] = Math.max(0, y);
    const hide = y > 24 && y > last;
    setHidden((value) => value[source] === hide ? value : { ...value, [source]: hide });
  }, [enabled, flags.fastScroll, reset, tab]);
  const value = useMemo(() => ({ hidden: enabled && tab !== 'home' && hiddenByTab[tab] === true, fast, report }), [enabled, fast, hiddenByTab, report, tab]);
  return <context.Provider value={value}>{children}</context.Provider>;
}
