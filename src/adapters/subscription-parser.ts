import { defaultVpnOptions, type VpnOptions } from './vpn-options.ts';
import { SubscriptionError } from './subscription-error.ts';
import { convertXrayOutbound } from './xray-import.ts';
export { SubscriptionError } from './subscription-error.ts';
export type Outbound = Record<string, unknown> & { type: string; tag?: string; server: string; server_port: number };
export type ImportedServer = { name: string; protocol: string; outbound: Outbound };
const names: Record<string, string> = { vless: 'VLESS', vmess: 'VMess', trojan: 'Trojan', shadowsocks: 'Shadowsocks', hysteria: 'Hysteria',
  hysteria2: 'Hysteria 2', tuic: 'TUIC', socks: 'SOCKS5' };
const supported = new Set(Object.keys(names));

const uuidPattern = /^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i;
function validateCredentials(outbound: Outbound) {
  if (['vless', 'vmess', 'tuic'].includes(outbound.type)
    && (typeof outbound.uuid !== 'string' || !uuidPattern.test(outbound.uuid))) {
    throw new SubscriptionError('Некорректный UUID сервера');
  }
  if (['trojan', 'shadowsocks', 'hysteria2', 'tuic'].includes(outbound.type)
    && (typeof outbound.password !== 'string' || !outbound.password)) {
    throw new SubscriptionError('В конфигурации отсутствует пароль сервера');
  }
  if (outbound.type === 'shadowsocks' && (typeof outbound.method !== 'string' || !outbound.method)) {
    throw new SubscriptionError('Не указан метод шифрования Shadowsocks');
  }
  const tls = outbound.tls as Record<string, unknown> | undefined;
  const transport = outbound.transport as Record<string, unknown> | undefined;
  if (transport && !['ws', 'grpc', 'http', 'httpupgrade', 'quic'].includes(String(transport.type))) {
    throw new SubscriptionError('Этот транспорт не поддерживается встроенным ядром. Проверьте конфигурацию провайдера.');
  }
  if (outbound.flow && (outbound.flow !== 'xtls-rprx-vision' || outbound.type !== 'vless' || transport)) {
    throw new SubscriptionError('Vision применяется к VLESS с транспортом TCP/RAW');
  }
  const reality = tls?.reality as Record<string, unknown> | undefined;
  if (reality?.enabled && !reality.public_key) throw new SubscriptionError('В конфигурации Reality отсутствует публичный ключ');
}

export function decodeBase64(value: string) {
  const clean = value.replace(/-/g, '+').replace(/_/g, '/').replace(/\s/g, '');
  const raw = atob(clean + '='.repeat((4 - clean.length % 4) % 4));
  return decodeURIComponent(Array.from(raw, (char) => '%' + char.charCodeAt(0).toString(16).padStart(2, '0')).join(''));
}

export function subscriptionUrl(input: string): string | null {
  let text = input.trim().replace(/^["']|["']$/g, '').trim();
  const markdown = /^\[[^\]]*\]\((https?:\/\/[^\s]+)\)$/.exec(text);
  if (markdown) text = markdown[1];
  if (/^happ:\/\/crypt/i.test(text)) throw new SubscriptionError('Для зашифрованной Happ-ссылки нужна обычная HTTPS-ссылка от провайдера');
  if (/^happ:\/\/add\//i.test(text)) text = text.replace(/^happ:\/\/add\//i, '');
  if (/^https?%3a/i.test(text)) text = decodeURIComponent(text);
  if (!/^https?:\/\//i.test(text)) return null;
  const url = new URL(text);
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
  if (url.username || url.password) throw new SubscriptionError('Адрес подписки содержит неподдерживаемые параметры авторизации');
  return url.href;
}

function endpoint(outbound: Record<string, unknown>): outbound is Outbound {
  return typeof outbound.type === 'string' && supported.has(outbound.type) && typeof outbound.server === 'string'
    && outbound.server.length > 0 && !/[\s/]/.test(outbound.server)
    && typeof outbound.server_port === 'number' && Number.isInteger(outbound.server_port)
    && outbound.server_port > 0 && outbound.server_port <= 65535;
}

function tls(url: URL, forced = false) {
  const query = url.searchParams;
  const security = query.get('security');
  if (security && !['tls', 'reality', 'none'].includes(security)) throw new SubscriptionError('Неподдерживаемая защита транспорта');
  if (!forced && security !== 'tls' && security !== 'reality') return undefined;
  const result: Record<string, unknown> = { enabled: true };
  const serverName = query.get('sni') || query.get('serverName') || query.get('peer');
  if (serverName) result.server_name = serverName;
  if (query.get('alpn')) result.alpn = query.get('alpn')!.split(',');
  if (query.get('fp')) result.utls = { enabled: true, fingerprint: query.get('fp') };
  if (security === 'reality') {
    if (!query.get('pbk')) throw new SubscriptionError('В ссылке Reality отсутствует публичный ключ');
    result.reality = { enabled: true, public_key: query.get('pbk'), short_id: query.get('sid') ?? '' };
    result.utls = { enabled: true, fingerprint: query.get('fp') || 'chrome' };
  }
  // Certificate verification stays enabled, including when a link requests skip-verify.
  return result;
}

function transport(url: URL) {
  const type = url.searchParams.get('type') || url.searchParams.get('network') || 'tcp';
  if (type === 'tcp' || type === 'raw' || type === 'none') return undefined;
  if (type === 'ws' || type === 'httpupgrade') {
    const host = url.searchParams.get('host');
    return { type, path: url.searchParams.get('path') || '/', ...(host ? (type === 'httpupgrade' ? { host } : { headers: { Host: host } }) : {}) };
  }
  if (type === 'grpc') return { type, service_name: url.searchParams.get('serviceName') || url.searchParams.get('service_name') || '' };
  if (type === 'http') return { type, host: (url.searchParams.get('host') || '').split(',').filter(Boolean),
    path: url.searchParams.get('path') || '/' };
  throw new SubscriptionError(type === 'xhttp' || type === 'splithttp'
    ? 'XHTTP пока не поддерживается встроенным ядром. Выберите у провайдера TCP/RAW, gRPC или WebSocket.'
    : 'В конфигурации указан неподдерживаемый транспорт');
}

function parseLink(text: string): ImportedServer {
  if (text.startsWith('vmess://')) {
    const data = JSON.parse(decodeBase64(text.slice(8))) as Record<string, string>;
    const query = new URL('vless://placeholder@placeholder.example:443');
    query.searchParams.set('type', data.net || 'tcp');
    query.searchParams.set('path', data.path || '/');
    if (data.host) query.searchParams.set('host', data.host);
    if (data.sni) query.searchParams.set('sni', data.sni);
    if (data.fp) query.searchParams.set('fp', data.fp);
    if (data.alpn) query.searchParams.set('alpn', data.alpn);
    if (data.net === 'grpc') query.searchParams.set('serviceName', data.path || '');
    if (data.tls === 'tls') query.searchParams.set('security', 'tls');
    const outbound: Outbound = { type: 'vmess', server: data.add, server_port: Number(data.port),
      uuid: data.id, security: data.scy || 'auto', alter_id: Number(data.aid || 0),
      tls: tls(query), transport: transport(query) };
    if (!endpoint(outbound)) throw new SubscriptionError('Некорректный VMess-профиль');
    validateCredentials(outbound);
    return { name: data.ps || data.add, protocol: 'VMess', outbound };
  }
  let link = text;
  if (text.startsWith('ss://') && !text.slice(5).split('#')[0].includes('@')) {
    const [encoded, fragment] = text.slice(5).split('#');
    link = 'ss://' + decodeBase64(encoded) + (fragment ? '#' + fragment : '');
  }
  const url = new URL(link);
  const scheme = url.protocol.slice(0, -1).toLowerCase();
  const type = ({ ss: 'shadowsocks', hy2: 'hysteria2', socks5: 'socks' } as Record<string, string>)[scheme] ?? scheme;
  const outbound: Outbound = { type, server: url.hostname.replace(/^\[|\]$/g, ''), server_port: Number(url.port || (type === 'socks' ? 1080 : 443)) };
  if (!endpoint(outbound)) throw new SubscriptionError('Неподдерживаемый протокол или адрес сервера');
  const user = decodeURIComponent(url.username);
  const pass = decodeURIComponent(url.password);
  if (type === 'vless') {
    if (!/^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(user)) throw new SubscriptionError('Некорректный VLESS UUID');
    outbound.uuid = user;
    if (url.searchParams.get('flow')) outbound.flow = url.searchParams.get('flow');
    outbound.tls = tls(url);
    outbound.transport = transport(url);
  } else if (type === 'trojan') {
    outbound.password = user + (pass ? ':' + pass : '');
    outbound.tls = tls(url, true);
    outbound.transport = transport(url);
  } else if (type === 'shadowsocks') {
    const credentials = pass ? user + ':' + pass : decodeBase64(user);
    const split = credentials.indexOf(':');
    if (split < 1 || url.searchParams.get('plugin')) throw new SubscriptionError('Плагин Shadowsocks пока не поддерживается');
    outbound.method = credentials.slice(0, split);
    outbound.password = credentials.slice(split + 1);
  } else if (type === 'hysteria2') {
    outbound.password = user + (pass ? ':' + pass : '');
    outbound.tls = tls(url, true);
    if (url.searchParams.get('obfs')) outbound.obfs = { type: url.searchParams.get('obfs'), password: url.searchParams.get('obfs-password') || '' };
  } else if (type === 'tuic') {
    outbound.uuid = user; outbound.password = pass; outbound.tls = tls(url, true);
    outbound.congestion_control = url.searchParams.get('congestion_control') || 'cubic';
  } else if (type === 'socks') {
    outbound.version = '5';
    if (user) outbound.username = user;
    if (pass) outbound.password = pass;
  } else {
    throw new SubscriptionError('Этот формат ссылки пока не поддерживается');
  }
  validateCredentials(outbound);
  return { name: decodeURIComponent(url.hash.slice(1)) || outbound.server, protocol: names[type], outbound };
}

function parseContent(text: string): ImportedServer[] {
  if (text.length > 2_000_000) throw new SubscriptionError('Подписка превышает 2 МБ');
  let content = text.trim();
  if (!content) throw new SubscriptionError('Подписка пустая');
  if (content.startsWith('{') || content.startsWith('[')) {
    const root = JSON.parse(content);
    const outbounds: unknown = Array.isArray(root) ? root.flatMap(item => Array.isArray(item?.outbounds) ? item.outbounds : [item]) : root?.outbounds;
    if (!Array.isArray(outbounds)) throw new SubscriptionError('Нужен список outbounds sing-box');
    const servers: ImportedServer[] = [];
    if (outbounds.length > 5000) throw new SubscriptionError('Подписка превышает 5000 серверов');
    const normalized = outbounds.flatMap(raw => raw && typeof raw === 'object' && raw.protocol ? convertXrayOutbound(raw) : [raw]);
    if (normalized.length > 5000) throw new SubscriptionError('Подписка превышает 5000 серверов');
    for (const raw of normalized) {
      if (!raw || typeof raw !== 'object') throw new SubscriptionError('Некорректная конфигурация сервера');
      if (['direct', 'block', 'dns', 'selector', 'urltest'].includes(raw.type)) continue;
      if (!supported.has(raw.type)) throw new SubscriptionError('Подписка содержит неподдерживаемый тип сервера. Прежние профили сохранены.');
      if (!endpoint(raw)) throw new SubscriptionError('Некорректная конфигурация сервера');
      if (raw.detour) throw new SubscriptionError('Цепочка прокси требует связанной конфигурации и пока не поддерживается');
      validateCredentials(raw);
      const outbound = { ...raw };
      delete outbound.detour;
      delete outbound.domain_resolver;
      servers.push({ name: typeof raw.tag === 'string' ? raw.tag : raw.server, protocol: names[raw.type], outbound });
    }
    if (!servers.length) throw new SubscriptionError('Совместимые серверы не найдены');
    return servers;
  }
  if (!content.includes('://')) {
    try { content = decodeBase64(content).trim(); } catch { throw new SubscriptionError('Не удалось прочитать подписку'); }
  }
  const links = content.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  if (links.length > 5000) throw new SubscriptionError('Подписка превышает 5000 серверов');
  // A partial parse must never delete valid profiles from the existing snapshot.
  return links.map(parseLink);
}

// Never expose JSON syntax excerpts, URI credentials or provider response bodies.
export function parseSubscription(text: string): ImportedServer[] {
  try { return parseContent(text); }
  catch (error) {
    if (error instanceof SubscriptionError) throw error;
    throw new SubscriptionError('Не удалось прочитать конфигурацию. Проверьте формат и параметры серверов.');
  }
}

export function buildTunnelConfig(outbound: Outbound, options: VpnOptions = defaultVpnOptions) {
  const domains = [...new Set(options.bypassDomains.split(/[\s,]+/).filter(Boolean))];
  return JSON.stringify({
    log: { disabled: true },
    dns: { servers: [{ type: 'local', tag: 'dns-local' }, { type: 'udp', tag: 'dns-remote', server: options.dnsServer, detour: 'proxy' }],
      final: 'dns-remote', strategy: options.ipv6 ? 'prefer_ipv4' : 'ipv4_only', reverse_mapping: true },
    inbounds: [{ type: 'tun', tag: 'tun-in', address: ['172.19.0.1/30', ...(options.ipv6 ? ['fdfe:dcba:9876::1/126'] : [])],
      mtu: options.mtu, auto_route: true, stack: options.stack }],
    outbounds: [{ ...outbound, tag: 'proxy' }, { type: 'direct', tag: 'direct' }],
    route: { auto_detect_interface: true, default_domain_resolver: { server: 'dns-local' },
      rules: [{ port: 53, action: 'hijack-dns' },
        ...(domains.length ? [{ action: 'sniff' }] : []),
        ...(options.bypassPrivate ? [{ ip_is_private: true, action: 'route', outbound: 'direct' }] : []),
        ...(domains.length ? [{ domain_suffix: domains, action: 'route', outbound: 'direct' }] : [])], final: 'proxy' },
  });
}
