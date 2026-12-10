import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type PropsWithChildren } from 'react';
import { AppState, Platform, useWindowDimensions } from 'react-native';
import { cancelAnimation, useSharedValue, type SharedValue } from 'react-native-reanimated';
import { tabs, type Tab } from '../../domain/tabs';
import { useMotion } from '../../design/motion';
import { useExperiments } from './experiment-context';

type Preview = { from: Tab; to: Tab; direction: -1 | 1 };
type Transition = { preview: Preview | null; progress: SharedValue<number>; width: number; enabled: boolean; settling: boolean;
  begin: (direction: -1 | 1) => void; settle: () => void; finish: (commit: boolean) => void; request: (tab: Tab) => void };
const context = createContext<Transition | null>(null);
export function useTabTransition() {
  const value = useContext(context);
  if (!value) throw new Error('Missing tab transition provider');
  return value;
}

export function InteractiveTabsProvider({ tab, onChange, children }: PropsWithChildren<{ tab: Tab; onChange: (tab: Tab) => void }>) {
  const { flags } = useExperiments();
  const { enabled: motion } = useMotion('transitions');
  const dimensions = useWindowDimensions();
  const width = Math.min(dimensions.width, Platform.OS === 'web' ? 520 : dimensions.width);
  const enabled = flags.interactiveTabs && motion;
  const progress = useSharedValue(0);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [settling, setSettling] = useState(false);
  const pending = useRef<Preview | null>(null);
  const reset = useCallback(() => {
    cancelAnimation(progress); progress.set(0); pending.current = null; setPreview(null); setSettling(false);
  }, [progress]);
  const begin = useCallback((direction: -1 | 1) => {
    const to = tabs[tabs.indexOf(tab) + direction];
    if (!enabled || !to || pending.current) return;
    const value = { from: tab, to, direction };
    pending.current = value; setPreview(value);
  }, [enabled, tab]);
  const settle = useCallback(() => setSettling(true), []);
  const finish = useCallback((commit: boolean) => {
    const value = pending.current;
    if (commit && value) onChange(value.to);
    else reset();
  }, [onChange, reset]);
  const request = useCallback((next: Tab) => { if (!pending.current) onChange(next); }, [onChange]);
  useLayoutEffect(() => {
    // Reset progress in the same commit that makes the destination the active route.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    reset();
  }, [tab, reset]);
  useEffect(() => {
    if (!enabled) queueMicrotask(reset);
  }, [enabled, reset]);
  useEffect(() => {
    const listener = AppState.addEventListener('change', (state) => { if (state !== 'active') reset(); });
    return () => { listener.remove(); cancelAnimation(progress); };
  }, [progress, reset]);
  useEffect(() => { queueMicrotask(reset); }, [width, reset]);
  const value = useMemo(() => ({ preview, progress, width, enabled, settling, begin, settle, finish, request }), [preview, progress, width, enabled, settling, begin, settle, finish, request]);
  return <context.Provider value={value}>{children}</context.Provider>;
}
