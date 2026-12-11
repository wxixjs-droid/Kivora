// Validate synthetic fixtures against an explicitly supplied sing-box binary.
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { spawnSync } from 'node:child_process';
import { buildTunnelConfig, parseSubscription } from '../src/adapters/subscription-parser.ts';
const binary = process.argv[2];
if (!binary) throw new Error('Pass the sing-box 1.14.0 executable path');
const uuid = '00000000-0000-4000-8000-000000000001';
const key = 'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA';
const fixtures = {
  xrayReality: JSON.stringify({ outbounds: [{ protocol: 'vless', settings: { vnext: [{ address: 'edge.example', port: 443, users: [{ id: uuid, encryption: 'none', flow: 'xtls-rprx-vision' }] }] }, streamSettings: { network: 'raw', security: 'reality', realitySettings: { serverName: 'front.example', publicKey: key, shortId: 'aabb' } } }] }),
  reality: `vless://${uuid}@edge.example:443?security=reality&sni=front.example&pbk=${key}&type=raw&flow=xtls-rprx-vision`,
  grpc: `vless://${uuid}@edge.example:443?security=tls&sni=front.example&type=grpc&serviceName=edge&alpn=h2`,
  websocket: `trojan://synthetic@edge.example:443?sni=front.example&type=ws&host=front.example&path=%2Fedge`,
  upgrade: `vless://${uuid}@edge.example:443?security=tls&type=httpupgrade&host=front.example&path=%2Fedge`,
  vmess: 'vmess://' + btoa(JSON.stringify({ add: 'edge.example', port: '443', id: uuid, net: 'grpc', path: 'edge', tls: 'tls', alpn: 'h2' })),
  shadowsocks: 'ss://' + btoa('chacha20-ietf-poly1305:synthetic') + '@edge.example:443',
  hysteria2: 'hy2://synthetic@edge.example:443?sni=front.example&obfs=salamander&obfs-password=synthetic',
  tuic: `tuic://${uuid}:synthetic@edge.example:443?sni=front.example&alpn=h3`,
  socks: 'socks5://edge.example:1080',
};
const directory = resolve('artifacts/core-check/configs');
mkdirSync(directory, { recursive: true });
let failures = 0;
for (const [name, link] of Object.entries(fixtures)) {
  const path = resolve(directory, name + '.json');
  writeFileSync(path, buildTunnelConfig(parseSubscription(link)[0].outbound));
  const result = spawnSync(binary, ['check', '-c', path], { encoding: 'utf8' });
  console.log(name + ': ' + (result.status === 0 ? 'PASS' : 'FAIL'));
  if (result.status !== 0) { failures++; console.error(result.stderr || result.error); }
}
process.exitCode = failures ? 1 : 0;
