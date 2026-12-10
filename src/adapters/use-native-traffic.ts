import { useEffect, useState } from 'react';
import type { TrafficStats } from '@cloud2303/react-native-singbox';
import { isDemoRuntime } from './native-connection';
import { loadNativeVpnCore } from './native-vpn-core';

export function useNativeTraffic(active: boolean, session?: number) {
  const [snapshot, setStats] = useState<{ session?: number; stats: TrafficStats } | null>(null);
  useEffect(() => {
    if (isDemoRuntime || !active) return;
    let disposed = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const poll = async () => {
      try {
        const core = await loadNativeVpnCore();
        if (disposed) return;
        const next = await core.traffic();
        if (!disposed && next.available) setStats({ session, stats: next });
      } catch { /* Missing statistics must not interrupt an established tunnel. */ }
      if (!disposed) timer = setTimeout(() => { void poll(); }, 1000);
    };
    void poll();
    return () => { disposed = true; clearTimeout(timer); };
  }, [active, session]);
  return active && snapshot?.session === session ? snapshot?.stats ?? null : null;
}
