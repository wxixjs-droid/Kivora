import { equal, deepEqual } from 'node:assert/strict';
import { test } from 'node:test';
import type { CoreState, CoreOperationResult } from '@cloud2303/react-native-singbox';
import type { NativeVpnCore } from './native-vpn-core';
import { createNativeSession } from './native-session.ts';
import { supportsTcpProbe } from './tcp-probe.ts';
import { safeVpnError } from './vpn-errors.ts';
import { readVpnOptions } from './vpn-options.ts';

const result = (status: CoreOperationResult['status'], errorCode = ''): CoreOperationResult =>
  ({ status, success: !errorCode, errorCode, errorMessage: '' });
const settle = () => new Promise<void>((resolve) => setImmediate(resolve));
function fixture() {
  let observe: (state: CoreState) => void = () => {};
  const calls: string[] = [];
  const core: NativeVpnCore = {
    start: async ({ config }) => { calls.push(`start:${config}`); return result('Started'); },
    stop: async () => { calls.push('stop'); return result('Stopped'); },
    addStateListener: (listener) => { observe = listener; return { remove() {} }; },
    traffic: async () => { throw new Error('unused'); },
  };
  return { core, calls, emit: (status: CoreState['status']) => observe({ ...result(status), running: status === 'Started', updatedAt: 1 }) };
}

test('a permission failure stays an error and retry starts a fresh attempt', async () => {
  const f = fixture();
  let attempts = 0;
  f.core.start = async () => ++attempts === 1 ? result('Stopped', 'VPN_PERMISSION_DENIED') : result('Started');
  const adapter = createNativeSession(async () => '{}', async () => f.core);
  adapter.connect('one');
  await settle();
  equal(adapter.getState().phase, 'error');
  equal(adapter.getState().nativeCode, 'VPN_PERMISSION_DENIED');
  f.emit('Started');
  equal(adapter.getState().phase, 'error');
  adapter.connect('one');
  await settle();
  equal(adapter.getState().phase, 'connected');
});

test('cancel during authorization ignores the old success and stale native events', async () => {
  const f = fixture();
  let authorize: (value: CoreOperationResult) => void = () => {};
  f.core.start = () => new Promise((resolve) => { authorize = resolve; });
  const adapter = createNativeSession(async () => '{}', async () => f.core);
  adapter.connect('one');
  await settle();
  adapter.cancel();
  await settle();
  authorize(result('Started'));
  f.emit('Started');
  await settle();
  equal(adapter.getState().phase, 'disconnected');
});

test('changing selection while configuration is loading never starts the old profile', async () => {
  const f = fixture();
  let finish: (value: string) => void = () => {};
  const adapter = createNativeSession((id) => id === 'one'
    ? new Promise((resolve) => { finish = resolve; }) : Promise.resolve('two'), async () => f.core);
  adapter.connect('one');
  await settle();
  adapter.connect('two');
  finish('one');
  await settle();
  deepEqual(f.calls, ['stop', 'start:two']);
  equal(adapter.getState().profileId, 'two');
});

test('a missing module can recover on the next attempt without an unhandled rejection', async () => {
  const f = fixture();
  let loads = 0;
  const adapter = createNativeSession(async () => '{}', async () => {
    if (++loads === 1) throw new Error('not available');
    return f.core;
  });
  adapter.connect('one');
  await settle();
  equal(adapter.getState().phase, 'error');
  adapter.connect('one');
  await settle();
  equal(adapter.getState().phase, 'connected');
});

test('TCP checks exclude UDP protocols and migrate unsafe parallelism', () => {
  for (const protocol of ['Hysteria', 'Hysteria 2', 'TUIC', 'WireGuard']) equal(supportsTcpProbe(protocol), false);
  for (const protocol of ['VLESS', 'VMess', 'Trojan', 'SOCKS5', 'Shadowsocks']) equal(supportsTcpProbe(protocol), true);
  equal(readVpnOptions({ pingConcurrency: 8, mtu: 1350 }).pingConcurrency, 2);
  equal(readVpnOptions({ pingConcurrency: 1, mtu: 1350 }).mtu, 1350);
  equal(readVpnOptions({ pingConcurrency: 1 }).pingConcurrency, 1);
  equal(safeVpnError('untrusted secret from native error'), undefined);
  equal(safeVpnError('__proto__'), undefined);
});
