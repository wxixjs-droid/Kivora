import { countryFromName } from './server-country';
import { parseSubscription, subscriptionUrl, type ImportedServer } from './subscription-parser';
import { readSecret, saveSecret } from './secure-config';
import type { Profile, Protocol, Subscription } from '../features/profiles/profile-state';
import { subscriptionProvider } from './subscription-metadata';

export async function fetchSubscription(url: string) {
  const timeout = new AbortController();
  const timer = setTimeout(() => timeout.abort(), 15000);
  try {
    const response = await fetch(url, { signal: timeout.signal, headers: { Accept: 'application/json, text/plain, */*' } });
    if (!response.ok) throw new Error('Не удалось загрузить подписку');
    if (Number(response.headers.get('content-length')) > 2_000_000) throw new Error('Подписка превышает 2 МБ');
    const text = await response.text();
    return { servers: parseSubscription(text), provider: subscriptionProvider(response.headers.get('subscription-userinfo')) };
  } catch {
    throw new Error('Не удалось загрузить или разобрать подписку. Прежние профили сохранены.');
  } finally { clearTimeout(timer); }
}

export async function prepareProfiles(servers: ImportedServer[], subscriptionId: string | null, previous: readonly Profile[] = []) {
  const profiles: Profile[] = new Array(servers.length);
  const used = new Set<string>();
  let next = 0;
  const worker = async () => {
    while (next < servers.length) {
    const index = next++;
    const item = servers[index];
    const { outbound } = item;
    const match = previous.find((p) => p.name === item.name && p.protocol === item.protocol
      && p.address === outbound.server && p.port === outbound.server_port && !used.has(p.id));
    const id = match?.id ?? 'profile-' + Date.now() + '-' + Math.random().toString(36).slice(2);
    used.add(id);
    const json = JSON.stringify(outbound);
    const saved = match?.secretRef ? await readSecret(match.secretRef).catch(() => null) : null;
    const secretRef = saved === json ? match!.secretRef! : await saveSecret(json);
    profiles[index] = { id, subscriptionId, name: item.name, protocol: item.protocol as Protocol,
      address: outbound.server, port: outbound.server_port, ...countryFromName(item.name), secretRef, latencyStatus: 'unknown' };
    }
  };
  const outcomes = await Promise.allSettled(Array.from({ length: Math.min(4, servers.length) }, worker));
  if (outcomes.some((outcome) => outcome.status === 'rejected')) throw new Error('Не удалось сохранить конфигурации в защищённом хранилище');
  return profiles;
}

export async function importSubscription(input: string): Promise<{ profiles: Profile[]; subscription?: Subscription }> {
  const url = subscriptionUrl(input);
  const id = url ? 'subscription-' + Date.now() + '-' + Math.random().toString(36).slice(2) : null;
  const incoming = url ? await fetchSubscription(url) : { servers: parseSubscription(input), provider: undefined };
  const profiles = await prepareProfiles(incoming.servers, id);
  return { profiles, subscription: url && id ? { id, name: 'Подписка', sourceRef: await saveSecret(url), demo: false,
    provider: incoming.provider, refreshedAt: new Date().toISOString() } : undefined };
}

export async function refreshSubscription(subscription: Subscription, previous: readonly Profile[]) {
  if (!subscription.sourceRef) throw new Error('Адрес подписки отсутствует');
  const incoming = await fetchSubscription(await readSecret(subscription.sourceRef));
  return { profiles: await prepareProfiles(incoming.servers, subscription.id, previous), provider: incoming.provider };
}
