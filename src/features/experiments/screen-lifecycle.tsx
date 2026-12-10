import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type Dispatch, type PropsWithChildren, type SetStateAction } from 'react';
import { AppState } from 'react-native';
import { useExperiments } from './experiment-context';

type Lifecycle = { active: boolean; transition: boolean; cache: Map<string, unknown> | null; busy: number; register: () => () => void };
const context = createContext<Lifecycle>({ active: true, transition: false, cache: null, busy: 0, register: () => () => {} });
export const useScreenLifecycle = () => useContext(context);

export function ScreenLifecycleProvider({ active, transition, children }: PropsWithChildren<{ active: boolean; transition: boolean }>) {
  const [cache] = useState(() => new Map<string, unknown>());
  const [busy, setBusy] = useState(0);
  const register = useCallback(() => {
    let ended = false;
    setBusy((value) => value + 1);
    return () => { if (!ended) { ended = true; setBusy((value) => Math.max(0, value - 1)); } };
  }, []);
  const value = useMemo(() => ({ active, transition, cache, busy, register }), [active, transition, cache, busy, register]);
  return <context.Provider value={value}>{children}</context.Provider>;
}

export function useScreenInteraction(active: boolean) {
  const { register } = useScreenLifecycle();
  const { unloadRequested } = useExperiments();
  useEffect(() => { if (active && unloadRequested) return register(); }, [active, register, unloadRequested]);
}

/** Use only at gesture activation/finalization, never for frame-by-frame updates. */
export function useGestureRetention() {
  const { register } = useScreenLifecycle();
  const { unloadRequested } = useExperiments();
  const release = useRef<(() => void) | null>(null);
  const track = useCallback((active: boolean) => {
    if (active && !release.current) release.current = register();
    if (!active && release.current) { release.current(); release.current = null; }
  }, [register]);
  useEffect(() => () => { release.current?.(); release.current = null; }, [unloadRequested]);
  return { track, enabled: unloadRequested };
}

export function useRetainedState<T>(key: string, initial: T | (() => T)): [T, Dispatch<SetStateAction<T>>] {
  const { cache } = useScreenLifecycle();
  const { retainUi } = useExperiments();
  const [value, setValue] = useState<T>(() => cache?.has(key) ? cache.get(key) as T : typeof initial === 'function' ? (initial as () => T)() : initial);
  const update = useCallback<Dispatch<SetStateAction<T>>>((input) => setValue((previous) => {
    const next = typeof input === 'function' ? (input as (value: T) => T)(previous) : input;
    if (retainUi) cache?.set(key, next);
    return next;
  }), [cache, key, retainUi]);
  useEffect(() => { if (retainUi) cache?.set(key, value); else cache?.delete(key); }, [cache, key, retainUi, value]);
  return [value, update];
}

export function UnloadableContent({ children }: PropsWithChildren) {
  const { active, transition, busy } = useScreenLifecycle();
  const { flags, unloadRequested } = useExperiments();
  const [detached, setDetached] = useState(() => unloadRequested && !active);
  const [foreground, setForeground] = useState(AppState.currentState !== 'background');
  useEffect(() => {
    if (!unloadRequested) return;
    const listener = AppState.addEventListener('change', (value) => setForeground(value === 'active'));
    return () => listener.remove();
  }, [unloadRequested]);
  useEffect(() => {
    let disposed = false;
    if (active || !unloadRequested) {
      queueMicrotask(() => { if (!disposed) setDetached(false); });
      return () => { disposed = true; };
    }
    if (!flags.unloadScreens || transition || busy > 0 || !foreground) return;
    const timer = setTimeout(() => setDetached(true), 30000);
    return () => { disposed = true; clearTimeout(timer); };
  }, [active, busy, flags.unloadScreens, foreground, transition, unloadRequested]);
  return active || !unloadRequested || !detached ? children : null;
}
