import { deepEqual, equal, throws } from 'node:assert/strict';
import { test } from 'node:test';
import { parseSubscription, buildTunnelConfig } from './subscription-parser.ts';
const uuid = '00000000-0000-4000-8000-000000000001';
const key = 'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA';
const proxy = { protocol: 'vless', tag: '🇩🇪 Example', settings: { vnext: [{ address: 'edge.example', port: 443,
  users: [{ id: uuid, encryption: 'none', flow: 'xtls-rprx-vision' }] }] },
streamSettings: { network: 'raw', security: 'reality', realitySettings: { serverName: 'front.example', publicKey: key, shortId: 'aabb', fingerprint: 'chrome' } } };

test('Xray Reality JSON imports a real sing-box outbound and preserves identity/security', () => {
  const [server] = parseSubscription(JSON.stringify({ outbounds: [proxy, { protocol: 'freedom', tag: 'direct' }] }));
  equal(server.name, proxy.tag);
  equal(server.outbound.uuid, uuid);
  equal(server.outbound.flow, 'xtls-rprx-vision');
  deepEqual((server.outbound.tls as Record<string, unknown>).reality, { enabled: true, public_key: key, short_id: 'aabb' });
  equal(JSON.parse(buildTunnelConfig(server.outbound)).outbounds[0].type, 'vless');
});

test('Xray config arrays and gRPC TLS preserve all user endpoints', () => {
  const grpc = { ...proxy, settings: { vnext: [{ address: 'edge.example', port: 443, users: [{ id: uuid }] }] },
    streamSettings: { network: 'grpc', security: 'tls', grpcSettings: { serviceName: 'edge' }, tlsSettings: { serverName: 'front.example', alpn: ['h2'] } } };
  const servers = parseSubscription(JSON.stringify([{ outbounds: [proxy] }, { outbounds: [grpc] }]));
  equal(servers.length, 2);
  deepEqual(servers[1].outbound.transport, { type: 'grpc', service_name: 'edge' });
  deepEqual((servers[1].outbound.tls as Record<string, unknown>).alpn, ['h2']);
});

test('Xray XHTTP and proxy chains are rejected instead of becoming plain TCP', () => {
  throws(() => parseSubscription(JSON.stringify({ outbounds: [{ ...proxy, streamSettings: { network: 'xhttp' } }] })), /XHTTP/);
  throws(() => parseSubscription(JSON.stringify({ outbounds: [{ ...proxy, proxySettings: { tag: 'upstream' } }] })), /Цепочка/);
});

test('current flat Xray settings import alongside legacy vnext', () => {
  const flat = { ...proxy, settings: { address: 'edge.example', port: 443, id: uuid, encryption: 'none', flow: 'xtls-rprx-vision' } };
  equal(parseSubscription(JSON.stringify({ outbounds: [flat] }))[0].outbound.uuid, uuid);
  const trojan = { protocol: 'trojan', settings: { address: 'edge.example', port: 443, password: 'synthetic' }, streamSettings: { network: 'grpc', security: 'tls', grpcSettings: { serviceName: 'edge' } } };
  equal(parseSubscription(JSON.stringify({ outbounds: [trojan] }))[0].outbound.password, 'synthetic');
});
