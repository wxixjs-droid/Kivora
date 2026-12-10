import type { CoreState } from '@cloud2303/react-native-singbox';
import type { NativeVpnCore } from './native-vpn-core';
import { safeVpnError } from './vpn-errors.ts';
import { disconnected, type ConnectionAdapter, type ConnectionState } from './connection.ts';

export function createNativeSession(resolveConfig: (id: string) => Promise<string>, loadCore: () => Promise<NativeVpnCore>): ConnectionAdapter {
  let state: ConnectionState = disconnected;
  let operation = 0;
  let offline = false;
  let modulePromise: Promise<NativeVpnCore> | undefined;
  let queue = Promise.resolve();
  let ignoreStopped = false;
  let acceptStarted = false;
  const listeners = new Set<(next: ConnectionState, previous: ConnectionState) => void>();
  const emit = (next: ConnectionState) => {
    const previous = state;
    state = next;
    listeners.forEach((listener) => listener(next, previous));
  };
  const failed = (nativeCode?: string) => {
    acceptStarted = false;
    emit({ phase: 'error', profileId: state.profileId, error: 'unavailable',
      nativeCode: safeVpnError(nativeCode), endReason: 'error' });
  };
  function observe(next: CoreState) {
    if (next.status === 'Started' && acceptStarted && state.profileId && state.phase !== 'disconnecting') {
      emit({ phase: 'connected', profileId: state.profileId, startedAt: state.startedAt ?? Date.now() });
    } else if (next.status === 'Stopped' && !ignoreStopped) {
      if (next.errorCode) failed(next.errorCode);
      else emit({ ...disconnected, endReason: state.phase === 'disconnecting' ? 'manual' : 'network' });
    }
  }
  const load = () => modulePromise ??= loadCore().then((core) => {
    core.addStateListener(observe);
    return core;
  }).catch((error: unknown) => { modulePromise = undefined; throw error; });
  const end = () => {
    const id = ++operation;
    acceptStarted = false;
    if (state.phase === 'disconnected') return;
    ignoreStopped = false;
    emit({ ...state, phase: 'disconnecting' });
    void load().then((core) => id === operation ? core.stop() : undefined).then((result) => {
      if (id !== operation) return;
      if (result?.success && result.status === 'Stopped') emit({ ...disconnected, endReason: 'manual' });
      else failed(result?.errorCode);
    }).catch(() => { if (id === operation) failed(); });
  };
  return {
    getState: () => state,
    subscribe(listener) { listeners.add(listener); return () => { listeners.delete(listener); }; },
    connect(profileId) {
      if (offline || !profileId || (state.phase === 'connected' && profileId === state.profileId)) return;
      const id = ++operation;
      acceptStarted = false;
      const switching = state.phase === 'connected' || state.phase === 'reconnecting';
      ignoreStopped = true;
      emit({ phase: switching ? 'reconnecting' : 'connecting', profileId, endReason: switching ? 'switch' : undefined });
      queue = queue.catch(() => {}).then(async () => {
        if (id !== operation) return;
        try {
          const config = await resolveConfig(profileId);
          const core = await load();
          if (id !== operation) return;
          const stopped = await core.stop();
          if (id !== operation) return;
          if (!stopped.success) { ignoreStopped = false; failed(stopped.errorCode); return; }
          acceptStarted = true;
          const result = await core.start({ config });
          if (id !== operation) return;
          ignoreStopped = false;
          if (!result.success) failed(result.errorCode);
          else observe({ ...result, running: result.status === 'Started', updatedAt: Date.now() });
        } catch {
          if (id === operation) { ignoreStopped = false; failed(); }
        }
      });
    },
    disconnect: end,
    cancel: end,
    setOffline(value) {
      offline = value;
      // NEVPNConnection and the Packet Tunnel own network recovery on native.
      // An internet reachability probe cannot establish that an existing tunnel has ended.
    },
  };
}
