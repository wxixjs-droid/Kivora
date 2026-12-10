import type { Profile, ProfilesState, Subscription } from './profile-state.ts';
import type { Preferences } from '../settings/settings-state.ts';

export type ProfileRow = { key: string; group: string; title: string; count: number }
  | { key: string; source: string; profiles: Profile[]; last: boolean };

export function orderedSubscriptions(subscriptions: readonly Subscription[]) {
  return [...subscriptions.filter((item) => item.pinned), ...subscriptions.filter((item) => !item.pinned)];
}

/** Virtualize grid pairs as rows; headers and profiles retain stable source IDs. */
export function profileRows(state: Pick<ProfilesState, 'favoriteIds' | 'collapsed' | 'subscriptions'>, shown: readonly Profile[], grid: boolean, keepEmpty: boolean): ProfileRow[] {
  const rows: ProfileRow[] = [];
  const bySource = new Map<string, Profile[]>();
  const favorites = new Set(state.favoriteIds);
  for (const profile of shown) {
    const source = profile.subscriptionId ?? 'local';
    const items = bySource.get(source) ?? [];
    items.push(profile);
    bySource.set(source, items);
  }
  const collapsed = new Set(state.collapsed);
  const add = (id: string, title: string, items: Profile[], empty = false) => {
    if (!items.length && !empty) return;
    rows.push({ key: id, group: id, title, count: items.length });
    if (collapsed.has(id)) return;
    for (let index = 0; index < items.length; index += grid ? 2 : 1) {
      rows.push({ key: `${id}:${items[index].id}`, source: id, profiles: items.slice(index, index + (grid ? 2 : 1)),
        last: index + (grid ? 2 : 1) >= items.length });
    }
  };
  add('favorites', 'Избранное', shown.filter(({ id }) => favorites.has(id)));
  for (const subscription of orderedSubscriptions(state.subscriptions)) {
    add(subscription.id, subscription.name, bySource.get(subscription.id) ?? [], keepEmpty);
  }
  add('local', 'Без подписки', bySource.get('local') ?? []);
  return rows;
}

export function selectedRowIndex(rows: readonly ProfileRow[], id: string | null) {
  return id === null ? -1 : rows.findIndex((row) => 'profiles' in row && row.profiles.some((profile) => profile.id === id));
}

/** Fixed, text-scale-aware slots give FlatList an exact extent even for unseen rows. */
export function profileRowLayouts(rows: readonly ProfileRow[], p: Preferences, rowHeight: number, systemScale: number) {
  const scale = p.fontScale * systemScale;
  const text = Math.ceil(p.nameLines * 24 * scale + (p.showProtocol ? 18 * scale : 0));
  const cell = p.profileLayout === 'grid'
    ? Math.max(114, Math.ceil(text + (p.showFlag ? 37 : 0) + (p.showLatency ? 24 * scale : 0) + 26))
    : Math.max(rowHeight - 4, text + 10, 44);
  let offset = 0;
  return rows.map((row, index) => {
    let length: number;
    if ('group' in row) {
      const secondary = row.group !== 'favorites' && row.group !== 'local' ? p.subscriptionHeader === 'information' ? 18 * scale : p.subscriptionHeader === 'progress' ? 36 * scale : 0 : 0;
      const bar = p.subscriptionHeader === 'progress' ? 20 : 0;
      length = Math.ceil(Math.max(48, 42 * scale + secondary + 14) + 8 + 5 + bar);
    } else length = cell + (p.subscriptionContainer === 'unified' && row.last ? 3 : 2);
    const layout = { index, length, offset };
    offset += length;
    return layout;
  });
}
