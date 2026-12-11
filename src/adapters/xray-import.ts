import type { Outbound } from './subscription-parser.ts';
import { SubscriptionError } from './subscription-error.ts';

// External Xray schema; required fields are validated after translation.
type Fields = Record<string, any>;
export function convertXrayOutbound(raw: Fields): Outbound[] {
  if (['freedom', 'blackhole', 'dns'].includes(raw.protocol)) return [];
  if (!['vless', 'vmess', 'trojan', 'shadowsocks', 'socks'].includes(raw.protocol)) {
    throw new SubscriptionError('Этот протокол Xray пока не поддерживается встроенным ядром');
  }
  if (raw.proxySettings || raw.streamSettings?.sockopt?.dialerProxy) {
    throw new SubscriptionError('Цепочка Xray требует связанной конфигурации и пока не поддерживается');
  }
  const stream: Fields = raw.streamSettings ?? {};
  const network = stream.network ?? 'tcp';
  let transport: Fields | undefined;
  if (['tcp', 'raw'].includes(network)) {
    if ((stream.tcpSettings ?? stream.rawSettings)?.header?.type && (stream.tcpSettings ?? stream.rawSettings).header.type !== 'none') {
      throw new SubscriptionError('Маскировка заголовка TCP Xray пока не поддерживается');
    }
  } else if (network === 'grpc') {
    transport = { type: 'grpc', service_name: stream.grpcSettings?.serviceName ?? '' };
  } else if (network === 'ws') {
    const ws = stream.wsSettings ?? {};
    transport = { type: 'ws', path: ws.path || '/', ...(ws.headers ? { headers: ws.headers } : {}) };
  } else if (network === 'httpupgrade') {
    const upgrade = stream.httpupgradeSettings ?? {};
    transport = { type: 'httpupgrade', path: upgrade.path || '/', ...(upgrade.host ? { host: upgrade.host } : {}) };
  } else if (network === 'http' || network === 'h2') {
    const http = stream.httpSettings ?? {};
    transport = { type: 'http', host: Array.isArray(http.host) ? http.host : http.host ? [http.host] : [], path: http.path || '/' };
  } else {
    throw new SubscriptionError('Транспорт Xray не поддерживается встроенным ядром. XHTTP требует отдельной интеграции.');
  }
  let tls: Fields | undefined;
  if (stream.security === 'tls' || stream.security === 'reality') {
    const options = stream.security === 'reality' ? stream.realitySettings ?? {} : stream.tlsSettings ?? {};
    tls = { enabled: true, ...(options.serverName ? { server_name: options.serverName } : {}),
      ...(Array.isArray(options.alpn) ? { alpn: options.alpn } : {}),
      ...(options.fingerprint ? { utls: { enabled: true, fingerprint: options.fingerprint } } : {}) };
    if (stream.security === 'reality') {
      if (!options.publicKey) throw new SubscriptionError('В конфигурации Reality отсутствует публичный ключ');
      tls.reality = { enabled: true, public_key: options.publicKey, short_id: options.shortId ?? '' };
      tls.utls = { enabled: true, fingerprint: options.fingerprint || 'chrome' };
    }
  } else if (stream.security && stream.security !== 'none') {
    throw new SubscriptionError('Защита транспорта Xray не поддерживается');
  }
  const vnext = raw.protocol === 'vless' || raw.protocol === 'vmess';
  const flat = raw.settings?.address ? raw.settings : undefined;
  const endpoints = flat ? [flat] : vnext ? raw.settings?.vnext : raw.settings?.servers;
  if (!Array.isArray(endpoints) || !endpoints.length) throw new SubscriptionError('В конфигурации Xray отсутствует сервер');
  const result: Outbound[] = [];
  for (const endpoint of endpoints) {
    const users = vnext ? flat ? [flat] : endpoint.users : raw.protocol === 'socks' ? endpoint.users?.length ? endpoint.users : [{}] : [endpoint];
    if (!Array.isArray(users) || !users.length) throw new SubscriptionError('В конфигурации Xray отсутствуют учётные данные');
    for (const user of users) {
      const outbound: Outbound = { type: raw.protocol, tag: raw.tag, server: endpoint.address, server_port: endpoint.port,
        ...(tls ? { tls } : {}), ...(transport ? { transport } : {}) };
      if (vnext) {
        outbound.uuid = user.id;
        if (raw.protocol === 'vless') {
          if (user.encryption && user.encryption !== 'none') throw new SubscriptionError('Шифрование VLESS Xray не поддерживается этим ядром');
          if (user.flow) outbound.flow = user.flow;
        } else { outbound.security = user.security || 'auto'; outbound.alter_id = user.alterId ?? 0; }
      } else if (raw.protocol === 'socks') {
        outbound.version = '5';
        if (user.user) outbound.username = user.user;
        if (user.pass) outbound.password = user.pass;
      } else {
        outbound.password = user.password;
        if (raw.protocol === 'shadowsocks') outbound.method = user.method;
      }
      result.push(outbound);
    }
  }
  return result;
}
