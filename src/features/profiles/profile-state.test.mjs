import { deepEqual, equal, ok } from 'node:assert/strict'
import { test } from 'node:test'
import {
  applySubscriptionRefresh,
  filterProfiles,
  initialProfiles,
  parseProfileLinks,
  recoverProfiles,
  removeProfiles,
} from './profile-state.ts'

test('invalid refresh leaves the previous profiles, favorites, and selection intact', () => {
  const before = { ...initialProfiles(), selectedId: 'demo-paris' }
  const after = applySubscriptionRefresh(before, 'main', [
    { ...before.profiles[0], subscriptionId: 'reserve' },
  ], '2026-01-02T03:04:00Z')
  equal(after, null)
  equal(before.selectedId, 'demo-paris')
  ok(before.profiles.some(({ id }) => id === 'demo-paris'))
})

test('provider metadata commits with a valid refresh and preserves pin and selection', () => {
  const before = initialProfiles()
  before.subscriptions[0].pinned = true
  before.selectedId = 'demo-frankfurt'
  const incoming = before.profiles.filter((profile) => profile.subscriptionId === 'main')
  const provider = { usedBytes: 300, limitBytes: 1000, expiresAt: 1800000000000 }
  const after = applySubscriptionRefresh(before, 'main', incoming, '2026-12-11T00:00:00Z', provider)
  ok(after)
  deepEqual(after.subscriptions[0].provider, provider)
  equal(after.subscriptions[0].pinned, true)
  equal(after.selectedId, before.selectedId)
  const withoutHeader = applySubscriptionRefresh(after, 'main', incoming, '2026-12-12T00:00:00Z', null)
  equal(withoutHeader.subscriptions[0].provider, undefined)
  deepEqual(before.subscriptions[0].provider, { usedBytes: 42e9, limitBytes: 100e9 })
})

test('valid refresh removes stale references only and leaves other groups intact', () => {
  const before = { ...initialProfiles(), selectedId: 'demo-paris', favoriteIds: ['demo-paris', 'demo-finland'] }
  const next = before.profiles.filter(({ id, subscriptionId }) => subscriptionId === 'main' && id !== 'demo-paris')
  const after = applySubscriptionRefresh(before, 'main', next, '2026-01-02T03:04:00Z')
  equal(after?.selectedId, null)
  deepEqual(after?.favoriteIds, ['demo-finland'])
  equal(after?.profiles.find(({ id }) => id === 'demo-finland'), before.profiles.find(({ id }) => id === 'demo-finland'))
  equal(after?.subscriptions.find(({ id }) => id === 'main')?.refreshedAt, '2026-01-02T03:04:00Z')
})

test('deleting local profiles cannot also delete subscription profiles', () => {
  const before = { ...initialProfiles(), selectedId: 'demo-frankfurt' }
  const after = removeProfiles(before, ['demo-frankfurt', 'demo-local'])
  equal(after.selectedId, 'demo-frankfurt')
  ok(after.profiles.some(({ id }) => id === 'demo-frankfurt'))
  ok(!after.profiles.some(({ id }) => id === 'demo-local'))
})

test('name, protocol, subscription and address filters combine before sorting', () => {
  const before = initialProfiles()
  equal(filterProfiles(before.profiles, 'FRANK', {
    protocol: 'VLESS', subscriptionId: 'main', country: 'DE', address: 'frankfurt',
  }, 'name', [])[0]?.id, 'demo-frankfurt')
  equal(filterProfiles(before.profiles, 'FRANK', {
    protocol: 'Trojan', subscriptionId: 'main', country: 'DE', address: 'frankfurt',
  }, 'name', []).length, 0)
})

test('profile import drops user info and unknown query parameters, rejecting invalid endpoints', () => {
  const result = parseProfileLinks([
    'vless://synthetic-user@edge.example:443?security=tls&type=ws&token=THIS-IS-A-TEST#Example',
    'trojan://ignored@invalid.example:0',
    'https://subscriptions.example/feed',
  ].join('\n'))
  deepEqual(result.profiles, [{
    name: 'Example', protocol: 'VLESS', address: 'edge.example', port: 443, security: 'tls', transport: 'ws',
  }])
  equal(result.remoteCount, 1)
  equal(result.invalidCount, 1)
})

test('reading an older snapshot discards dangling profile references', () => {
  const before = initialProfiles()
  const after = recoverProfiles(JSON.stringify({
    ...before, version: 0, selectedId: 'gone', favoriteIds: ['gone', 'demo-frankfurt', 'demo-frankfurt'],
  }))
  equal(after.selectedId, null)
  deepEqual(after.favoriteIds, ['demo-frankfurt'])
  equal(after.version, 1)
})

test('existing server flags migrate without losing IDs, favorite selection or hidden state', () => {
  const before = initialProfiles();
  before.profiles[0] = { ...before.profiles[0], country: undefined, flag: undefined };
  before.selectedId = before.profiles[0].id;
  const after = recoverProfiles(JSON.stringify(before));
  equal(after.profiles[0].flag, '🇩🇪');
  equal(after.selectedId, before.selectedId);
  deepEqual(after.favoriteIds, before.favoriteIds);
  deepEqual(after.hiddenIds, before.hiddenIds);
});

test('IPv6 imported without brackets survives refresh and persistence', () => {
  const before = initialProfiles();
  const profile = { ...before.profiles[0], address: '2001:db8::1' };
  const after = applySubscriptionRefresh(before, 'main', [profile], '2026-01-02T03:04:00Z');
  ok(after);
  equal(recoverProfiles(JSON.stringify(after)).profiles.find(item => item.id === profile.id).address, '2001:db8::1');
});

test('transport and protection filters combine with protocol without mutating profiles', () => {
  const profiles = initialProfiles().profiles.map((p, index) => ({ ...p, transport: index === 0 ? 'grpc' : 'TCP', security: index === 0 ? 'TLS' : 'REALITY' }));
  const result = filterProfiles(profiles, '', { protocol: 'VLESS', transport: 'grpc', security: 'TLS' }, 'original', []);
  equal(result.length, 1);
  equal(result[0].id, profiles[0].id);
  equal(profiles.length, initialProfiles().profiles.length);
});
