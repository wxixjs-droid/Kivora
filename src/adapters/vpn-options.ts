export type VpnOptions = {
  mtu: number; stack: 'gvisor' | 'system' | 'mixed'; ipv6: boolean; dnsServer: string;
  bypassPrivate: boolean; bypassDomains: string; pingTimeout: number; pingConcurrency: number;
};
export const defaultVpnOptions: VpnOptions = {
  mtu: 1400, stack: 'gvisor', ipv6: false, dnsServer: '1.1.1.1',
  bypassPrivate: false, bypassDomains: '', pingTimeout: 5000, pingConcurrency: 2,
};
export function validDomainList(text: string) {
  return text.split(/[\s,]+/).filter(Boolean).every((domain) =>
    domain.length <= 253 && /^(?:[a-z\d](?:[a-z\d-]*[a-z\d])?\.)+[a-z\d-]{2,63}$/i.test(domain));
}
export function readVpnOptions(input: unknown): VpnOptions {
  const raw = input && typeof input === 'object' ? input as Record<string, unknown> : {};
  const result = { ...defaultVpnOptions };
  if (typeof raw.mtu === 'number' && Number.isInteger(raw.mtu) && raw.mtu >= 1280 && raw.mtu <= 9000) result.mtu = raw.mtu;
  if (raw.stack === 'gvisor' || raw.stack === 'system' || raw.stack === 'mixed') result.stack = raw.stack;
  if (typeof raw.ipv6 === 'boolean') result.ipv6 = raw.ipv6;
  if (typeof raw.bypassPrivate === 'boolean') result.bypassPrivate = raw.bypassPrivate;
  if (typeof raw.dnsServer === 'string' && ['1.1.1.1', '8.8.8.8', '9.9.9.9'].includes(raw.dnsServer)) result.dnsServer = raw.dnsServer;
  if (typeof raw.bypassDomains === 'string' && raw.bypassDomains.length <= 8000 && validDomainList(raw.bypassDomains)) result.bypassDomains = raw.bypassDomains.toLowerCase();
  if (typeof raw.pingTimeout === 'number' && [2000, 5000, 10000].includes(raw.pingTimeout)) result.pingTimeout = raw.pingTimeout;
  if (typeof raw.pingConcurrency === 'number' && [1, 2, 4, 8].includes(raw.pingConcurrency)) result.pingConcurrency = Math.min(2, raw.pingConcurrency);
  return result;
}
