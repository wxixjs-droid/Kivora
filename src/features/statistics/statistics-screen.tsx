import { UnloadableContent } from '../experiments/screen-lifecycle';
import { RetainedScrollView } from '../experiments/retained-scroll';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { Button, Chip, Heading, Icon, IconButton, Sheet, Surface, Text, shared } from '../../components/ui';
import { ProgressBar } from '../../components/selection-controls';
import { ConnectionTimer } from '../../components/connection-timer';
import { useScrollNavigation } from '../../components/scroll-navigation';
import { useTheme } from '../../design/theme';
import type { Subscription } from '../profiles/profile-state';
import type { Preferences, StatisticsModule } from '../settings/settings-state';
import { demoSessions, filterHistory, formatBytes, formatRate, getLocalSeries, getVisibleModules, periodNames, reasons,
  sourceFor, type LocalSession, type Period, type Reason, type Source } from './model';
import { TrafficChart } from './traffic-chart';
import { isDemoRuntime } from '../../adapters/native-connection';
import type { TrafficStats } from '@cloud2303/react-native-singbox';
import { useExperiments } from '../experiments/experiment-context';
import { runtimePreferences } from '../experiments/feature-flags';

type Props = {
  subscriptions: (Subscription & { count: number })[];
  localFixture: boolean;
  sessions: readonly LocalSession[];
  preferences: Preferences;
  active: boolean;
  live?: { sourceId: string | null; startedAt: number; profile: string };
  requestedSource: { id: string; request: number } | null;
  traffic?: TrafficStats | null;
  onCollapsedChange: (modules: StatisticsModule[]) => void;
};

const periods = Object.keys(periodNames) as Period[];
const chartNames = { bar: 'Столбцы', line: 'Линия', area: 'Область' };

export function StatisticsScreen({ subscriptions, localFixture, sessions, preferences, active, live, requestedSource, traffic, onCollapsedChange }: Props) {
  const { colors, space } = useTheme();
  const { report, fast } = useScrollNavigation();
  const runtime = useExperiments();
  const effectiveInterval = runtimePreferences(preferences, runtime.signals, runtime.safeMode).interval;
  const [source, setSource] = useState<Source>(() => requestedSource ? sourceFor(requestedSource.id) : 'all');
  const [picker, setPicker] = useState(false);
  const [period, setPeriod] = useState<Period>('7d');
  const [history, setHistory] = useState(false);
  const [historyFilter, setHistoryFilter] = useState(false);
  const [historySource, setHistorySource] = useState<Source>('all');
  const [historyPeriod, setHistoryPeriod] = useState<Period>('all');
  const [historyReason, setHistoryReason] = useState<Reason | 'all'>('all');
  const [expanded, setExpanded] = useState<string>();
  const [clock, setClock] = useState(() => ({ time: Date.now(), tick: 0 }));
  const [fixtureTime] = useState(Date.now);
  const now = sessions.reduce((last, session) => Math.max(last, session.endedAt),
    Math.max(clock.time, live?.startedAt ?? 0));
  const { tick } = clock;
  const demoIds = subscriptions.filter(({ demo }) => demo).map(({ id }) => id).join('|');
  const fixture = useMemo(() => isDemoRuntime ? demoSessions(fixtureTime, demoIds ? demoIds.split('|') : [], localFixture) : [], [demoIds, fixtureTime, localFixture]);
  const allSessions = useMemo(() => [...fixture, ...sessions], [fixture, sessions]);
  const selected = subscriptions.find(({ id }) => source === sourceFor(id));
  const effective = source === 'all' || source === 'local' || selected ? source : 'all';
  const { buckets, totals, distribution } = useMemo(() => getLocalSeries(allSessions, effective, period, now),
    [allSessions, effective, period, now]);
  const shown = useMemo(() => getVisibleModules(preferences.statisticsOrder, preferences.hiddenStatistics),
    [preferences.statisticsOrder, preferences.hiddenStatistics]);
  const liveVisible = !!live && (effective === 'all' || effective === sourceFor(live.sourceId));
  const sources: { id: Source; title: string }[] = [
    { id: 'all', title: 'Все профили' }, ...subscriptions.map(({ id, name }) => ({ id: sourceFor(id), title: name })),
    { id: 'local', title: 'Без подписки' },
  ];
  const sourceName = (id: Source) => sources.find((item) => item.id === id)?.title ?? 'Подписка';

  useEffect(() => {
    if (!active || fast || history || !liveVisible || !shown.some((key) => (key === 'speed' || key === 'session') && !preferences.collapsedStatistics.includes(key))) return;
    const timer = setInterval(() => setClock((previous) => ({ tick: previous.tick + 1, time: Date.now() })), effectiveInterval);
    return () => clearInterval(timer);
  }, [active, fast, history, liveVisible, preferences.collapsedStatistics, effectiveInterval, shown]);

  const quota = selected?.provider;
  const quotaAvailable = quota?.usedBytes !== undefined && !!quota.limitBytes;
  const consumption = quotaAvailable ? Math.min(1, quota.usedBytes! / quota.limitBytes!) : 0;
  const elapsed = live ? Math.max(0, Math.floor((now - live.startedAt) / 1000)) : 0;
  const sessionDuration = `${(`${Math.floor(elapsed / 3600)}`).padStart(2, '0')}:${(`${Math.floor(elapsed / 60) % 60}`).padStart(2, '0')}:${(`${elapsed % 60}`).padStart(2, '0')}`;

  function speed(upload: boolean) {
    const multiplier = upload ? 0.27 : 1;
    const rate = liveVisible ? isDemoRuntime ? (409000 + (tick * 37 % 80) * 5100) * multiplier
      : traffic ? upload ? traffic.uplink : traffic.downlink : undefined : undefined;
    const path = Array.from({ length: 10 }, (_, index) =>
      `${index * 12} ${liveVisible ? 25 - ((index * 11 + tick * 3) % 22) * (upload ? 0.65 : 1) : 25}`,
    );
    const Container = preferences.metricPairLayout === 'combined' ? View : Surface;
    return <Container style={shared.flex}>
      <View style={shared.row}>
        <Icon name={upload ? 'arrow-up-outline' : 'arrow-down-outline'} size={17} color={upload ? colors.tertiary : colors.primary} />
        <Text variant="caption" muted>{upload ? 'Отдача' : 'Приём'}</Text>
      </View>
      <Text strong>{rate === undefined ? '—' : formatRate(rate, preferences.speedUnits)}</Text>
      <Svg width="100%" height={29} viewBox="0 0 108 29" preserveAspectRatio="none">
        {isDemoRuntime && <Path d={`M ${path.join(' L ')}`} fill="none" stroke={upload ? colors.tertiary : colors.primary} strokeWidth={1.6} />}
      </Svg>
    </Container>;
  }

  const cards = {
    quota: selected ? <Surface importance="primary">
      <View style={styles.between}>
        {selected.demo && <Text variant="caption" muted>Демо</Text>}
      </View>
      <Text variant="display" style={{ fontSize: 30, color: colors.primary }}>
        {quota?.usedBytes !== undefined ? formatBytes(quota.usedBytes) : 'Неизвестно'}
      </Text>
      {quotaAvailable && <>
        <Text variant="caption" muted>из {formatBytes(quota.limitBytes)}</Text>
        <ProgressBar value={consumption} label="Квота провайдера" />
      </>}
      {quota?.limitBytes === 0 && <Text variant="caption" muted>Безлимит</Text>}
      <View style={styles.between}>
        <Text variant="caption" muted>Срок: {quota?.expiresAt === 0 ? 'без срока' : quota?.expiresAt ? new Date(quota.expiresAt).toLocaleDateString('ru') : 'неизвестен'}</Text>
        <Text variant="caption" muted>Профили: {selected.count}</Text>
      </View>
    </Surface> : null,
    traffic: <Surface>
      <View style={styles.between}>
        {isDemoRuntime && <Text variant="caption" muted>Демо</Text>}
      </View>
      <View style={shared.wrap}>{periods.map((item) => <Chip key={item} title={periodNames[item]} selected={period === item}
        onPress={() => setPeriod(item)} />)}</View>
      <View style={styles.totals}>
        <Text strong variant="heading" style={{ color: colors.primary }}>
          {buckets.some(({ samples }) => samples) ? formatBytes(totals.rxBytes + totals.txBytes) : '—'}
        </Text>
        <Text variant="caption" muted>{chartNames[preferences.chartStyle]}</Text>
      </View>
      <View style={styles.speed}>
        {preferences.metricPairLayout === 'combined' ? <Surface style={[shared.row, shared.flex]}>
          <View style={shared.flex}><Text variant="caption" muted>↓ Приём</Text><Text strong>{buckets.some(({ samples }) => samples) ? formatBytes(totals.rxBytes) : '—'}</Text></View>
          <View style={shared.flex}><Text variant="caption" muted>↑ Отдача</Text><Text strong>{buckets.some(({ samples }) => samples) ? formatBytes(totals.txBytes) : '—'}</Text></View>
        </Surface> : <>
          <Surface style={shared.flex}><Text variant="caption" muted>↓ Приём</Text><Text strong>{buckets.some(({ samples }) => samples) ? formatBytes(totals.rxBytes) : '—'}</Text></Surface>
          <Surface style={shared.flex}><Text variant="caption" muted>↑ Отдача</Text><Text strong>{buckets.some(({ samples }) => samples) ? formatBytes(totals.txBytes) : '—'}</Text></Surface>
        </>}
      </View>
      <TrafficChart key={`${effective}/${period}`} cacheKey={`${effective}/${period}`} buckets={buckets} chart={preferences.chartStyle} period={period} barLayout={preferences.barLayout} />
      {effective === 'all' && distribution.length > 0 && <View style={{ gap: 6, marginTop: 5 }}>
        {distribution.map((item) => <View key={item.source} style={styles.between}>
          <Text variant="caption" muted>{sourceName(item.source)}</Text><Text variant="caption" strong>{formatBytes(item.bytes)}</Text>
        </View>)}
      </View>}
    </Surface>,
    speed: <View style={{ gap: 6 }}>
      {isDemoRuntime && <Text variant="caption" muted>Демо</Text>}
      {preferences.metricPairLayout === 'combined' ? <Surface style={styles.speed}>{speed(false)}{speed(true)}</Surface> : <View style={styles.speed}>{speed(false)}{speed(true)}</View>}
    </View>,
    session: <Surface>
      {liveVisible && live ? <><Text muted variant="label">{live.profile}</Text><ConnectionTimer value={sessionDuration} /></> : <Text muted variant="label">Активной сессии нет</Text>}
    </Surface>,
    history: <Pressable accessibilityRole="button" onPress={() => { setHistorySource(effective); setHistory(true); }}>
      <Surface style={shared.row}>
        <Icon name="time-outline" size={23} color={colors.primary} />
        <Text strong style={shared.flex}>История подключений</Text>
        <Icon name="chevron-forward" size={18} color={colors.onSurfaceVariant} />
      </Surface>
    </Pressable>,
  };

  const matching = history ? filterHistory(allSessions, { source: historySource, period: historyPeriod, reason: historyReason }, preferences.retention, now) : [];
  const dayGroups = new Map<string, LocalSession[]>();
  matching.forEach((session) => {
    const date = new Date(session.startedAt).toLocaleDateString('ru', { day: 'numeric', month: 'long', year: 'numeric' });
    const day = dayGroups.get(date) ?? [];
    day.push(session);
    dayGroups.set(date, day);
  });

  return <UnloadableContent><View style={shared.flex}>
    <Heading title={history ? 'История подключений' : 'Статистика'} onBack={history ? () => setHistory(false) : undefined}
      end={history ? <IconButton name="filter-outline" label="Фильтры истории" onPress={() => setHistoryFilter(true)} /> : undefined} />
    <RetainedScrollView retentionKey={history ? 'statistics/history' : 'statistics/main'} key={history ? 'history' : 'main'} onScroll={(event) => report('statistics', event.nativeEvent.contentOffset.y)} scrollEventThrottle={64} contentContainerStyle={[styles.content, { paddingHorizontal: space + 4 }]}>
      {history ? <>
        {dayGroups.size === 0 && <Surface><Text variant="heading">Подключений нет</Text>
          <Text muted>За выбранный период с такими фильтрами нет сессий.</Text></Surface>}
        {[...dayGroups].map(([day, items]) => <View key={day} style={styles.group}>
          <Text strong variant="label" muted>{day}</Text>
          {items.map((item) => <Surface key={item.id}>
            <Pressable accessibilityRole="button" accessibilityState={{ expanded: expanded === item.id }}
              onPress={() => setExpanded(expanded === item.id ? undefined : item.id)} style={[shared.row, styles.historyRow]}>
              <View style={shared.flex}>
                <Text strong>{item.profile}</Text>
                <Text variant="caption" muted>{reasons[item.reason]}{item.fixture || isDemoRuntime ? ' · демо' : ''}</Text>
              </View>
              <Icon name={expanded === item.id ? 'chevron-up' : 'chevron-down'} size={18} color={colors.onSurfaceVariant} />
            </Pressable>
            {expanded === item.id && <View style={styles.group}>
              <Text variant="label">Начало: {new Date(item.startedAt).toLocaleTimeString('ru')}</Text>
              <Text variant="label">Конец: {new Date(item.endedAt).toLocaleTimeString('ru')}</Text>
              <Text variant="label">↓ {formatBytes(item.rxBytes)}   ↑ {formatBytes(item.txBytes)}</Text>
            </View>}
          </Surface>)}
        </View>)}
      </> : <>
        <Surface style={{ gap: 2, paddingVertical: 6 }}>
          <Pressable accessibilityRole="button" accessibilityState={{ expanded: picker }} onPress={() => setPicker(!picker)}
            style={styles.selector}>
            <View style={[styles.sourceIcon, { backgroundColor: colors.secondaryContainer }]}>
              <Icon name="albums-outline" size={19} color={colors.onSecondaryContainer} />
            </View>
            <View style={shared.flex}><Text variant="caption" muted>Источник</Text><Text strong>{sourceName(effective)}</Text></View>
            <Icon name={picker ? 'chevron-up' : 'chevron-down'} size={20} color={colors.onSurfaceVariant} />
          </Pressable>
          {picker && sources.map((item) => <Pressable key={item.id} accessibilityRole="button" accessibilityLabel={item.title}
            accessibilityState={{ selected: effective === item.id }} style={styles.sourceRow}
            onPress={() => { setSource(item.id); setPicker(false); }}>
            <Text variant="label" strong={effective === item.id} style={shared.flex}>{item.title}</Text>
            {effective === item.id && <Icon name="checkmark" size={18} color={colors.primary} />}
          </Pressable>)}
        </Surface>
        {shown.map((key) => cards[key] && <View key={key} style={{ gap: 5 }}>
          <Pressable accessibilityRole="button" accessibilityLabel={`${preferences.collapsedStatistics.includes(key) ? 'Развернуть' : 'Свернуть'}: ${{ quota: 'Квота провайдера', traffic: 'Локальный трафик', speed: 'Текущая скорость', session: 'Текущая сессия', history: 'История подключений' }[key]}`}
            accessibilityState={{ expanded: !preferences.collapsedStatistics.includes(key) }} style={[shared.row, { minHeight: 44, paddingHorizontal: 5 }]}
            onPress={() => onCollapsedChange(preferences.collapsedStatistics.includes(key) ? preferences.collapsedStatistics.filter((module) => module !== key) : [...preferences.collapsedStatistics, key])}>
            <Text strong style={shared.flex}>{{ quota: 'Квота провайдера', traffic: 'Локальный трафик', speed: 'Текущая скорость', session: 'Текущая сессия', history: 'История подключений' }[key]}</Text>
            <Icon name={preferences.collapsedStatistics.includes(key) ? 'chevron-down' : 'chevron-up'} size={18} color={colors.onSurfaceVariant} />
          </Pressable>
          {preferences.collapsedStatistics.includes(key) ? <Surface><Text muted variant="label">{
            key === 'traffic' ? buckets.some(({ samples }) => samples) ? formatBytes(totals.rxBytes + totals.txBytes) : 'Нет измерений'
              : key === 'quota' ? quotaAvailable ? `${formatBytes(quota.usedBytes)} / ${formatBytes(quota.limitBytes)}` : quota?.limitBytes === 0 ? 'Безлимит' : 'Квота неизвестна'
                : key === 'session' ? liveVisible ? sessionDuration : 'Нет активной сессии'
                  : key === 'speed' ? liveVisible && traffic ? `↓ ${formatRate(traffic.downlink, preferences.speedUnits)} · ↑ ${formatRate(traffic.uplink, preferences.speedUnits)}` : 'Нет измерений'
                    : `Сессий: ${allSessions.filter((session) => effective === 'all' || sourceFor(session.sourceId) === effective).length}`
          }</Text></Surface> : cards[key]}
        </View>)}
        {shown.length === 0 && <Surface><Text muted>Все модули скрыты. Их можно включить в настройках оформления.</Text></Surface>}
      </>}
    </RetainedScrollView>
    <Sheet visible={historyFilter} title="Фильтры истории" onClose={() => setHistoryFilter(false)}>
      <Text strong>Период</Text>
      <View style={shared.wrap}>{periods.map((item) => <Chip key={item} title={periodNames[item]} selected={historyPeriod === item}
        onPress={() => setHistoryPeriod(item)} />)}</View>
      <Text strong>Источник</Text>
      <View style={shared.wrap}>{sources.map((item) => <Chip key={item.id} title={item.title} selected={historySource === item.id}
        onPress={() => setHistorySource(item.id)} />)}</View>
      <Text strong>Причина завершения</Text>
      <View style={shared.wrap}>{(['all', ...Object.keys(reasons)] as (Reason | 'all')[]).map((reason) => <Chip key={reason}
        title={reason === 'all' ? 'Все причины' : reasons[reason]} selected={reason === historyReason}
        onPress={() => setHistoryReason(reason)} />)}</View>
      <Button label="Готово" onPress={() => setHistoryFilter(false)} />
    </Sheet>
  </View></UnloadableContent>;
}

const styles = StyleSheet.create({
  content: { gap: 12, paddingVertical: 9, paddingBottom: 22 },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' },
  selector: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 58, paddingVertical: 5 },
  sourceIcon: { width: 42, height: 42, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  sourceRow: { minHeight: 45, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 8 },
  meter: { height: 8, borderRadius: 6, overflow: 'hidden', marginTop: 4, marginBottom: 2 },
  totals: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 7, flexWrap: 'wrap' },
  speed: { flexDirection: 'row', gap: 7 },
  group: { gap: 8 },
  historyRow: { minHeight: 44 },
});
