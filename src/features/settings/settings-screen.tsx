import { UnloadableContent } from '../experiments/screen-lifecycle';
import { RetainedScrollView } from '../experiments/retained-scroll';
import * as Clipboard from 'expo-clipboard';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { Linking, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { ActionRow, Button, ConfirmationDialog, Heading, Surface, Text, shared, type IconName, type Notify } from '../../components/ui';
import { useTheme } from '../../design/theme';
import { AppearancePreview, AppearanceSections, themeNames } from './appearance';
import { Choice, Range, Section, SettingsRow, Toggle } from './controls';
import { performanceOptions } from './onboarding';
import { Presets } from './presets';
import { defaultPreferences, resetSettings, type Preferences } from './settings-state';
import type { SettingsModel } from './use-settings';
import { Widgets } from './widget-preview';
import { MotionContent } from '../../components/motion-content';
import { SettingsSearch } from '../../components/settings-search';
import { VpnSettings } from './vpn-settings';
import { isDemoRuntime } from '../../adapters/native-connection';
import { ComponentSettings, componentPages, type ComponentPage } from './component-settings';
import { useScrollNavigation } from '../../components/scroll-navigation';
import { ChangedSettings } from './changed-settings';
import { ExperimentSettings } from './experiment-settings';

type Log = { time: number; message: string; error?: boolean };
type Props = {
  model: SettingsModel;
  notify: Notify;
  diagnosticsRequest: number;
  logs: readonly Log[];
  onClearLogs: () => void;
  onClearHistory: () => void;
  onResetData: () => void;
  storageInfo: { profiles: number; history: number; diagnostics: number };
};
type Item = { page: Page; label: string; icon: IconName; detail?: string };
type Page = ComponentPage | 'main' | 'personal' | 'colors' | 'type' | 'layout' | 'profileLooks' | 'statisticsLooks' | 'presets' | 'connection'
  | 'subscriptions' | 'notifications' | 'performance' | 'backup' | 'storage' | 'widgets' | 'advanced'
  | 'experiments' | 'about' | 'diagnostics' | 'reset' | 'vpn' | 'geometry' | 'navigationLooks' | 'settingsLooks' | 'changed';

const sections: Item[][] = [
  [
    { page: 'connection', label: 'Подключение', icon: 'power-outline', detail: 'Автоподключение и восстановление' },
    { page: 'vpn', label: 'Работа VPN', icon: 'shield-checkmark-outline', detail: 'Пинг, туннель, DNS и маршруты' },
    { page: 'subscriptions', label: 'Подписки', icon: 'albums-outline', detail: 'Обновление и задержка TCP' },
    { page: 'notifications', label: 'Уведомления', icon: 'notifications-outline' },
  ],
  [
    { page: 'personal', label: 'Персонализация', icon: 'color-palette-outline', detail: 'Тема, интерфейс и пресеты' },
    { page: 'performance', label: 'Производительность', icon: 'speedometer-outline', detail: 'Режим работы, анимация и отклик' },
    { page: 'widgets', label: 'Виджеты', icon: 'grid-outline', detail: 'Предпросмотр макетов' },
  ],
  [
    { page: 'backup', label: 'Копии в iCloud', icon: 'cloud-outline' },
    { page: 'storage', label: 'Хранилище', icon: 'file-tray-outline' },
  ],
  [
    { page: 'experiments', label: 'Эксперименты', icon: 'flask-outline' },
    { page: 'advanced', label: 'Дополнительные', icon: 'options-outline' },
    { page: 'about', label: 'О приложении', icon: 'information-circle-outline' },
    { page: 'diagnostics', label: 'Диагностика', icon: 'reader-outline' },
  ],
];

const personal: Item[] = [
  { page: 'components', label: 'Компоненты', icon: 'shapes-outline', detail: 'Кнопки, чипы, поверхности и текстовые поля' },
  { page: 'colors', label: 'Тема и палитра', icon: 'color-palette-outline' },
  { page: 'type', label: 'Типографика', icon: 'text-outline' },
  { page: 'geometry', label: 'Геометрия', icon: 'shapes-outline' },
  { page: 'layout', label: 'Главный экран', icon: 'home-outline' },
  { page: 'navigationLooks', label: 'Навигация', icon: 'compass-outline' },
  { page: 'profileLooks', label: 'Оформление профилей', icon: 'layers-outline' },
  { page: 'statisticsLooks', label: 'Оформление статистики', icon: 'stats-chart-outline' },
  { page: 'settingsLooks', label: 'Оформление настроек', icon: 'options-outline' },
  { page: 'presets', label: 'Пресеты', icon: 'bookmark-outline' },
  { page: 'changed', label: 'Изменённые параметры', icon: 'git-compare-outline' },
];

const notifications: Record<keyof Preferences['notifications'], string> = {
  errors: 'Ошибки', connectionLost: 'Потеря подключения', expiry: 'Истечение подписки',
  connectionSuccess: 'Успешное подключение', updateSuccess: 'Успешное обновление',
};
const motionNames: Record<keyof Preferences['motionEffects'], string> = {
  morph: 'Формы', transitions: 'Переходы', press: 'Нажатия', lists: 'Списки', charts: 'Графики', palette: 'Палитра',
};
const hapticNames: Record<keyof Preferences['hapticEvents'], string> = {
  press: 'Нажатие', connect: 'Подключение', disconnect: 'Отключение', error: 'Ошибка', selection: 'Выбор',
};
const inaccessible = 'Функция пока недоступна';

export function SettingsScreen({ model, notify, diagnosticsRequest, logs, onClearLogs, onClearHistory, onResetData, storageInfo }: Props) {
  const p = model.preferences;
  const { colors, space } = useTheme();
  const { report } = useScrollNavigation();
  const [stack, setStack] = useState<Page[]>(['main']);
  const [search, setSearch] = useState(false);
  const [query, setQuery] = useState('');
  const [confirm, setConfirm] = useState<{ title: string; detail: string; action: () => void } | null>(null);
  const [backupCategory, setBackupCategory] = useState<string[]>(['Оформление', 'Пресеты']);
  const seenRequest = useRef(0);
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const page = stack.at(-1)!;
  const title = page === 'main' ? 'Настройки' : page === 'reset' ? 'Сброс' : [...sections.flat(), ...personal, ...componentPages].find((item) => item.page === page)?.label ?? 'Настройки';
  const open = (next: Page) => { setSearch(false); setQuery(''); setStack((screens) => [...screens, next]); };
  const clearSearch = () => { setSearch(false); setQuery(''); };
  const unavailable = () => notify(inaccessible);
  useEffect(() => {
    if (diagnosticsRequest > seenRequest.current) {
      seenRequest.current = diagnosticsRequest;
      setSearch(false);
      setQuery('');
      setStack(['main', 'diagnostics']);
    }
  }, [diagnosticsRequest]);
  useEffect(() => { scroll.current?.scrollTo({ y: 0, animated: false }); }, [page]);
  const change = model.update;

  const reset = (scope: 'appearance' | 'performance' | 'all', label: string) => {
    setConfirm({ title: `Сбросить ${label}?`, detail: 'Сохранённые пресеты и локальные данные сохранятся.', action: () => {
      model.setState((previous) => resetSettings(previous, scope));
      notify('Настройки сброшены');
    } });
  };
  const resetParameter = (key: 'seed' | 'theme') => setConfirm({
    title: key === 'seed' ? 'Сбросить палитру?' : 'Сбросить тему?',
    detail: 'Параметр вернётся к стандартному значению.',
    action: () => change(key, defaultPreferences[key]),
  });

  async function exportLogs() {
    try {
      const text = logs.map(({ time, message }) => `${new Date(time).toISOString()} ${message}`).join('\n');
      if (Platform.OS === 'web' || !await Sharing.isAvailableAsync()) {
        await Clipboard.setStringAsync(text); notify('Журнал скопирован'); return;
      }
      const file = new File(Paths.cache, `kivora-log-${Date.now()}.txt`);
      file.create(); file.write(text);
      await Sharing.shareAsync(file.uri, { mimeType: 'text/plain' });
    } catch {
      notify('Не удалось экспортировать журнал');
    }
  }

  const renderGroup = (group: Item[]) => <View key={group[0].page} style={{ gap: p.settingsLayout === 'cards' ? 8 : p.settingsGroupStyle === 'solid' ? 0 : 2 }}>
    {group.map(({ page: key, ...item }, index) => <SettingsRow key={key} {...item} layout={p.settingsLayout}
      first={index === 0} last={index === group.length - 1} onPress={() => open(key)} />)}
  </View>;
  const mainGroups = query.trim()
    ? [[...sections.flat(), ...personal, ...componentPages].filter((item) => item.page !== 'backup' && `${item.label} ${item.detail ?? ''}`.toLowerCase().includes(query.trim().toLowerCase()))]
      .filter((items) => items.length)
    : sections.map((group) => group.filter((item) => item.page !== 'backup'));

  return <UnloadableContent><View style={shared.flex}>
    <Heading title={page === 'main' && search ? '' : title} onBack={stack.length > 1 ? () => setStack((items) => items.slice(0, -1)) : undefined}
      end={page === 'main' && <SettingsSearch open={search} query={query} onChange={setQuery} onOpen={() => setSearch(true)} onClose={clearSearch} />} />
    <MotionContent key={page} style={shared.flex}>
    <RetainedScrollView retentionKey={`settings/${page}`} ref={scroll} onScroll={(event) => report('settings', event.nativeEvent.contentOffset.y)} scrollEventThrottle={64} keyboardShouldPersistTaps="handled" contentContainerStyle={[styles.content, { paddingHorizontal: space + 4 }]}>
      {page === 'main' && (mainGroups.length ? mainGroups.map(renderGroup) : <Surface><Text muted>Настройки не найдены</Text></Surface>)}
      {page === 'vpn' && <VpnSettings model={model} />}
      {(page === 'components' || componentPages.some((item) => item.page === page)) && <ComponentSettings model={model} page={page as ComponentPage} onOpen={open} />}
      {page === 'personal' && <>
        <Surface style={styles.previewCard}>
          <View style={shared.flex}><Text variant="heading">Текущее оформление</Text>
            <Text variant="caption" muted>{themeNames[p.theme]}</Text></View>
          {p.previewMode === 'visual' && <AppearancePreview width={102} height={72} settings={p} />}
        </Surface>
        {renderGroup(personal)}
        <Button label="Сбросить оформление" variant="plain" onPress={() => reset('appearance', 'оформление')} />
      </>}
      {page === 'colors' && <>
        <AppearanceSections page="colors" model={model} notify={notify} />
        <View style={shared.wrap}>
          <Button label="Сбросить палитру" variant="plain" onPress={() => resetParameter('seed')} />
          <Button label="Сбросить тему" variant="plain" onPress={() => resetParameter('theme')} />
        </View>
      </>}
      {page === 'type' && <AppearanceSections page="type" model={model} notify={notify} />}
      {page === 'geometry' && <AppearanceSections page="geometry" model={model} notify={notify} />}
      {page === 'layout' && <AppearanceSections page="layout" model={model} notify={notify} />}
      {page === 'navigationLooks' && <AppearanceSections page="navigation" model={model} notify={notify} />}
      {page === 'settingsLooks' && <AppearanceSections page="settings" model={model} notify={notify} />}
      {page === 'changed' && <ChangedSettings model={model} />}
      {page === 'profileLooks' && <AppearanceSections page="profiles" model={model} notify={notify} />}
      {page === 'statisticsLooks' && <AppearanceSections page="statistics" model={model} notify={notify} />}
      {page === 'presets' && <Presets model={model} notify={notify} />}
      {page === 'connection' && <>
        <Toggle label="Подключаться при запуске" detail="Последний выбранный профиль" value={p.autoConnect}
          onChange={(value) => change('autoConnect', value)} />
        <Toggle label="Восстанавливать подключение" detail="После потери сети" value={p.autoReconnect}
          onChange={(value) => change('autoReconnect', value)} />
        {isDemoRuntime && <Text muted variant="label">В Expo Go доступен деморежим.</Text>}
      </>}
      {page === 'subscriptions' && <>
        <Toggle label="Обновлять при запуске" value={p.refreshOnLaunch} onChange={(value) => change('refreshOnLaunch', value)} />
        <Toggle label="Проверять задержку TCP при запуске" value={p.pingOnLaunch}
          onChange={(value) => change('pingOnLaunch', value)} />
        <Choice title="Автоматическое обновление" options={[[0, 'Выключено'], [60, 'Каждый час'], [360, 'Каждые 6 ч'], [1440, 'Раз в день']]}
          value={p.refreshInterval} onChange={(value) => change('refreshInterval', value)} />
      </>}
      {page === 'notifications' && <>
        <Text muted variant="label">Параметры сохраняются. Системные уведомления в этой версии пока недоступны.</Text>
        {(Object.keys(notifications) as (keyof typeof notifications)[]).map((item) =>
          <Toggle key={item} label={notifications[item]} value={p.notifications[item]}
            onChange={(value) => change('notifications', { ...p.notifications, [item]: value })} />)}
      </>}
      {page === 'performance' && <>
        <Choice title="Режим работы" options={performanceOptions} value={p.performance} onChange={(value) => change('performance', value)} />
        {p.performance === 'custom' && <Choice title="Целевая частота" options={[[30, '30 кадр/с'], [60, '60 кадр/с'], [120, '120 кадр/с']]}
          value={p.customFrameRate} onChange={(value) => change('customFrameRate', value)} />}
        <Surface><Text variant="label">Цель: до {p.frameRate} кадр/с</Text>
          <Text muted variant="caption">Интервал графика скорости: {p.interval / 1000} с.</Text></Surface>
        <Choice title="Анимации" options={[[ 'expressive', 'Expressive' ], ['minimal', 'Минимальные']]} value={p.animations}
          onChange={(value) => change('animations', value)} />
        <Range label="Скорость анимаций" value={p.animationSpeed} minimum={0.5} maximum={2} step={0.1}
          format={(value) => `${value.toFixed(1)}×`} onChange={(value) => change('animationSpeed', value)} />
        {p.performance === 'custom' && <Section title="Эффекты">
          {(Object.keys(motionNames) as (keyof typeof motionNames)[]).map((item) => <Toggle key={item} label={motionNames[item]}
            value={p.motionEffects[item]}
            onChange={(value) => change('motionEffects', { ...p.motionEffects, [item]: value })} />)}
        </Section>}
        <Toggle label="Тактильный отклик" value={p.haptics} onChange={(value) => change('haptics', value)} />
        {p.haptics && <>
          <Choice title="Интенсивность" options={[[ 'light', 'Лёгкая' ], ['medium', 'Средняя'], ['heavy', 'Сильная']]}
            value={p.hapticIntensity} onChange={(value) => change('hapticIntensity', value)} />
          {(Object.keys(hapticNames) as (keyof typeof hapticNames)[]).map((item) => <Toggle key={item} label={hapticNames[item]}
            value={p.hapticEvents[item]} onChange={(value) => change('hapticEvents', { ...p.hapticEvents, [item]: value })} />)}
        </>}
        <Button label="Сбросить производительность" variant="plain" onPress={() => reset('performance', 'производительность')} />
      </>}
      {page === 'backup' && <>
        <Surface><Text variant="heading">Резервная копия</Text><Text muted>Функция пока недоступна в Expo Go.</Text></Surface>
        <Section title="Категории копии">
          {['Оформление', 'Пресеты', 'Профили и подписки', 'Локальная статистика', 'Эксперименты'].map((name) =>
            <Toggle key={name} label={name} detail={name === 'Профили и подписки' ? 'Шифрование в нативной версии' : undefined}
              value={backupCategory.includes(name)} onChange={(value) => setBackupCategory(value
                ? [...backupCategory, name] : backupCategory.filter((item) => item !== name))} />)}
        </Section>
        <ActionRow icon="cloud-upload-outline" label="Создать копию" onPress={unavailable} />
        <ActionRow icon="cloud-download-outline" label="Восстановить" onPress={unavailable} />
        <ActionRow icon="time-outline" label="История копий" onPress={unavailable} />
        <ActionRow icon="sync-outline" label="Автокопирование" detail="Выключено" onPress={unavailable} />
      </>}
      {page === 'storage' && <>
        <Surface>
          <Text variant="heading">Локальные данные</Text>
          <Text muted variant="label">Профили: {storageInfo.profiles} · сессии: {storageInfo.history} · журнал: {storageInfo.diagnostics}</Text>
        </Surface>
        <Choice title="Хранение истории" options={[[7, '7 дней'], [30, '30 дней'], [90, '90 дней'], [365, 'Год'], ['all', 'Без лимита']]}
          value={p.retention} onChange={(value) => change('retention', value)} />
        <ActionRow icon="trash-outline" label="Очистить локальную историю" onPress={() => setConfirm({
          title: 'Очистить историю?', detail: 'Записанные локальные сессии будут удалены.', action: onClearHistory,
        })} />
        <ActionRow icon="folder-open-outline" label="Очистить кэш" onPress={unavailable} />
      </>}
      {page === 'widgets' && <Widgets preferences={p} notify={notify} />}
      {page === 'experiments' && <ExperimentSettings model={model} />}
      {page === 'advanced' && <>
        <ActionRow icon="reload-outline" label="Повторно пройти настройку" onPress={() => setConfirm({
          title: 'Повторить первоначальную настройку?', detail: 'Текущие параметры и профили сохранятся.', action: model.restartOnboarding,
        })} />
        <ActionRow icon="refresh-circle-outline" label="Сброс" onPress={() => open('reset')} />
      </>}
      {page === 'reset' && <>
        <ActionRow icon="color-palette-outline" label="Оформление" onPress={() => reset('appearance', 'оформление')} />
        <ActionRow icon="speedometer-outline" label="Производительность" onPress={() => reset('performance', 'производительность')} />
        <ActionRow icon="settings-outline" label="Все настройки" onPress={() => reset('all', 'все настройки')} />
        <ActionRow icon="trash-outline" label="Полный локальный сброс" onPress={() => setConfirm({
          title: 'Удалить локальные данные?', detail: 'Профили, настройки, пресеты, история и журнал будут удалены. Копии iCloud сохранятся.',
          action: onResetData,
        })} />
      </>}
      {page === 'about' && <>
        <Surface><Text variant="display">Kivora</Text><Text muted>Версия 0.1.0 · Expo SDK 58</Text>
          <Text variant="caption" muted>{Platform.OS} · {Platform.Version}</Text></Surface>
        <Surface><Text strong>Что нового</Text>
          <Text muted variant="label">Импорт больших подписок, поиск с превращением кнопки, соединённые группы профилей и настройки VPN.</Text></Surface>
        <ActionRow icon="code-slash-outline" label="Исходный код Kivora" onPress={() => void Linking.openURL('https://github.com/wxixjs-droid/Kivora').catch(() => notify('Не удалось открыть GitHub'))} />
        <Surface><Text strong>Хранение данных</Text>
          <Text muted variant="label">Ключи серверов и адреса подписок сохраняются в защищённом хранилище устройства. Пресеты оформления содержат визуальные настройки.</Text></Surface>
        <ActionRow icon="document-text-outline" label="sing-box · GPL-3.0-or-later"
          onPress={() => void Linking.openURL('https://github.com/SagerNet/sing-box/blob/v1.14.0/LICENSE')} />
        <ActionRow icon="document-text-outline" label="React Native · MIT"
          onPress={() => void Linking.openURL('https://github.com/facebook/react-native/blob/main/LICENSE')} />
      </>}
      {page === 'diagnostics' && <>
        <Choice title="Показать события" options={[[ 'all', 'Все' ], ['errors', 'Только ошибки' ]]} value={p.diagnosticsLevel}
          onChange={(value) => change('diagnosticsLevel', value)} />
        <Surface>
          <Text variant="heading">Журнал подключения</Text>
          {logs.filter((item) => p.diagnosticsLevel === 'all' || item.error).map((item, index) =>
            <Text key={`${item.time}:${index}`} variant="caption" muted>{new Date(item.time).toLocaleTimeString('ru')} · {item.message}</Text>)}
          {!logs.some((item) => p.diagnosticsLevel === 'all' || item.error) && <Text variant="label" muted>Событий пока нет.</Text>}
        </Surface>
        <ActionRow icon="share-outline" label="Экспортировать журнал" disabled={logs.length === 0} onPress={() => void exportLogs()} />
        <ActionRow icon="trash-outline" label="Очистить журнал" disabled={logs.length === 0} onPress={() => setConfirm({
          title: 'Очистить журнал?', detail: 'Все записи диагностики будут удалены.', action: onClearLogs,
        })} />
      </>}
    </RetainedScrollView>
    </MotionContent>
    {page === 'main' && search && !query && <Pressable onPress={clearSearch} accessible={false}
      style={[styles.scrim, { backgroundColor: colors.scrim }]} />}
    <ConfirmationDialog visible={confirm !== null} title={confirm?.title ?? ''} detail={confirm?.detail ?? ''}
      danger onConfirm={() => confirm?.action()} onClose={() => setConfirm(null)} />
  </View></UnloadableContent>;
}

const styles = StyleSheet.create({
  content: { gap: 13, paddingTop: 8, paddingBottom: 24 },
  previewCard: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  scrim: { position: 'absolute', top: 66, left: 0, right: 0, bottom: 0, opacity: 0.25 },
});
