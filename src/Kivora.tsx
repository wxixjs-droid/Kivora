import NetInfo from '@react-native-community/netinfo';
import * as Haptics from 'expo-haptics';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider, SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { type ConnectionState } from './adapters/connection';
import { createConnection, isDemoRuntime } from './adapters/native-connection';
import { readSecret } from './adapters/secure-config';
import type { Outbound } from './adapters/subscription-parser';
import { useNativeTraffic } from './adapters/use-native-traffic';
import { Navigation } from './components/navigation';
import { MotionContent } from './components/motion-content';
import { StartupGate } from './components/startup-gate';
import { ScrollNavigationProvider, useScrollNavigation } from './components/scroll-navigation';
import { ExperimentProvider } from './features/experiments/experiment-context';
import { LaunchRecoveryGate } from './features/experiments/launch-recovery-gate';
import { InteractiveTabsProvider } from './features/experiments/interactive-tabs';
import { TabPane } from './features/experiments/tab-pane';
import { Text, type Notify } from './components/ui';
import { ThemeProvider, useTheme } from './design/theme';
import { isTab, type Tab } from './domain/tabs';
import { HomeScreen } from './features/home/home-screen';
import { ProfilesScreen } from './features/profiles/profiles-screen';
import { initialProfiles } from './features/profiles/profile-state';
import { useProfiles } from './features/profiles/use-profiles';
import { Onboarding } from './features/settings/onboarding';
import { SettingsScreen } from './features/settings/settings-screen';
import { initialSettings, type Preferences } from './features/settings/settings-state';
import { useSettings } from './features/settings/use-settings';
import type { LocalSession } from './features/statistics/model';
import { StatisticsScreen } from './features/statistics/statistics-screen';
import { usePersistentState } from './state/use-persistent-state';

type Message = { text: string; undo?: () => void };
type Log = { time: number; message: string; error?: boolean };

const noSessions: LocalSession[] = [];
const noLogs: Log[] = [];

function recoverTab(value: string | null): Tab {
  try {
    const tab: unknown = JSON.parse(value ?? 'null');
    return isTab(tab) ? tab : 'home';
  } catch {
    return 'home';
  }
}

function recoverArray<T>(json: string | null, valid: (row: unknown) => row is T): T[] {
  try {
    const data: unknown = JSON.parse(json ?? 'null');
    return Array.isArray(data) ? data.filter(valid) : [];
  } catch {
    return [];
  }
}

const recoverHistory = (json: string | null) => recoverArray(json, (row): row is LocalSession => {
  const item = row as Partial<LocalSession> | null;
  return !!item && typeof item.id === 'string' && typeof item.profile === 'string'
    && (item.sourceId === null || typeof item.sourceId === 'string')
    && typeof item.startedAt === 'number' && typeof item.endedAt === 'number' && item.endedAt >= item.startedAt
    && (item.reason === 'manual' || item.reason === 'switch' || item.reason === 'network' || item.reason === 'error');
});
const recoverLogs = (json: string | null) => recoverArray(json, (row): row is Log => {
  const item = row as Partial<Log> | null;
  return !!item && typeof item.time === 'number' && typeof item.message === 'string' && item.message.length <= 120;
});

const logMessages: Record<ConnectionState['phase'], string> = {
  connecting: 'Запрошено демоподключение', connected: 'Адаптер подтвердил демоподключение',
  reconnecting: 'Запрошено демопереподключение', disconnecting: 'Запрошено демоотключение',
  disconnected: 'Демоподключение завершилось', error: 'Ошибка демоподключения',
};
const intensities = { light: Haptics.ImpactFeedbackStyle.Light, medium: Haptics.ImpactFeedbackStyle.Medium, heavy: Haptics.ImpactFeedbackStyle.Heavy };

export function Kivora() {
  return <GestureHandlerRootView style={styles.flex}>
    <SafeAreaProvider><LaunchRecoveryGate>{(safeMode) => <App safeMode={safeMode} />}</LaunchRecoveryGate></SafeAreaProvider>
  </GestureHandlerRootView>;
}

function App({ safeMode }: { safeMode: boolean }) {
  const settings = useSettings();
  const profiles = useProfiles();
  const navigation = usePersistentState<Tab>('kivora.tab', 'home', recoverTab);
  const history = usePersistentState('kivora.history', noSessions, recoverHistory);
  const diagnostics = usePersistentState('kivora.diagnostics', noLogs, recoverLogs);
  const [currentTab, setTab] = useState<Tab | null>(null);
  const [offline, setOffline] = useState(false);
  const [networkKnown, setNetworkKnown] = useState(false);
  const [diagnosticsRequest, setDiagnosticsRequest] = useState(0);
  const [requestedSource, setRequestedSource] = useState<{ id: string; request: number } | null>(null);
  const [message, setMessage] = useState<Message | null>(null);
  const profileSnapshot = useRef(profiles.state.profiles);
  const vpnSnapshot = useRef(settings.preferences.vpn);
  useEffect(() => { profileSnapshot.current = profiles.state.profiles; }, [profiles.state.profiles]);
  useEffect(() => { vpnSnapshot.current = settings.preferences.vpn; }, [settings.preferences.vpn]);
  // The resolver is invoked only by connect(), after render and persistence hydration.
  // eslint-disable-next-line react-hooks/refs
  const [adapter] = useState(() => createConnection(async (id) => {
    const ref = profileSnapshot.current.find((item) => item.id === id)?.secretRef;
    if (!ref) throw new Error('No stored configuration');
    return JSON.parse(await readSecret(ref)) as Outbound;
  }, () => vpnSnapshot.current));
  const connection = useSyncExternalStore(adapter.subscribe, adapter.getState, adapter.getState);
  const traffic = useNativeTraffic(connection.phase === 'connected', connection.startedAt);
  const trafficSnapshot = useRef<{ startedAt?: number; stats: NonNullable<typeof traffic> } | null>(null);
  useEffect(() => {
    if (traffic) trafficSnapshot.current = { startedAt: connection.startedAt, stats: traffic };
  }, [traffic, connection.startedAt]);
  const automatic = useRef(false);
  const resumeAfterNetwork = useRef<string | null>(null);
  const messageTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const previousSelection = useRef<string | null>(null);
  const p = settings.preferences;
  const tab = currentTab ?? (!safeMode && p.restoreLastTab && settings.state.onboardingDone ? navigation.value : 'home');
  const storeTab = navigation.setValue;
  const storeHistory = history.setValue;
  const storeLogs = diagnostics.setValue;

  const notify: Notify = useCallback((text, undo) => {
    if (messageTimer.current) clearTimeout(messageTimer.current);
    const value = { text, undo };
    setMessage(value);
    messageTimer.current = setTimeout(() => setMessage((current) => current === value ? null : current), undo ? 5000 : 3000);
  }, []);

  useEffect(() => () => { if (messageTimer.current) clearTimeout(messageTimer.current); }, []);
  const haptic = useCallback((event: keyof Preferences['hapticEvents']) => {
    if (Platform.OS === 'web' || !p.haptics || !p.hapticEvents[event]) return;
    if (event === 'error') void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
    else if (event === 'selection') void Haptics.selectionAsync().catch(() => {});
    else void Haptics.impactAsync(intensities[p.hapticIntensity]).catch(() => {});
  }, [p.haptics, p.hapticEvents, p.hapticIntensity]);

  const changeTab = useCallback((next: Tab) => {
    if (next === tab) return;
    haptic('selection');
    setTab(next);
    storeTab(next);
  }, [haptic, storeTab, tab]);

  useEffect(() => NetInfo.addEventListener((state) => {
    const noInternet = state.isConnected === false || state.isInternetReachable === false;
    adapter.setOffline(noInternet);
    setOffline(noInternet);
    if (state.isConnected !== null) setNetworkKnown(true);
  }), [adapter]);

  useEffect(() => adapter.subscribe((next, previous) => {
    if (next === previous) return;
    const time = Date.now();
    const isNetworkLoss = next.endReason === 'network';
    storeLogs((existing) => [{
      time, message: isNetworkLoss ? 'Подключение прервано: сеть недоступна'
        : isDemoRuntime ? logMessages[next.phase] : {
          connecting: 'Запрошено подключение', connected: 'VPN подключён', reconnecting: 'Переподключение',
          disconnecting: 'Отключение', disconnected: 'VPN отключён',
          error: next.nativeCode ? `Ошибка VPN: ${next.nativeCode}` : 'Ошибка VPN. Проверьте конфигурацию и права подписи.',
        }[next.phase],
      error: next.phase === 'error' || isNetworkLoss,
    }, ...existing].slice(0, 100));
    if ((next.phase === 'disconnected' || next.phase === 'error' || next.phase === 'reconnecting')
      && previous.startedAt !== undefined) {
      const current = profiles.state.profiles.find((item) => item.id === previous.profileId);
      const session: LocalSession = {
        id: `session-${previous.startedAt}-${time}`, sourceId: current?.subscriptionId ?? null,
        profile: current?.name ?? 'Профиль', startedAt: previous.startedAt, endedAt: time,
        reason: next.endReason ?? 'manual',
        rxBytes: trafficSnapshot.current?.startedAt === previous.startedAt ? trafficSnapshot.current?.stats.downlinkTotal : undefined,
        txBytes: trafficSnapshot.current?.startedAt === previous.startedAt ? trafficSnapshot.current?.stats.uplinkTotal : undefined,
      };
      storeHistory((existing) => [session, ...existing]);
    }
    if (isNetworkLoss && previous.profileId && previous.phase !== 'disconnecting') {
      resumeAfterNetwork.current = previous.profileId;
      if (p.notifications.connectionLost) notify('Сеть недоступна');
    }
    if (next.phase === 'error') haptic('error');
    if (next.phase === 'connected') {
      haptic('connect');
      if (p.notifications.connectionSuccess) notify(isDemoRuntime ? 'Демо VPN подключён' : 'VPN подключён');
    }
    if (next.phase === 'disconnected' && next.endReason === 'manual') haptic('disconnect');
  }), [adapter, haptic, notify, p.notifications, profiles.state.profiles, storeHistory, storeLogs]);

  useEffect(() => {
    const selected = profiles.state.selectedId;
    const before = previousSelection.current;
    previousSelection.current = selected;
    if (selected === null && before && profiles.ready) {
      resumeAfterNetwork.current = null;
      adapter.disconnect(true);
      if (!profiles.state.profiles.some(({ id }) => id === before)) notify('Сервер недоступен');
    }
  }, [adapter, notify, profiles.ready, profiles.state.profiles, profiles.state.selectedId]);

  useEffect(() => {
    if (!settings.state.onboardingDone || !settings.ready || !profiles.ready || !networkKnown || offline) return;
    const selected = profiles.state.selectedId;
    if (!automatic.current) {
      automatic.current = true;
      if (selected && p.autoConnect) adapter.connect(selected);
    }
    if (resumeAfterNetwork.current) {
      if (selected === resumeAfterNetwork.current && p.autoReconnect) adapter.connect(selected);
      resumeAfterNetwork.current = null;
    }
  }, [adapter, networkKnown, offline, p.autoConnect, p.autoReconnect, profiles.ready, profiles.state.selectedId,
    settings.ready, settings.state.onboardingDone]);

  const selectProfile = (id: string) => {
    if (profiles.state.selectedId === id) return;
    haptic('selection');
    profiles.setValue((previous) => ({ ...previous, selectedId: id }));
    if (connection.phase === 'connected' || connection.phase === 'connecting' || connection.phase === 'reconnecting') adapter.connect(id);
  };
  const toggleConnection = () => {
    haptic('press');
    if (connection.phase === 'connecting' || connection.phase === 'reconnecting') adapter.cancel();
    else if (connection.phase === 'connected') {
      resumeAfterNetwork.current = null;
      adapter.disconnect();
    } else if (profiles.selected && !offline && connection.phase !== 'disconnecting') {
      adapter.connect(profiles.selected.id);
    }
  };
  const subscriptions = useMemo(() => profiles.state.subscriptions.map((sub) => ({
    ...sub, count: profiles.state.profiles.filter(({ subscriptionId }) => subscriptionId === sub.id).length,
  })), [profiles.state.profiles, profiles.state.subscriptions]);
  const live = connection.phase === 'connected' && connection.startedAt !== undefined && profiles.selected
    ? { sourceId: profiles.selected.subscriptionId, startedAt: connection.startedAt, profile: profiles.selected.name } : undefined;
  const ready = settings.ready && navigation.ready && profiles.ready && diagnostics.ready && history.ready;
  const onboarding = ready && !settings.state.onboardingDone;

  return <ExperimentProvider preferences={p} safeMode={safeMode} ready={ready}>
    <ThemeProvider preferences={p} tab={tab}>
    <InteractiveTabsProvider tab={tab} onChange={changeTab}>
    <ScrollNavigationProvider tab={tab} enabled={p.hideNavigationOnScroll}>
    <StartupGate ready={ready}>
    <Frame ready={ready} onboarding={onboarding} message={message} position={p.snackbarPosition}
      tab={tab} onTab={changeTab} preferences={p} dismiss={() => setMessage(null)}>
      {ready && (onboarding
        ? <Onboarding model={settings} notify={notify} onOpenProfiles={() => changeTab('profiles')} />
        : <>
          <TabPane tab="home" active={tab === 'home'} density={p.tabDensity.home ?? p.density}>
            <HomeScreen preferences={p} connection={connection} profile={profiles.selected} offline={offline} demo={isDemoRuntime}
              onToggle={toggleConnection} onProfiles={() => changeTab('profiles')} onDiagnostics={() => {
                setDiagnosticsRequest((value) => value + 1); changeTab('settings');
              }} />
          </TabPane>
          <TabPane tab="profiles" active={tab === 'profiles'} density={p.tabDensity.profiles ?? p.density}>
            <ProfilesScreen model={profiles} preferences={p} offline={offline} onSelect={selectProfile} notify={notify}
              vpnBusy={['connecting', 'connected', 'reconnecting', 'disconnecting'].includes(connection.phase)}
              onOpenStatistics={(id) => {
                setRequestedSource((previous) => ({ id, request: (previous?.request ?? 0) + 1 }));
                changeTab('statistics');
              }} />
          </TabPane>
          <TabPane tab="statistics" active={tab === 'statistics'} density={p.tabDensity.statistics ?? p.density}>
            <StatisticsScreen key={requestedSource?.request ?? 0} subscriptions={subscriptions}
              onCollapsedChange={(modules) => settings.update('collapsedStatistics', modules)}
              localFixture={profiles.state.profiles.some(({ id }) => id === 'demo-local')}
              active={tab === 'statistics'} sessions={history.value} live={live}
              traffic={traffic}
              preferences={p} requestedSource={requestedSource} />
          </TabPane>
          <TabPane tab="settings" active={tab === 'settings'} density={p.tabDensity.settings ?? p.density}>
            <SettingsScreen model={settings} notify={notify} diagnosticsRequest={diagnosticsRequest} logs={diagnostics.value}
              storageInfo={{ profiles: profiles.state.profiles.length, history: history.value.length, diagnostics: diagnostics.value.length }}
              onClearLogs={() => { diagnostics.setValue(noLogs); notify('Журнал очищен'); }}
              onClearHistory={() => { history.setValue(noSessions); notify('История очищена'); }} onResetData={() => {
                adapter.disconnect(true);
                previousSelection.current = null;
                resumeAfterNetwork.current = null;
                profiles.setValue({ ...initialProfiles(), profiles: [], subscriptions: [], favoriteIds: [], collapsed: [] });
                history.setValue(noSessions);
                diagnostics.setValue(noLogs);
                settings.setState(initialSettings);
                setTab('home');
                storeTab('home');
              }} />
          </TabPane>
        </>)}
    </Frame>
    </StartupGate>
    </ScrollNavigationProvider>
  </InteractiveTabsProvider></ThemeProvider></ExperimentProvider>;
}

function Frame({ ready, onboarding, message, dismiss, tab, onTab, preferences, position, children }: {
  ready: boolean; onboarding: boolean; tab: Tab; onTab: (tab: Tab) => void; preferences: Preferences;
  message: Message | null; position: Preferences['snackbarPosition']; dismiss: () => void; children: ReactNode;
}) {
  const { colors, dark } = useTheme();
  const { fast } = useScrollNavigation();
  const { bottom } = useSafeAreaInsets();
  return <View testID={fast ? 'scroll-performance-simplified' : 'scroll-performance-normal'} style={[styles.backdrop, { backgroundColor: colors.background }]}>
    <StatusBar style={dark ? 'light' : 'dark'} />
    <SafeAreaView edges={['top', 'left', 'right']} style={[styles.app, { backgroundColor: colors.background }]}>
      {ready ? <View style={[styles.flex, { overflow: 'hidden' }]}>{children}</View>
        : <View style={styles.splash}><Text variant="display">Kivora</Text></View>}
      {ready && !onboarding && <Navigation tab={tab} onChange={onTab} preferences={preferences} />}
      <View style={{ height: Math.max(bottom, Platform.OS === 'web' ? 8 : 0),
        backgroundColor: ready && !onboarding && preferences.navigation === 'standard' ? colors.surfaceContainer : colors.background }} />
      {message && <View pointerEvents="box-none" style={[styles.snackAnchor, position === 'top'
        ? { top: 72 } : { bottom: Math.max(bottom, 8) + (onboarding ? 60 : 70) }]}>
        <MotionContent key={message.text} accessibilityLiveRegion="polite" style={[styles.snack, { backgroundColor: colors.inverse }]}>
          <Text variant="label" style={[sharedFlex, { color: colors.onInverse }]}>{message.text}</Text>
          {message.undo && <Pressable accessibilityRole="button" onPress={() => { dismiss(); message.undo?.(); }} style={styles.undo}>
            <Text variant="label" strong style={{ color: colors.inversePrimary }}>Отменить</Text>
          </Pressable>}
        </MotionContent>
      </View>}
    </SafeAreaView>
  </View>;
}

const sharedFlex = { flex: 1 };

const styles = StyleSheet.create({
  flex: { flex: 1, minHeight: 0 },
  hidden: { display: 'none' },
  backdrop: { flex: 1, alignItems: 'center' },
  app: { width: '100%', maxWidth: Platform.OS === 'web' ? 520 : undefined, flex: 1 },
  splash: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  snackAnchor: { position: 'absolute', left: 16, right: 16, alignItems: 'center' },
  snack: { flexDirection: 'row', gap: 7, minHeight: 48, borderRadius: 13, paddingHorizontal: 13,
    paddingVertical: 5, alignItems: 'center', maxWidth: '100%' },
  undo: { justifyContent: 'center', minHeight: 44, paddingHorizontal: 5 },
});
