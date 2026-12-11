import { countryFlag, countryFromName } from '../../adapters/server-country.ts';
import { supportsTcpProbe } from '../../adapters/tcp-probe.ts';
export const protocols = ['VLESS', 'VMess', 'Trojan', 'Shadowsocks', 'Hysteria', 'Hysteria 2', 'TUIC', 'WireGuard', 'SOCKS5'] as const;
export type Protocol = (typeof protocols)[number];
export type Latency = 'unknown' | 'checking' | 'measured' | 'timeout' | 'error';
export type Profile = {
  id: string;
  subscriptionId: string | null;
  name: string;
  protocol: Protocol;
  address: string;
  port: number;
  country?: string;
  flag?: string;
  security?: string;
  transport?: string;
  latency?: number;
  latencyStatus?: Latency;
  measuredAt?: number;
  secretRef?: string;
};
export type Provider = { usedBytes?: number; limitBytes?: number; expiresAt?: number };
export type Subscription = { id: string; name: string; pinned?: boolean; refreshedAt?: string; provider?: Provider; demo?: boolean; sourceRef?: string };
export type Filters = { country?: string; protocol?: Protocol; address?: string; subscriptionId?: string; transport?: string; security?: string };
export type Sort = 'original' | 'ping' | 'name' | 'manual';
export type ProfilesState = {
  version: 1;
  profiles: Profile[];
  subscriptions: Subscription[];
  selectedId: string | null;
  favoriteIds: string[];
  hiddenIds: string[];
  collapsed: string[];
  manualOrder: string[];
  sort: Sort;
};
export type ProfileInput = Pick<Profile, 'name' | 'protocol' | 'address' | 'port' | 'transport' | 'security'>;

const sample: [string, string, string, string | null, Protocol, string?, string?, number?][] = [
  ['demo-frankfurt', 'Frankfurt 01', 'frankfurt', 'main', 'VLESS', 'DE', '🇩🇪', 46],
  ['demo-amsterdam', 'Amsterdam 02', 'amsterdam', 'main', 'VLESS', 'NL', '🇳🇱', 67],
  ['demo-paris', 'Paris 03', 'paris', 'main', 'Trojan', 'FR', '🇫🇷', 115],
  ['demo-finland', 'Helsinki 01', 'helsinki', 'reserve', 'Hysteria 2', 'FI', '🇫🇮', 87],
  ['demo-warsaw', 'Warsaw 02', 'warsaw', 'reserve', 'Shadowsocks', 'PL', '🇵🇱', 278],
  ['demo-local', 'Local Gateway', 'gateway', null, 'SOCKS5'],
];

export function initialProfiles(): ProfilesState {
  return {
    version: 1, selectedId: null, favoriteIds: ['demo-frankfurt'], hiddenIds: [], collapsed: ['reserve'],
    manualOrder: [], sort: 'original',
    subscriptions: [
      { id: 'main', name: 'Основная подписка', demo: true, provider: { usedBytes: 42e9, limitBytes: 100e9 } },
      { id: 'reserve', name: 'Резервная подписка', demo: true },
    ],
    profiles: sample.map(([id, name, host, subscriptionId, protocol, country, flag, latency]) => ({
      id, name, subscriptionId, protocol, address: `${host}.example`, port: 443, country, flag, latency,
      latencyStatus: latency === undefined ? 'unknown' : 'measured',
    })),
  };
}

export function endpointValid(address: string, port: number) {
  if (!Number.isInteger(port) || port < 1 || port > 65535) return false;
  const host = address.includes(':') && !address.startsWith('[') ? `[${address}]` : address;
  if (!/^(?:[a-z\d][a-z\d.-]*|\[[a-f\d:.]+\])$/i.test(host)) return false;
  try {
    return !!new URL(`https://${host}:${port}/`).hostname;
  } catch {
    return false;
  }
}

function cleanup(state: ProfilesState): ProfilesState {
  const valid = new Set(state.profiles.map(({ id }) => id));
  const existing = (ids: string[]) => [...new Set(ids.filter((id) => valid.has(id)))];
  return { ...state, selectedId: state.selectedId && valid.has(state.selectedId) && !state.hiddenIds.includes(state.selectedId)
    ? state.selectedId : null, favoriteIds: existing(state.favoriteIds), hiddenIds: existing(state.hiddenIds),
    manualOrder: existing(state.manualOrder) };
}

export function applySubscriptionRefresh(state: ProfilesState, subscriptionId: string, profiles: readonly Profile[], at: string, provider?: Provider | null): ProfilesState | null {
  if (!state.subscriptions.some(({ id }) => id === subscriptionId) || !Number.isFinite(Date.parse(at))) return null;
  const otherIds = new Set(state.profiles.filter((item) => item.subscriptionId !== subscriptionId).map(({ id }) => id));
  const incoming = new Map<string, Profile>();
  for (const profile of profiles) {
    if (!profile.id || !profile.name || profile.subscriptionId !== subscriptionId || otherIds.has(profile.id)
      || incoming.has(profile.id) || !protocols.includes(profile.protocol) || !endpointValid(profile.address, profile.port)) return null;
    incoming.set(profile.id, profile);
  }
  const combined: Profile[] = [];
  let insertAt = -1;
  for (const current of state.profiles) {
    if (current.subscriptionId !== subscriptionId) {
      combined.push(current);
      continue;
    }
    const next = incoming.get(current.id);
    if (next) {
      const sameEndpoint = next.address === current.address && next.port === current.port && next.protocol === current.protocol;
      combined.push(sameEndpoint ? { ...next, latency: current.latency, latencyStatus: current.latencyStatus, measuredAt: current.measuredAt } : next);
      incoming.delete(current.id);
    }
    insertAt = combined.length;
  }
  combined.splice(insertAt < 0 ? combined.length : insertAt, 0, ...incoming.values());
  return cleanup({ ...state, profiles: combined, subscriptions: state.subscriptions.map((sub) => sub.id === subscriptionId
    ? { ...sub, refreshedAt: at, ...(provider === undefined ? {} : { provider: provider ?? undefined }) } : sub) });
}

export function removeProfiles(state: ProfilesState, ids: readonly string[]) {
  return cleanup({ ...state, profiles: state.profiles.filter((profile) => profile.subscriptionId !== null || !ids.includes(profile.id)) });
}

export function toggleValue<T>(items: readonly T[], item: T): T[] {
  return items.includes(item) ? items.filter((value) => value !== item) : [...items, item];
}

export function move<T>(items: readonly T[], index: number, direction: -1 | 1): T[] {
  const list = [...items];
  const next = index + direction;
  if (index >= 0 && index < list.length && next >= 0 && next < list.length) {
    [list[index], list[next]] = [list[next], list[index]];
  }
  return list;
}

export function filterProfiles(profiles: readonly Profile[], query: string, filters: Filters, sort: Sort, order: readonly string[]) {
  const name = query.trim().toLocaleLowerCase();
  const address = filters.address?.trim().toLowerCase();
  const visible = profiles.filter((profile) => profile.name.toLocaleLowerCase().includes(name)
    && (!filters.country || profile.country === filters.country)
    && (!filters.protocol || profile.protocol === filters.protocol)
    && (!filters.transport || profile.transport === filters.transport)
    && (!filters.security || profile.security === filters.security)
    && (!filters.subscriptionId || (profile.subscriptionId ?? 'local') === filters.subscriptionId)
    && (!address || profile.address.toLowerCase().includes(address)));
  if (sort === 'ping') visible.sort((a, b) => (a.latency ?? Infinity) - (b.latency ?? Infinity));
  if (sort === 'name') visible.sort((a, b) => a.name.localeCompare(b.name, 'ru'));
  if (sort === 'manual') {
    const positions = new Map(order.map((id, index) => [id, index]));
    visible.sort((a, b) => (positions.get(a.id) ?? Infinity) - (positions.get(b.id) ?? Infinity));
  }
  return visible;
}

export function recoverProfiles(json: string | null): ProfilesState {
  if (!json) return initialProfiles();
  try {
    const raw = JSON.parse(json) as Partial<ProfilesState>;
    if (!raw || Number(raw.version) < 0 || Number(raw.version) > 1 || !Array.isArray(raw.profiles)
      || !Array.isArray(raw.subscriptions)) return initialProfiles();
    const strings = (value: unknown) => Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : [];
    const subscriptions = raw.subscriptions.filter((s) => s && typeof s.id === 'string' && typeof s.name === 'string')
      .map((subscription) => ({ ...subscription, pinned: subscription.pinned === true }));
    const ids = new Set(subscriptions.map(({ id }) => id));
    const profiles = raw.profiles.filter((p) => p && typeof p.id === 'string' && typeof p.name === 'string'
      && typeof p.address === 'string' && protocols.includes(p.protocol) && endpointValid(p.address, p.port)
      && (p.subscriptionId === null || ids.has(p.subscriptionId)))
      .map((profile) => {
        const inferred = countryFromName(profile.name);
        const country = profile.country ?? inferred.country;
        const noLatency = !supportsTcpProbe(profile.protocol);
        return { ...profile, country, flag: profile.flag || countryFlag(country) || inferred.flag,
          ...(noLatency ? { latency: undefined, measuredAt: undefined, latencyStatus: 'unknown' as const }
            : profile.latencyStatus === 'checking' ? { latencyStatus: 'unknown' as const } : {}) };
      });
    return cleanup({
      version: 1, profiles, subscriptions, selectedId: typeof raw.selectedId === 'string' ? raw.selectedId : null,
      favoriteIds: strings(raw.favoriteIds), hiddenIds: strings(raw.hiddenIds), collapsed: strings(raw.collapsed),
      manualOrder: strings(raw.manualOrder),
      sort: raw.sort === 'name' || raw.sort === 'ping' || raw.sort === 'manual' ? raw.sort : 'original',
    });
  } catch {
    return initialProfiles();
  }
}

const schemes: Record<string, Protocol> = {
  vless: 'VLESS', vmess: 'VMess', trojan: 'Trojan', ss: 'Shadowsocks', hysteria: 'Hysteria',
  hysteria2: 'Hysteria 2', hy2: 'Hysteria 2', tuic: 'TUIC', wireguard: 'WireGuard', socks5: 'SOCKS5',
};

export function parseProfileLinks(text: string) {
  const profiles: ProfileInput[] = [];
  let remoteCount = 0;
  let invalidCount = 0;
  for (const value of text.trim().split(/\s+/).filter(Boolean).slice(0, 1000)) {
    try {
      const url = new URL(value);
      if (url.protocol === 'https:' || url.protocol === 'http:') {
        remoteCount += 1;
        continue;
      }
      const protocol = schemes[url.protocol.slice(0, -1)];
      const { hostname } = url;
      const port = Number(url.port);
      if (!protocol || !endpointValid(hostname, port)) {
        invalidCount += 1;
        continue;
      }
      const profile: ProfileInput = { name: decodeURIComponent(url.hash.slice(1)).slice(0, 100) || hostname,
        protocol, address: hostname, port };
      const transport = url.searchParams.get('type')?.toLowerCase();
      const security = url.searchParams.get('security')?.toLowerCase();
      if (transport && ['tcp', 'ws', 'grpc', 'http', 'httpupgrade', 'xhttp', 'quic'].includes(transport)) profile.transport = transport;
      if (security && ['tls', 'reality', 'none'].includes(security)) profile.security = security;
      profiles.push(profile);
    } catch {
      invalidCount += 1;
    }
  }
  return { profiles, remoteCount, invalidCount };
}
