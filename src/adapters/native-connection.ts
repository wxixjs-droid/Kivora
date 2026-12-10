import Constants from 'expo-constants';
import { Platform } from 'react-native';
import { loadNativeVpnCore } from './native-vpn-core';
import { createNativeSession } from './native-session';
import { createMockConnection, type ConnectionAdapter } from './connection';
import { buildTunnelConfig, type Outbound } from './subscription-parser';
import { defaultVpnOptions, type VpnOptions } from './vpn-options';
import { requireOptionalNativeModule } from 'expo-modules-core';

export const isDemoRuntime = Platform.OS === 'web' || Constants.executionEnvironment === 'storeClient';

export function createConnection(resolveConfig: (id: string) => Promise<Outbound>, getOptions: () => VpnOptions = () => defaultVpnOptions): ConnectionAdapter {
  if (isDemoRuntime) return createMockConnection({ confirm: (id) => id.startsWith('demo-') });
  return createNativeSession(async (id) => buildTunnelConfig(await resolveConfig(id), getOptions()), loadNativeVpnCore);
}

export async function measureLatency(host: string, port: number, timeout: number) {
  if (isDemoRuntime) return null;
  if (!Number.isInteger(port) || port < 1 || port > 65535 || !host.trim()) return null;
  const module = requireOptionalNativeModule<{ measureTcp(host: string, port: number, timeout: number): Promise<number> }>('KivoraNetwork');
  if (!module) return null;
  const value = await module.measureTcp(host, port, timeout);
  return Number.isFinite(value) && value >= 0 ? Math.round(value) : null;
}

export function cancelLatencyChecks() {
  if (isDemoRuntime) return;
  const module = requireOptionalNativeModule<{ cancelTcp(): Promise<void> }>('KivoraNetwork');
  void module?.cancelTcp().catch(() => {});
}
