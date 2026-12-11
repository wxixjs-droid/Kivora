import { deepEqual, equal, ok, throws } from 'node:assert/strict';
import { test } from 'node:test';
import { buildTunnelConfig, parseSubscription, subscriptionUrl } from './subscription-parser.ts';

const link = 'vless://00000000-0000-4000-8000-000000000001@edge.example:443?security=reality&sni=front.example&pbk=SYNTHETIC_PUBLIC_KEY&sid=aabb&fp=chrome&flow=xtls-rprx-vision#Example';

test('Happ add wrapper accepts both raw and encoded subscription URLs', () => {
  equal(subscriptionUrl('happ://add/https://provider.example/sub'), 'https://provider.example/sub');
  equal(subscriptionUrl('happ://add/https%3A%2F%2Fprovider.example%2Fsub'), 'https://provider.example/sub');
  throws(() => subscriptionUrl('happ://crypt5/SYNTHETIC'), /HTTPS/);
});

test('base64 subscriptions preserve VLESS Reality configuration', () => {
  const [item] = parseSubscription(btoa(link));
  equal(item.protocol, 'VLESS');
  equal(item.outbound.flow, 'xtls-rprx-vision');
  deepEqual(item.outbound.tls, {
    enabled: true, server_name: 'front.example', reality: { enabled: true, public_key: 'SYNTHETIC_PUBLIC_KEY', short_id: 'aabb' },
    utls: { enabled: true, fingerprint: 'chrome' },
  });
  const config = JSON.parse(buildTunnelConfig(item.outbound));
  equal(config.route.final, 'proxy');
  equal(config.outbounds[0].uuid, '00000000-0000-4000-8000-000000000001');
  ok(config.dns.servers.some((server: { tag: string }) => server.tag === config.route.default_domain_resolver.server));
  equal(config.log.disabled, true);
});

test('invalid partial subscription fails instead of deleting the rejected servers on refresh', () => {
  throws(() => parseSubscription(link + '\nnot-a-server'));
  throws(() => parseSubscription(''));
  throws(() => parseSubscription('<html>unavailable</html>'));
});

test('a provider subscription with more than 300 servers imports completely', () => {
  const text = Array.from({ length: 616 }, (_, index) => link.replace('#Example', '#Server-' + index)).join('\n');
  equal(parseSubscription(btoa(text)).length, 616);
  equal(subscriptionUrl('"[https://provider.example/sub](https://provider.example/sub)"'), 'https://provider.example/sub');
});

test('VPN routing and tunnel options are applied to the generated configuration', async () => {
  const { defaultVpnOptions } = await import('./vpn-options.ts');
  const config = JSON.parse(buildTunnelConfig(parseSubscription(link)[0].outbound, {
    ...defaultVpnOptions, mtu: 1360, stack: 'mixed', ipv6: true, bypassPrivate: true,
    bypassDomains: 'example.com\nsecond.example', dnsServer: '9.9.9.9',
  }));
  equal(config.inbounds[0].mtu, 1360);
  equal(config.inbounds[0].address.length, 2);
  equal(config.dns.servers[1].server, '9.9.9.9');
  ok(config.route.rules.some((rule: { ip_is_private?: boolean }) => rule.ip_is_private));
  deepEqual(config.route.rules.at(-1).domain_suffix, ['example.com', 'second.example']);
});

test('RAW Reality and gRPC VMess preserve transport parameters', () => {
  const [raw] = parseSubscription(link.replace('?security=', '?type=raw&security='));
  equal(raw.outbound.transport, undefined);
  ok(raw.outbound.tls);
  const [vmess] = parseSubscription('vmess://' + btoa(JSON.stringify({ add: 'edge.example', port: '443', id: '00000000-0000-4000-8000-000000000001', net: 'grpc', path: 'service', tls: 'tls', alpn: 'h2', fp: 'chrome' })));
  deepEqual(vmess.outbound.transport, { type: 'grpc', service_name: 'service' });
  deepEqual((vmess.outbound.tls as Record<string, unknown>).alpn, ['h2']);
});

test('HTTPUpgrade stores host in the sing-box host field', () => {
  const [upgrade] = parseSubscription(link.replace('&flow=xtls-rprx-vision', '').replace('#Example', '&type=httpupgrade&host=front.example&path=%2Fedge#Example'));
  deepEqual(upgrade.outbound.transport, { type: 'httpupgrade', path: '/edge', host: 'front.example' });
});

test('unsupported JSON servers cannot silently delete existing profiles during refresh', () => {
  const valid = parseSubscription(link)[0].outbound;
  throws(() => parseSubscription(JSON.stringify({ outbounds: [valid, { type: 'any-unknown-proxy', server: 'edge.example', server_port: 443 }] })), /неподдерживаемый/);
  throws(() => parseSubscription(JSON.stringify({ outbounds: [{ ...valid, detour: 'other-proxy' }] })), /Цепочка/);
  throws(() => parseSubscription(JSON.stringify({ outbounds: [{ protocol: 'vless', settings: {} }] })), /Xray/);
});

test('invalid JSON never exposes source excerpts or credentials in its error', () => {
  const secret = 'SYNTHETIC_PRIVATE_PASSWORD';
  try { parseSubscription('{"password":"' + secret + '" broken'); }
  catch (error) { ok(error instanceof Error); equal(error.message.includes(secret), false); }
  throws(() => parseSubscription(JSON.stringify({ outbounds: [{ type: 'tuic', server: 'edge.example', server_port: 443, uuid: 'invalid', password: 'synthetic' }] })), /UUID/);
});
