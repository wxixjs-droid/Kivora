import { deepEqual, equal, throws } from 'node:assert/strict';
import { test } from 'node:test';
import { completeManualConfig, emptyTransportFields } from './manual-config.ts';
const base = { type: 'vless', server: 'edge.example', server_port: 443,
  uuid: '00000000-0000-4000-8000-000000000001', tls: { enabled: true } };

test('manual gRPC and HTTPUpgrade preserve host, service, path and TLS options', () => {
  const fields = { ...emptyTransportFields, host: 'front.example', path: '/edge', serviceName: 'service', alpn: 'h2, http/1.1', fingerprint: 'chrome' };
  const grpc = JSON.parse(completeManualConfig(base, 'grpc', fields)).outbounds[0];
  deepEqual(grpc.transport, { type: 'grpc', service_name: 'service' });
  deepEqual(grpc.tls.alpn, ['h2', 'http/1.1']);
  const upgrade = JSON.parse(completeManualConfig(base, 'httpupgrade', fields)).outbounds[0];
  deepEqual(upgrade.transport, { type: 'httpupgrade', path: '/edge', host: 'front.example' });
});

test('manual Vision rejects incompatible protocols/transports; Hysteria2 keeps obfuscation', () => {
  throws(() => completeManualConfig(base, 'grpc', { ...emptyTransportFields, flow: 'xtls-rprx-vision' }), /Vision/);
  const hy2 = JSON.parse(completeManualConfig({ type: 'hysteria2', server: 'edge.example', server_port: 443, password: 'synthetic', tls: { enabled: true } }, '', { ...emptyTransportFields, obfsPassword: 'synthetic-obfs' })).outbounds[0];
  equal(hy2.obfs.type, 'salamander');
  throws(() => completeManualConfig(hy2, 'ws', emptyTransportFields));
});
