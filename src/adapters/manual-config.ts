import { parseSubscription, SubscriptionError } from './subscription-parser.ts';

export type TransportFields = { host: string; path: string; serviceName: string; flow: string;
  alpn: string; fingerprint: string; obfsPassword: string };
export const emptyTransportFields: TransportFields = { host: '', path: '', serviceName: '', flow: '', alpn: '', fingerprint: '', obfsPassword: '' };

export function completeManualConfig(outbound: Record<string, unknown>, network: string, fields: TransportFields) {
  const result = { ...outbound };
  const type = network.trim().toLowerCase();
  const v2ray = result.type === 'vless' || result.type === 'vmess' || result.type === 'trojan';
  if (type && !['tcp', 'raw', 'ws', 'grpc', 'httpupgrade', 'http'].includes(type)) {
    throw new SubscriptionError('Выберите транспорт TCP/RAW, WS, gRPC, HTTP или HTTPUpgrade');
  }
  if (type && !['tcp', 'raw'].includes(type)) {
    if (!v2ray) throw new SubscriptionError('Этот транспорт доступен только для VLESS, VMess и Trojan');
    result.transport = type === 'grpc' ? { type, service_name: fields.serviceName.trim() }
      : type === 'http' ? { type, path: fields.path || '/', host: fields.host.split(',').map(s => s.trim()).filter(Boolean) }
      : { type, path: fields.path || '/', ...(fields.host.trim() ? type === 'httpupgrade'
        ? { host: fields.host.trim() } : { headers: { Host: fields.host.trim() } } : {}) };
  }
  if (fields.flow.trim()) {
    if (result.type !== 'vless' || fields.flow.trim() !== 'xtls-rprx-vision' || (type && !['tcp', 'raw'].includes(type))) {
      throw new SubscriptionError('Vision применяется к VLESS с транспортом TCP/RAW');
    }
    result.flow = fields.flow.trim();
  }
  if (result.tls) {
    result.tls = { ...result.tls as Record<string, unknown>,
      ...(fields.alpn.trim() ? { alpn: fields.alpn.split(',').map(s => s.trim()).filter(Boolean) } : {}),
      ...(fields.fingerprint.trim() ? { utls: { enabled: true, fingerprint: fields.fingerprint.trim() } } : {}) };
  }
  if (result.type === 'hysteria2' && fields.obfsPassword) result.obfs = { type: 'salamander', password: fields.obfsPassword };
  return JSON.stringify({ outbounds: [parseSubscription(JSON.stringify({ outbounds: [result] }))[0].outbound] });
}
