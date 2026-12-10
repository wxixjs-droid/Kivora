export type ConnectionPhase = 'disconnected' | 'connecting' | 'connected' | 'reconnecting' | 'disconnecting' | 'error';
export type EndReason = 'manual' | 'switch' | 'network' | 'error';

export type ConnectionState = {
  phase: ConnectionPhase;
  profileId: string | null;
  startedAt?: number;
  error?: 'offline' | 'unavailable';
  nativeCode?: import('./vpn-errors').VpnErrorCode;
  endReason?: EndReason;
};

export const disconnected: ConnectionState = { phase: 'disconnected', profileId: null };

export type ConnectionAdapter = {
  getState(): ConnectionState;
  subscribe(listener: (state: ConnectionState, previous: ConnectionState) => void): () => void;
  connect(profileId: string): void;
  disconnect(immediate?: boolean): void;
  cancel(): void;
  setOffline(offline: boolean): void;
};

type Schedule = (callback: () => void, delay: number) => () => void;
const schedule: Schedule = (callback, delay) => {
  const timer = setTimeout(callback, delay);
  return () => clearTimeout(timer);
};

export function createMockConnection(
  options: { schedule?: Schedule; now?: () => number; confirm?: (profileId: string) => boolean } = {},
): ConnectionAdapter {
  const run = options.schedule ?? schedule;
  const now = options.now ?? Date.now;
  const confirm = options.confirm ?? (() => true);
  let state = disconnected;
  let offline = false;
  let operation = 0;
  let stop = () => {};
  const listeners = new Set<(value: ConnectionState, previous: ConnectionState) => void>();

  function publish(value: ConnectionState) {
    const previous = state;
    state = value;
    listeners.forEach((listener) => listener(state, previous));
  }

  function invalidate() {
    stop();
    stop = () => {};
    operation += 1;
    return operation;
  }

  return {
    getState: () => state,
    subscribe(listener) {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
    connect(profileId) {
      if (offline || !profileId || (state.profileId === profileId && state.phase === 'connected')) return;
      const reconnect = state.phase === 'connected' || state.phase === 'reconnecting';
      const id = invalidate();
      publish({ phase: reconnect ? 'reconnecting' : 'connecting', profileId, endReason: reconnect ? 'switch' : undefined });
      stop = run(() => {
        if (operation !== id) return;
        publish(confirm(profileId)
          ? { phase: 'connected', profileId, startedAt: now() }
          : { phase: 'error', profileId, error: 'unavailable', endReason: 'error' });
      }, reconnect ? 860 : 700);
    },
    disconnect(immediate = false) {
      if (state.phase === 'disconnected') return;
      const id = invalidate();
      if (immediate || state.phase === 'error') {
        publish({ ...disconnected, endReason: 'manual' });
        return;
      }
      publish({ ...state, phase: 'disconnecting' });
      stop = run(() => {
        if (operation === id) publish({ ...disconnected, endReason: 'manual' });
      }, 420);
    },
    cancel() {
      if (state.phase !== 'connecting' && state.phase !== 'reconnecting') return;
      invalidate();
      publish(disconnected);
    },
    setOffline(next) {
      if (next === offline) return;
      offline = next;
      if (!offline || state.phase === 'disconnected' || state.phase === 'error') return;
      invalidate();
      if (state.phase === 'connecting' || state.phase === 'reconnecting') {
        publish({ phase: 'error', profileId: state.profileId, error: 'offline', endReason: 'network' });
      } else {
        publish({ ...disconnected, endReason: state.phase === 'disconnecting' ? 'manual' : 'network' });
      }
    },
  };
}

export function sliderCommand(translation: number, travel: number, connected: boolean) {
  if (travel <= 0 || Math.abs(translation) < Math.max(28, travel * 0.62)) return null;
  if (!connected && translation > 0) return 'connect';
  if (connected && translation < 0) return 'disconnect';
  return null;
}
