import { requireOptionalNativeModule } from 'expo-modules-core';
import type { CoreState, CoreOperationResult, TrafficStats } from '@cloud2303/react-native-singbox';

type Subscription = { remove(): void };
type VpnModule = {
  capabilities(): Promise<{ vpn: boolean; trafficStats: boolean }>;
  start(config: string): Promise<CoreOperationResult>;
  stop(): Promise<CoreOperationResult>;
  traffic(): Promise<TrafficStats>;
  addListener(event: 'state', listener: (state: CoreState) => void): Subscription;
};
export type NativeVpnCore = {
  start(options: { config: string }): Promise<CoreOperationResult>;
  stop(): Promise<CoreOperationResult>;
  addStateListener(listener: (state: CoreState) => void): Subscription;
  traffic(): Promise<TrafficStats>;
};
let core: Promise<NativeVpnCore> | undefined;
export function loadNativeVpnCore(): Promise<NativeVpnCore> {
  return core ??= (async () => {
    const module = requireOptionalNativeModule<VpnModule>('KivoraVpn');
    if (!module || !(await module.capabilities()).vpn) throw new Error('VPN module unavailable');
    return {
      start: ({ config }: { config: string }) => module.start(config),
      stop: () => module.stop(),
      addStateListener: (listener: (state: CoreState) => void) => module.addListener('state', listener),
      traffic: () => module.traffic(),
    };
  })().catch((error: unknown) => { core = undefined; throw error; });
}
