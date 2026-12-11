import { UnloadableContent } from '../experiments/screen-lifecycle';
import { RetainedScrollView, RetainedFlatList } from '../experiments/retained-scroll';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, AppState, FlatList, Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import { ActionRow, Button, Chip, ConfirmationContent, Heading, Icon, IconButton, Input, Sheet, Surface, Text, shared, type Notify } from '../../components/ui';
import { ProgressBar } from '../../components/selection-controls';
import { useTheme } from '../../design/theme';
import type { Preferences } from '../settings/settings-state';
import { ProfileImport } from './profile-import';
import { applySubscriptionRefresh, filterProfiles, initialProfiles, move, protocols, removeProfiles, toggleValue,
  type Filters, type Profile, type Sort } from './profile-state';
import type { ProfilesModel } from './use-profiles';
import { refreshSubscription } from '../../adapters/subscriptions';
import { cancelLatencyChecks, isDemoRuntime, measureLatency } from '../../adapters/native-connection';
import { ProfileSearchHeader } from '../../components/profile-search-header';
import { ProfileCell } from './profile-cell';
import { useScrollNavigation } from '../../components/scroll-navigation';
import { SubscriptionHeader } from './subscription-header';
import { profileRows, profileRowLayouts, selectedRowIndex, type ProfileRow as Row } from './profile-layout';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import { useMotionValue } from '../../design/motion';
import { supportsTcpProbe } from '../../adapters/tcp-probe';
import { SubscriptionError } from '../../adapters/subscription-error';

type Menu = 'sort' | 'filters' | 'add' | 'selection' | 'delete' | 'rename'
  | { type: 'profile' | 'group'; id: string };
const sortOptions: Record<Sort, string> = { original: 'Порядок источника', ping: 'Задержка', name: 'По имени', manual: 'Вручную' };
function countryName(code: string) {
  try { return new Intl.DisplayNames(['ru'], { type: 'region' }).of(code) ?? code; }
  catch { return code; }
}
const unavailable = 'Функция пока недоступна';
const viewabilityConfig = { itemVisiblePercentThreshold: 10 };

export function ProfilesScreen({ model, preferences, onSelect, onOpenStatistics, notify, offline, vpnBusy }: {
  model: ProfilesModel; preferences: Preferences; onSelect: (id: string) => void; onOpenStatistics: (id: string) => void;
  notify: Notify; offline: boolean; vpnBusy: boolean;
}) {
  const { colors, radius, rowHeight, space, reducedMotion } = useTheme();
  const { fontScale: systemScale } = useWindowDimensions();
  const { report } = useScrollNavigation();
  const { state, setValue } = model;
  const [menu, setMenu] = useState<Menu | null>(null);
  const [query, setQuery] = useState('');
  const [search, setSearch] = useState(false);
  const [filters, setFilters] = useState<Filters>({});
  const [detail, setDetail] = useState<{ type: 'profile' | 'group'; id: string } | null>(null);
  const [bulk, setBulk] = useState<string[] | null>(null);
  const [pendingDelete, setPendingDelete] = useState<string[]>([]);
  const [renameId, setRenameId] = useState('');
  const [newName, setNewName] = useState('');
  const [refresh, setRefresh] = useState<{ completed: number; total: number } | null>(null);
  const [refreshOpen, setRefreshOpen] = useState(false);
  const [failed, setFailed] = useState<string[]>([]);
  const [failureReasons, setFailureReasons] = useState<Record<string, string>>({});
  const refreshing = useRef(false);
  const latest = useRef(state);
  useEffect(() => { latest.current = state; }, [state]);


  const pingInFlight = useRef(false);
  const pingGeneration = useRef(0);
  const [pinging, setPinging] = useState(false);
  const [pingProgress, setPingProgress] = useState({ done: 0, total: 0 });
  const stopPing = () => {
    pingGeneration.current += 1;
    pingInFlight.current = false;
    cancelLatencyChecks();
    setPinging(false);
    notify('Проверка TCP отменена. Полученные результаты сохранены.');
  };
  const vpnBusyRef = useRef(vpnBusy);
  useEffect(() => {
    vpnBusyRef.current = vpnBusy;
    if (!vpnBusy) return;
    cancelLatencyChecks();
    pingGeneration.current += 1;
    pingInFlight.current = false;
    // Synchronize progress with cancellation of the external probe operation.
    setPinging(false);
  }, [vpnBusy]);
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state !== 'background') return;
      cancelLatencyChecks();
      pingGeneration.current += 1;
      pingInFlight.current = false;
      setPinging(false);
    });
    return () => { pingGeneration.current += 1; cancelLatencyChecks(); subscription.remove(); };
  }, []);
  const startPing = useCallback((ids: readonly string[]) => {
    if (!ids.length || pingInFlight.current) return;
    if (offline) { notify('Нет подключения к интернету'); return; }
    if (isDemoRuntime) { notify('Проверка TCP доступна в установленном приложении'); return; }
    if (vpnBusyRef.current) { notify('Отключи VPN для проверки TCP: туннель может искажать результат'); return; }
    pingInFlight.current = true;
    const generation = pingGeneration.current;
    setPinging(true);
    const selected = new Set(ids);
    const requested = latest.current.profiles.filter((profile) => selected.has(profile.id));
    const targets = requested.filter((profile) => supportsTcpProbe(profile.protocol));
    setPingProgress({ done: 0, total: targets.length });
    const skipped = new Set(requested.filter((profile) => !supportsTcpProbe(profile.protocol)).map(({ id }) => id));
    if (skipped.size) setValue((previous) => ({ ...previous, profiles: previous.profiles.map((profile) =>
      skipped.has(profile.id) ? { ...profile, latency: undefined, latencyStatus: 'unknown', measuredAt: undefined } : profile) }));
    const results = new Map<string, number | null>();
    let next = 0;
    let lastFlush = 0;
    let completed = 0;
    const flush = () => {
      if (generation !== pingGeneration.current || vpnBusyRef.current) return;
      if (!results.size) return;
      setPingProgress({ done: completed, total: targets.length });
      const batch = new Map(results);
      results.clear();
      setValue((previous) => ({ ...previous, profiles: previous.profiles.map((profile) => {
        if (!batch.has(profile.id)) return profile;
        const latency = batch.get(profile.id) ?? null;
        return { ...profile, latency: latency ?? undefined,
          latencyStatus: latency === null ? 'timeout' : 'measured', measuredAt: Date.now() };
      }) }));
      lastFlush = Date.now();
    };
    const run = async () => {
      while (next < targets.length && generation === pingGeneration.current && !vpnBusyRef.current) {
        const item = targets[next++];
        const latency = await measureLatency(item.address, item.port, preferences.vpn.pingTimeout).catch(() => null);
        if (generation !== pingGeneration.current || vpnBusyRef.current) return;
        completed += 1;
        results.set(item.id, latency);
        if (Date.now() - lastFlush >= 750) flush();
      }
    };
    void Promise.allSettled(Array.from({ length: Math.min(2, preferences.vpn.pingConcurrency) }, run)).then(() => {
      if (generation !== pingGeneration.current) return;
      flush();
      pingInFlight.current = false;
      setPinging(false);
      notify(skipped.size ? `Проверка TCP завершена. UDP-профилей пропущено: ${skipped.size}` : 'Проверка TCP завершена');
    });
  }, [notify, offline, preferences.vpn.pingTimeout, preferences.vpn.pingConcurrency, setValue]);
  const startRefresh = useCallback((ids: string[]) => {
    if (refreshing.current || ids.length === 0) return;
    if (offline) {
      setFailed((previous) => [...new Set([...previous, ...ids])]);
      notify('Не удалось обновить подписки');
      return;
    }
    refreshing.current = true;
    setRefresh({ completed: 0, total: ids.length });
    let count = 0;
    const unsuccessful: string[] = [];
    ids.forEach((id) => {
      void (async () => {
        const subscription = latest.current.subscriptions.find((item) => item.id === id);
        const fixture = initialProfiles().profiles.filter((profile) => profile.subscriptionId === id);
        try {
          const incoming = subscription?.sourceRef
            ? await refreshSubscription(subscription, latest.current.profiles.filter((item) => item.subscriptionId === id))
            : subscription?.demo && fixture.length ? { profiles: fixture, provider: subscription.provider } : null;
          if (!incoming) throw new Error('Subscription unavailable');
          setValue((previous) => applySubscriptionRefresh(previous, id, incoming.profiles, new Date().toISOString(), incoming.provider ?? null) ?? previous);
        } catch (error) {
          unsuccessful.push(id);
          setFailureReasons(previous => ({ ...previous, [id]: error instanceof SubscriptionError
            ? error.message : 'Не удалось обновить подписку. Прежние профили сохранены.' }));
        }
        count += 1;
        setRefresh(count < ids.length ? { completed: count, total: ids.length } : null);
        if (count === ids.length) {
          refreshing.current = false;
          setFailed((previous) => [...new Set([...previous.filter((item) => !ids.includes(item)), ...unsuccessful])]);
          if (unsuccessful.length === 0) notify('Подписки обновлены');
        }
      })();
    });
  }, [notify, offline, setValue]);

  const launch = useRef(false);
  useEffect(() => {
    if (!model.ready || launch.current) return;
    launch.current = true;
    const current = latest.current;
    if (preferences.pingOnLaunch) startPing(current.profiles.map(({ id }) => id));
    if (preferences.refreshOnLaunch) startRefresh(current.subscriptions.map(({ id }) => id));
  }, [model.ready, preferences.pingOnLaunch, preferences.refreshOnLaunch, startPing, startRefresh]);

  useEffect(() => {
    if (!model.ready || preferences.refreshInterval <= 0) return;
    const interval = setInterval(() => startRefresh(latest.current.subscriptions.map(({ id }) => id)), preferences.refreshInterval * 60000);
    return () => clearInterval(interval);
  }, [model.ready, preferences.refreshInterval, startRefresh]);

  const shown = useMemo(() => {
    const hidden = new Set(state.hiddenIds);
    return filterProfiles(state.profiles.filter(({ id }) => !hidden.has(id)), query, filters, state.sort, state.manualOrder);
  }, [filters, query, state.hiddenIds, state.manualOrder, state.profiles, state.sort]);
  const rows = useMemo(() => profileRows({ favoriteIds: state.favoriteIds, collapsed: state.collapsed, subscriptions: state.subscriptions }, shown, preferences.profileLayout === 'grid',
    !query.trim() && !Object.values(filters).some(Boolean)), [filters, preferences.profileLayout, query, shown, state.favoriteIds, state.collapsed, state.subscriptions]);
  const layouts = useMemo(() => profileRowLayouts(rows, preferences, rowHeight, systemScale), [preferences, rowHeight, rows, systemScale]);
  const list = useRef<FlatList<Row>>(null);
  const [visibleRows, setVisibleRows] = useState<{ keys: string[]; first: number }>({ keys: [], first: 0 });
  const onViewable = useCallback(({ viewableItems }: { viewableItems: { key: string; index?: number }[] }) => {
    const keys = viewableItems.map((item) => item.key);
    setVisibleRows((previous) => previous.keys.join('|') === keys.join('|') ? previous : { keys, first: viewableItems[0]?.index ?? 0 });
  }, []);
  const pendingJump = useRef(false);
  const retryIndex = useRef(-1);
  const retryCount = useRef(0);
  const retryTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (retryTimer.current) clearTimeout(retryTimer.current); }, []);
  const selectedIndex = selectedRowIndex(rows, state.selectedId);
  const selectedVisible = rows.some((row) => 'profiles' in row && visibleRows.keys.includes(row.key)
    && row.profiles.some(({ id }) => id === state.selectedId));
  useEffect(() => {
    if (!pendingJump.current || selectedIndex < 0) return;
    pendingJump.current = false;
    retryIndex.current = selectedIndex;
    retryCount.current = 0;
    list.current?.scrollToIndex({ index: selectedIndex, animated: !reducedMotion, viewPosition: 0.4 });
  }, [reducedMotion, rows, selectedIndex]);
  const selected = shown.find(({ id }) => id === state.selectedId);
  const selectedGroupIndex = rows.findIndex((row) => 'group' in row && row.group === (selected?.subscriptionId ?? 'local'));
  const jump = () => {
    if (!selected) return;
    if (selectedIndex >= 0) {
      retryIndex.current = selectedIndex;
      retryCount.current = 0;
      list.current?.scrollToIndex({ index: selectedIndex, animated: !reducedMotion, viewPosition: 0.4 });
    } else {
      pendingJump.current = true;
      setValue((previous) => ({ ...previous, collapsed: previous.collapsed.filter((id) => id !== (selected.subscriptionId ?? 'local')) }));
    }
  };
  const [compact, setCompact] = useState(false);
  const lastScroll = useRef(0);
  const collapsedHeader = preferences.collapseProfilesHeader && compact && !search && !bulk;
  const collapse = useMotionValue(collapsedHeader ? 1 : 0, 'fastSpatial', 'transitions');
  const toolbarStyle = useAnimatedStyle(() => ({ opacity: 1 - Math.max(0, Math.min(1, collapse.get())), transform: [{ translateY: -10 * collapse.get() }] }));

  function select(profile: Profile) {
    if (bulk) setBulk(toggleValue(bulk, profile.id));
    else onSelect(profile.id);
  }

  function favorite(ids: string[]) {
    const added = ids.some((id) => !state.favoriteIds.includes(id));
    const prior = new Set(state.favoriteIds);
    const apply = (undo: boolean) => setValue((previous) => {
      const favorites = new Set(previous.favoriteIds);
      ids.forEach((id) => {
        if (!previous.profiles.some((item) => item.id === id)) return;
        if (undo ? prior.has(id) : added) favorites.add(id);
        else favorites.delete(id);
      });
      return { ...previous, favoriteIds: [...favorites] };
    });
    apply(false);
    notify(added ? 'Добавлено в избранное' : 'Удалено из избранного', () => apply(true));
  }

  function hide(ids: string[]) {
    const before = state.selectedId;
    setValue((previous) => ({ ...previous, hiddenIds: [...new Set([...previous.hiddenIds, ...ids])],
      selectedId: previous.selectedId && ids.includes(previous.selectedId) ? null : previous.selectedId }));
    notify('Профили скрыты', () => setValue((previous) => ({ ...previous,
      hiddenIds: previous.hiddenIds.filter((id) => !ids.includes(id)),
      selectedId: previous.selectedId ?? (before && previous.profiles.some(({ id }) => id === before) ? before : null) })));
  }

  function reorderProfile(profile: Profile, direction: -1 | 1) {
    const order = [...new Set([...state.manualOrder, ...state.profiles.map(({ id }) => id)])];
    const neighbors = order.filter((id) => state.profiles.some((item) => item.id === id && item.subscriptionId === profile.subscriptionId));
    const sorted = move(neighbors, neighbors.indexOf(profile.id), direction);
    let at = 0;
    const next = order.map((id) => neighbors.includes(id) ? sorted[at++] : id);
    setValue((previous) => ({ ...previous, sort: 'manual', manualOrder: next }));
    notify('Порядок профилей изменён', () => setValue((previous) => ({
      ...previous, sort: state.sort, manualOrder: state.manualOrder,
    })));
  }

  const profile = menu && typeof menu === 'object' && menu.type === 'profile'
    ? state.profiles.find(({ id }) => id === menu.id)
    : detail?.type === 'profile' ? state.profiles.find(({ id }) => id === detail.id) : undefined;
  const subscription = menu && typeof menu === 'object' && menu.type === 'group'
    ? state.subscriptions.find(({ id }) => id === menu.id)
    : detail?.type === 'group' ? state.subscriptions.find(({ id }) => id === detail.id) : undefined;
  const close = () => setMenu(null);
  const confirmDelete = (ids: string[]) => { setPendingDelete(ids); setMenu('delete'); };
  const filterCount = Object.values(filters).filter(Boolean).length;
  const profileInfo = (item: Profile) => [
    ['Источник', state.subscriptions.find(({ id }) => id === item.subscriptionId)?.name ?? 'Без подписки'],
    ['Протокол', item.protocol], ['Адрес', `${item.address}:${item.port}`],
    ['Транспорт', item.transport ?? '—'], ['Защита', item.security ?? '—'],
    ['Задержка TCP', !supportsTcpProbe(item.protocol) ? 'Не применяется к UDP' : item.latency !== undefined ? `${item.latency} мс` : item.latencyStatus === 'timeout' ? 'Тайм-аут' : '—'],
    ['Время замера', item.measuredAt ? new Date(item.measuredAt).toLocaleString('ru') : '—'],
  ];
  const menuName = typeof menu === 'object' ? profile?.name ?? subscription?.name ?? 'Действия'
    : { sort: 'Сортировка', filters: 'Фильтры', selection: 'Выбранные профили', delete: 'Удалить профили?', rename: 'Название подписки', add: '' }[menu ?? 'add'];

  return (
    <UnloadableContent><View style={shared.flex}>
      {detail ? <>
        <Heading title={profile?.name ?? subscription?.name ?? 'Детали'} onBack={() => setDetail(null)} />
        <RetainedScrollView retentionKey={`detail/${detail.type}/${detail.id}`} contentContainerStyle={[styles.details, { paddingHorizontal: space + 4 }]}>
          <Surface>
            {(profile ? profileInfo(profile) : subscription ? [
              ['Квота провайдера', subscription.provider?.limitBytes === 0 ? 'Безлимит' : subscription.provider?.limitBytes && subscription.provider.usedBytes !== undefined ? `${subscription.provider.usedBytes / 1e9} / ${subscription.provider.limitBytes / 1e9} ГБ${subscription.demo ? ' · демо' : ''}` : 'Неизвестно'],
              ['Срок действия', subscription.provider?.expiresAt === 0 ? 'Без срока' : subscription.provider?.expiresAt ? new Date(subscription.provider.expiresAt).toLocaleDateString('ru') : 'Неизвестно'],
              ['Профили', String(state.profiles.filter((item) => item.subscriptionId === subscription.id).length)],
              ['Ссылка', subscription.demo ? 'Демо-подписка' : '••••••'],
              ['Последнее обновление', subscription.refreshedAt ? new Date(subscription.refreshedAt).toLocaleString('ru') : '—'],
            ] : []).map(([label, value]) => <View key={label} style={styles.detailRow}>
              <Text variant="label" muted style={shared.flex}>{label}</Text><Text strong style={styles.detailValue}>{value}</Text>
            </View>)}
          </Surface>
          {profile && <>
            <ActionRow icon="pulse-outline" label="Проверить задержку TCP" detail={isDemoRuntime ? 'Демо-замер' : undefined} onPress={() => startPing([profile.id])} />
            <ActionRow icon="code-slash-outline" label="Конфигурация и экспорт" onPress={() => notify(unavailable)} />
          </>}
          {subscription && <>
            <ActionRow icon="refresh-outline" label="Обновить подписку" onPress={() => startRefresh([subscription.id])} />
            <ActionRow icon="pulse-outline" label="Проверить задержку TCP" detail={isDemoRuntime ? 'Демо-замер' : undefined}
              onPress={() => startPing(state.profiles.filter((item) => item.subscriptionId === subscription.id).map(({ id }) => id))} />
            <ActionRow icon="stats-chart-outline" label="Статистика" onPress={() => onOpenStatistics(subscription.id)} />
            <ActionRow icon="link-outline" label="Изменить ссылку" onPress={() => notify(unavailable)} />
          </>}
        </RetainedScrollView>
      </> : <>
        {bulk ? <Heading title={`Выбрано: ${bulk.length}`} end={
          <IconButton name="ellipsis-horizontal" label="Действия с выбранными" disabled={!bulk.length} onPress={() => setMenu('selection')} />
          } onBack={() => setBulk(null)} />
          : <ProfileSearchHeader compact={collapsedHeader} open={search} query={query} onChange={setQuery} onOpen={() => setSearch(true)}
            onClose={() => { setSearch(false); setQuery(''); }} onAdd={() => setMenu('add')} />}
        {!bulk && <Animated.View pointerEvents={collapsedHeader ? 'none' : 'auto'} accessibilityElementsHidden={collapsedHeader} style={[styles.toolbar, { paddingHorizontal: space + 4 }, toolbarStyle]}>
          <Chip title={filterCount ? `Фильтры · ${filterCount}` : 'Фильтры'} selected={filterCount > 0} onPress={() => setMenu('filters')} />
          <IconButton name="swap-vertical-outline" label="Сортировка" onPress={() => setMenu('sort')} />
          <View style={shared.flex} />
          <IconButton name="chevron-expand-outline" label="Раскрыть все группы" onPress={() => setValue((previous) => ({ ...previous, collapsed: [] }))} />
          <IconButton name="chevron-collapse-outline" label="Свернуть все группы" onPress={() => setValue((previous) => ({ ...previous, collapsed: rows.filter((row) => 'group' in row).map((row) => row.key) }))} />
          <IconButton name="refresh-outline" label="Обновить подписки" disabled={!!refresh || !state.subscriptions.length}
            onPress={() => startRefresh(state.subscriptions.map(({ id }) => id))} />
        </Animated.View>}
        {refresh && <View style={{ paddingHorizontal: space + 4, paddingBottom: 8 }}><Surface style={{ paddingVertical: 8 }}>
          <Pressable onPress={() => setRefreshOpen(!refreshOpen)} accessibilityRole="button"
            accessibilityState={{ expanded: refreshOpen }} style={[shared.row, { minHeight: 44 }]}>
            <ActivityIndicator color={colors.primary} />
            <Text variant="label" style={shared.flex}>Обновление · {refresh.completed}/{refresh.total}</Text>
            <Icon name={refreshOpen ? 'chevron-up' : 'chevron-down'} size={18} color={colors.onSurface} />
          </Pressable>
          <ProgressBar value={refresh.completed / Math.max(1, refresh.total)} label="Обновление подписок" />
          {refreshOpen && <Text variant="caption" muted>Профили остаются доступны во время обновления.</Text>}
        </Surface></View>}
        {failed.length > 0 && !refresh && <View style={{ paddingHorizontal: space + 4, paddingBottom: 8 }}>
          <Surface style={{ backgroundColor: colors.errorContainer }}>
            <Text variant="label" style={{ color: colors.onErrorContainer }}>Не обновлено подписок: {failed.length}</Text>
            {failed.slice(0, 3).map(id => <Text key={id} variant="caption" style={{ color: colors.onErrorContainer }}>
              {state.subscriptions.find(item => item.id === id)?.name}: {failureReasons[id] ?? 'Нет подключения к интернету'}
            </Text>)}
            <View style={shared.row}><Button label="Повторить" variant="plain" onPress={() => startRefresh(failed)} />
              <Button label="Закрыть" variant="plain" onPress={() => setFailed([])} /></View>
          </Surface>
        </View>}
        <RetainedFlatList<Row> retentionKey="profiles" anchorKeys={(row) => 'profiles' in row ? row.profiles.map((profile) => `${row.source}:${profile.id}`) : [row.key]} ref={list} data={rows} viewabilityConfig={viewabilityConfig} onViewableItemsChanged={onViewable}
          getItemLayout={(_, index) => layouts[index]}
          onScroll={(event) => {
            const y = event.nativeEvent.contentOffset.y;
            report('profiles', y);
            if (y <= 8) setCompact(false);
            else if (Math.abs(y - lastScroll.current) > 10) setCompact(y > lastScroll.current);
            if (Math.abs(y - lastScroll.current) > 10) lastScroll.current = y;
          }} scrollEventThrottle={64}
          onScrollToIndexFailed={({ averageItemLength }) => {
            if (retryCount.current++ >= 3 || retryIndex.current < 0 || retryIndex.current >= rows.length) return;
            list.current?.scrollToOffset({ offset: Math.max(0, averageItemLength * retryIndex.current), animated: false });
            if (retryTimer.current) clearTimeout(retryTimer.current);
            retryTimer.current = setTimeout(() => {
              if (retryIndex.current >= 0) list.current?.scrollToIndex({ index: retryIndex.current, animated: !reducedMotion, viewPosition: 0.4 });
            }, 200);
          }} keyExtractor={(item) => item.key} keyboardShouldPersistTaps="handled"
          initialNumToRender={16} windowSize={7}
          contentContainerStyle={{ paddingHorizontal: space + 4, paddingBottom: 20, flexGrow: 1 }}
          ListEmptyComponent={<View style={styles.empty}>
            <View style={[styles.emptyShape, { backgroundColor: colors.primaryContainer, borderRadius: radius }]}>
              <Icon name="layers-outline" size={30} color={colors.onPrimaryContainer} />
            </View>
            <Text variant="heading">{query || filterCount ? 'Профили не найдены' : 'Профилей пока нет'}</Text>
            {!query && !filterCount && <Button label="Добавить профиль" icon="add" onPress={() => setMenu('add')} />}
          </View>}
          renderItem={({ item, index }) => {
            if ('group' in item) {
              const collapsed = state.collapsed.includes(item.group);
              const toggle = () => setValue((previous) => ({ ...previous, collapsed: toggleValue(previous.collapsed, item.group) }));
              const groupMenu = () => setMenu({ type: 'group', id: item.group });
              return <SubscriptionHeader id={item.group} title={item.title} count={item.count} collapsed={collapsed}
                height={layouts[index].length} subscription={state.subscriptions.find(({ id }) => id === item.group)} preferences={preferences} toggle={toggle} onMenu={groupMenu} />;
            }
            const unified = preferences.subscriptionContainer === 'unified';
            return <View style={{ height: layouts[index].length, flexDirection: 'row', gap: 2, paddingHorizontal: unified ? 3 : 0,
              paddingBottom: item.last && unified ? 3 : 2, backgroundColor: unified
                ? preferences.profileGroupStyle === 'tonal' ? colors.surfaceElevated : colors.surface : undefined,
              borderBottomLeftRadius: item.last ? radius : 0, borderBottomRightRadius: item.last ? radius : 0,
              borderLeftWidth: unified && preferences.profileGroupStyle === 'outlined' ? 1 : 0,
              borderRightWidth: unified && preferences.profileGroupStyle === 'outlined' ? 1 : 0,
              borderBottomWidth: unified && item.last && preferences.profileGroupStyle === 'outlined' ? 1 : 0,
              borderColor: colors.outlineVariant }}>
              {item.profiles.map((profile) => <ProfileCell key={profile.id} profile={profile} preferences={preferences}
                selected={bulk ? bulk.includes(profile.id) : state.selectedId === profile.id} bulk={bulk !== null} last={item.last}
                onSelect={() => select(profile)} onMenu={() => setMenu({ type: 'profile', id: profile.id })}
                onSwipe={(direction) => {
                  const action = direction === 'left' ? preferences.profileSwipeLeft : preferences.profileSwipeRight;
                  if (action === 'favorite') favorite([profile.id]);
                  else if (action === 'ping') startPing([profile.id]);
                  else if (action === 'hide') hide([profile.id]);
                  else setDetail({ type: 'profile', id: profile.id });
                }} />)}
              {preferences.profileLayout === 'grid' && item.profiles.length === 1 && <View style={shared.flex} />}
            </View>;
          }} />
        {preferences.jumpToSelected && selected && !selectedVisible && <View pointerEvents="box-none" style={{ position: 'absolute', right: space + 4, bottom: 36 }}>
          <Button label="К выбранному" icon={(selectedIndex >= 0 ? selectedIndex : selectedGroupIndex) < visibleRows.first ? 'arrow-up' : 'arrow-down'} onPress={jump} />
        </View>}
        {preferences.showLatency && rows.length > 0 && <Text variant="caption" muted style={{ paddingHorizontal: space + 4, paddingBottom: 8 }}>
          {pinging ? `Проверка TCP: ${pingProgress.done}/${pingProgress.total}` : isDemoRuntime ? 'Задержка TCP · демо' : 'TCP до адреса сервера · не проверка VPN'}
        </Text>}
        {pinging && <Button label="Остановить проверку TCP" variant="plain" onPress={stopPing} />}
      </>}

      {menu === 'add' && <ProfileImport onClose={close} notify={notify} onPrepared={({ profiles, subscription }) => {
        setValue((previous) => ({ ...previous, profiles: [...previous.profiles, ...profiles],
          subscriptions: subscription ? [...previous.subscriptions, subscription] : previous.subscriptions }));
      }} />}
      {menu !== 'add' && <Sheet visible={menu !== null} title={menuName} onClose={close} presentation={menu === 'delete' ? 'dialog' : 'sheet'}>
        {menu === 'delete' && <ConfirmationContent detail="Ручные профили будут удалены. Профили из подписок сохранятся."
          actionLabel="Удалить" danger onClose={close}
          onConfirm={() => { setValue((previous) => removeProfiles(previous, pendingDelete)); setBulk(null); }} />}
        {menu === 'sort' && <>
          <View style={shared.wrap}>{(Object.keys(sortOptions) as Sort[]).map((sort) => <Chip key={sort}
            title={sortOptions[sort]} selected={state.sort === sort} onPress={() => { setValue((previous) => ({ ...previous, sort })); close(); }} />)}</View>
          <ActionRow icon="checkbox-outline" label="Выбрать несколько" onPress={() => { setBulk([]); close(); }} />
          <ActionRow icon="pulse-outline" label="Проверить задержку всех профилей" detail={isDemoRuntime ? 'Демо-замер' : undefined}
            onPress={() => { startPing(state.profiles.map(({ id }) => id)); close(); }} />
        </>}
        {menu === 'filters' && <>
          <Text strong>Страна</Text>
          <View style={shared.wrap}>{[...new Set(state.profiles.map(item => item.country).filter((code): code is string => !!code))].sort().map((id) => <Chip key={id} title={countryName(id)}
            selected={filters.country === id} onPress={() => setFilters({ ...filters, country: filters.country === id ? undefined : id })} />)}</View>
          <Text strong>Протокол</Text>
          <View style={shared.wrap}>{protocols.map((kind) => <Chip key={kind} title={kind} selected={filters.protocol === kind}
            onPress={() => setFilters({ ...filters, protocol: filters.protocol === kind ? undefined : kind })} />)}</View>
          {(['transport', 'security'] as const).map(field => {
            const values = [...new Set(state.profiles.map(item => item[field]).filter((value): value is string => !!value))];
            return values.length ? <View key={field} style={{ gap: 8 }}>
              <Text strong>{field === 'transport' ? 'Транспорт' : 'Защита'}</Text>
              <View style={shared.wrap}>{values.map(value => <Chip key={value} title={value} selected={filters[field] === value}
                onPress={() => setFilters({ ...filters, [field]: filters[field] === value ? undefined : value })} />)}</View>
            </View> : null;
          })}
          <Text strong>Подписка</Text>
          <View style={shared.wrap}>{[...state.subscriptions, { id: 'local', name: 'Без подписки' }].map(({ id, name }) => <Chip key={id}
            title={name} selected={filters.subscriptionId === id} onPress={() => setFilters({ ...filters, subscriptionId: filters.subscriptionId === id ? undefined : id })} />)}</View>
          <Input accessibilityLabel="Адрес" value={filters.address ?? ''} placeholder="Адрес" autoCapitalize="none"
            onChangeText={(address) => setFilters({ ...filters, address: address.trim() || undefined })} />
          <Button label="Сбросить фильтры" variant="plain" onPress={() => setFilters({})} />
        </>}
        {profile && typeof menu === 'object' && menu?.type === 'profile' && <>
          <ActionRow icon="information-circle-outline" label="Детали профиля" onPress={() => { setDetail(menu); close(); }} />
          <ActionRow icon="star-outline" label={state.favoriteIds.includes(profile.id) ? 'Убрать из избранного' : 'В избранное'}
            onPress={() => { favorite([profile.id]); close(); }} />
          <ActionRow icon="pulse-outline" label="Проверить задержку TCP" detail={isDemoRuntime ? 'Демо-замер' : undefined} onPress={() => { startPing([profile.id]); close(); }} />
          <ActionRow icon="checkbox-outline" label="Выбрать несколько" onPress={() => { setBulk([profile.id]); close(); }} />
          <ActionRow icon="arrow-up-outline" label="Переместить выше" onPress={() => { reorderProfile(profile, -1); close(); }} />
          <ActionRow icon="arrow-down-outline" label="Переместить ниже" onPress={() => { reorderProfile(profile, 1); close(); }} />
          <ActionRow icon="eye-off-outline" label="Скрыть" onPress={() => { hide([profile.id]); close(); }} />
          {!profile.subscriptionId && <ActionRow icon="trash-outline" label="Удалить" onPress={() => confirmDelete([profile.id])} />}
        </>}
        {typeof menu === 'object' && menu?.type === 'group' && <>
          {subscription && <>
            <ActionRow icon="pin-outline" label={subscription.pinned ? 'Открепить подписку' : 'Закрепить подписку'} onPress={() => {
              setValue((previous) => ({ ...previous, subscriptions: previous.subscriptions.map((item) => item.id === subscription.id ? { ...item, pinned: !item.pinned } : item) })); close();
            }} />
            <ActionRow icon="information-circle-outline" label="Детали подписки" onPress={() => { setDetail(menu); close(); }} />
            <ActionRow icon="refresh-outline" label="Обновить подписку" onPress={() => { startRefresh([subscription.id]); close(); }} />
            <ActionRow icon="create-outline" label="Переименовать" onPress={() => {
              setRenameId(subscription.id); setNewName(subscription.name); setMenu('rename');
            }} />
            {([-1, 1] as const).map((direction) => <ActionRow key={direction} icon={direction < 0 ? 'arrow-up-outline' : 'arrow-down-outline'}
              label={direction < 0 ? 'Переместить выше' : 'Переместить ниже'}
              onPress={() => {
                const index = state.subscriptions.findIndex(({ id }) => id === subscription.id);
                setValue((previous) => ({ ...previous, subscriptions: move(previous.subscriptions, index, direction) }));
                notify('Порядок подписок изменён', () => setValue((previous) => ({
                  ...previous, subscriptions: move(previous.subscriptions,
                    previous.subscriptions.findIndex(({ id }) => id === subscription.id), direction < 0 ? 1 : -1),
                })));
                close();
              }} />)}
          </>}
          <ActionRow icon="pulse-outline" label="Проверить задержку группы" detail={isDemoRuntime ? 'Демо-замер' : undefined}
            onPress={() => {
              startPing(state.profiles.filter((item) => menu.id === 'favorites' ? state.favoriteIds.includes(item.id)
                : (item.subscriptionId ?? 'local') === menu.id).map(({ id }) => id)); close();
            }} />
        </>}
        {menu === 'selection' && bulk && <>
          <ActionRow icon="star-outline" label="Изменить избранное" onPress={() => { favorite(bulk); setBulk(null); close(); }} />
          <ActionRow icon="pulse-outline" label="Проверить задержку TCP" onPress={() => { startPing(bulk); setBulk(null); close(); }} />
          <ActionRow icon="eye-off-outline" label="Скрыть выбранные" onPress={() => { hide(bulk); setBulk(null); close(); }} />
          <ActionRow icon="trash-outline" label="Удалить ручные" onPress={() => confirmDelete(bulk)}
            disabled={!state.profiles.some((item) => bulk.includes(item.id) && item.subscriptionId === null)} />
        </>}
        {menu === 'rename' && <>
          <Input accessibilityLabel="Название подписки" value={newName} onChangeText={setNewName} maxLength={80} />
          <Button label="Сохранить" disabled={!newName.trim()} onPress={() => {
            setValue((previous) => ({ ...previous, subscriptions: previous.subscriptions.map((item) => item.id === renameId
              ? { ...item, name: newName.trim() } : item) })); close();
          }} />
        </>}
      </Sheet>}
    </View></UnloadableContent>
  );
}

const styles = StyleSheet.create({
  toolbar: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingVertical: 6 },
  group: { marginTop: 8, marginBottom: 2, flexDirection: 'row', alignItems: 'center' },
  groupMain: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 13, paddingVertical: 7 },
  profile: { position: 'relative', gap: 2, flexDirection: 'row', borderWidth: 1, alignItems: 'center', marginBottom: 2, borderRadius: 5 },
  profilePress: { flex: 1, alignSelf: 'stretch', flexDirection: 'row', alignItems: 'center', gap: 9, paddingHorizontal: 10, paddingVertical: 5 },
  flag: { width: 31, height: 31, borderRadius: 10, justifyContent: 'center', alignItems: 'center' },
  indicator: { width: 3, height: 25, borderRadius: 2, position: 'absolute', left: 0 },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 28, gap: 14 },
  emptyShape: { width: 64, height: 64, alignItems: 'center', justifyContent: 'center' },
  details: { gap: 8, paddingVertical: 12 },
  detailRow: { flexDirection: 'row', alignItems: 'center', minHeight: 40, gap: 10 },
  detailValue: { flex: 1.1, textAlign: 'right' },
});


