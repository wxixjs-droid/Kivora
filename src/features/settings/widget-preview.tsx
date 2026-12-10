import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Icon, Surface, Text, shared, type Notify } from '../../components/ui';
import { getColors } from '../../design/colors';
import { useTheme } from '../../design/theme';
import { usePersistentState } from '../../state/use-persistent-state';
import { Choice, Toggle } from './controls';
import type { Preferences } from './settings-state';

const modes = [['mediumCapsule', 'Средний · Capsule'], ['mediumCircle', 'Средний · Circle'],
  ['small02A', 'Малый · Capsule 02A'], ['small02B', 'Малый · Capsule 02B']] as const;
type Mode = (typeof modes)[number][0];
const fields = { flag: 'Флаг', protocol: 'Протокол', latency: 'Задержка', status: 'Статус', source: 'Название подписки' };
type Options = { flag: boolean; protocol: boolean; latency: boolean; status: boolean; source: boolean; palette: 'app' | 'system' | 'custom' };
const defaults: Options = { flag: true, protocol: true, latency: true, status: true, source: false, palette: 'app' };
const initial = {} as Partial<Record<Mode, Options>>;

function readWidgets(value: string | null) {
  try {
    const data = JSON.parse(value ?? '{}');
    const result = { ...initial };
    for (const [mode] of modes) {
      const row = data?.[mode];
      if (!row || typeof row !== 'object') continue;
      const options = { ...defaults };
      for (const key of Object.keys(fields) as (keyof typeof fields)[]) {
        if (typeof row[key] === 'boolean') options[key] = row[key];
      }
      if (['app', 'system', 'custom'].includes(row.palette)) options.palette = row.palette;
      result[mode] = options;
    }
    return result;
  } catch {
    return initial;
  }
}

export function Widgets({ preferences }: { preferences: Preferences; notify: Notify }) {
  const { systemDark } = useTheme();
  const [mode, setMode] = useState<Mode>('mediumCapsule');
  const storage = usePersistentState('kivora.widgetPreview', initial, readWidgets);
  const options = storage.value[mode] ?? defaults;
  const colors = getColors(options.palette === 'custom' ? '#1678A4' : preferences.seed,
    options.palette === 'system' ? 'system' : preferences.theme, preferences.contrast, systemDark);
  const small = mode === 'small02A' || mode === 'small02B';
  const circle = mode === 'mediumCircle';

  const server = <View style={styles.server}>
    <Text strong variant="label" style={{ color: colors.onSurface }}>{options.flag ? '🇩🇪  ' : ''}Frankfurt 01</Text>
    <Text variant="caption" style={{ color: colors.onSurfaceVariant }}>
      {[options.protocol && 'VLESS', options.latency && '46 мс', options.source && 'Основная'].filter(Boolean).join(' · ')}
    </Text>
  </View>;
  const status = options.status ? <Text variant="caption" style={{ color: colors.onSurfaceVariant }}>Не подключено</Text> : null;
  const power = <View style={[styles.power, { minWidth: circle ? 68 : 108, minHeight: circle ? 68 : 42, backgroundColor: colors.primary }]}>
    <Icon name="power-outline" size={circle ? 27 : 21} color={colors.onPrimary} />
  </View>;

  return <>
    <Choice title="Макет" options={modes} value={mode} onChange={setMode} />
    <Surface style={styles.frame}>
      <View style={[styles.widget, { width: small ? 155 : '100%', maxWidth: 350, minHeight: small ? 155 : 132,
        flexDirection: circle ? 'row' : 'column', alignItems: circle ? 'center' : 'stretch', backgroundColor: colors.surface }]}>
        {mode === 'small02B' ? <>{status}{power}{server}</>
          : circle ? <>{power}<View style={shared.flex}>{server}{status}</View></>
          : <>{server}{power}{status}</>}
      </View>
      <Text variant="caption" muted>Предпросмотр</Text>
    </Surface>
    <Choice title="Палитра виджета" options={[[ 'app', 'Приложение' ], ['system', 'Системная'], ['custom', 'Своя · Ocean']]}
      value={options.palette} onChange={(palette) => storage.setValue((previous) => ({
        ...previous, [mode]: { ...options, palette },
      }))} />
    {(Object.keys(fields) as (keyof typeof fields)[]).map((field) => <Toggle key={field} label={fields[field]} value={options[field]}
      onChange={(value) => storage.setValue((previous) => ({ ...previous, [mode]: { ...options, [field]: value } }))} />)}
  </>;
}

const styles = StyleSheet.create({
  frame: { alignItems: 'center', gap: 10 },
  widget: { borderRadius: 19, justifyContent: 'center', gap: 8, padding: 11 },
  server: { minWidth: 0 },
  power: { borderRadius: 34, justifyContent: 'center', alignItems: 'center' },
});
