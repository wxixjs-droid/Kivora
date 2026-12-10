import { requireOptionalNativeModule } from 'expo-modules-core';
import { Platform } from 'react-native';
import type { RuntimeSignals } from '../features/experiments/feature-flags';

type RuntimeModule = {
  beginLaunch(): Promise<{ offerRecovery: boolean }>;
  configureRecovery(enabled: boolean): Promise<void>;
  markInteractive(): Promise<void>;
  watch(enabled: boolean): Promise<RuntimeSignals>;
  addListener(name: 'runtime', listener: (event: RuntimeSignals) => void): { remove(): void };
};
let instance: RuntimeModule | null | undefined;
export function nativeRuntime() {
  if (instance === undefined) instance = Platform.OS === 'ios' ? requireOptionalNativeModule<RuntimeModule>('KivoraRuntime') : null;
  return instance;
}
