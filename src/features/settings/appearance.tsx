import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import { loadAsync } from 'expo-font';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { Button, Chip, Input, Surface, Text, shared, type Notify } from '../../components/ui';
import { getColors, palettes, swatch } from '../../design/colors';
import { customFontFamily, useTheme } from '../../design/theme';
import { tabs } from '../../domain/tabs';
import { move } from '../profiles/profile-state';
import { Choice, OrderItem, Range, Section, Toggle } from './controls';
import { AppearanceOption } from './appearance-option';
import { useRetainedState } from '../experiments/screen-lifecycle';
import { defaultPreferences, updatePreferences, type Appearance, type Preferences } from './settings-state';
import type { SettingsModel } from './use-settings';

export const themeNames = { system: 'Как в системе', light: 'Светлая', dark: 'Тёмная', amoled: 'AMOLED', tinted: 'Тонированная' };
export const navOptions = [['standard', 'Стандартная'], ['floating', 'Плавающая'], ['split', 'Раздельная']] as const;
export const buttonOptions = [['morph', 'Expressive'], ['wide', 'Широкая'], ['circle', 'Круглая'], ['slider', 'Слайдер']] as const;
const tabNames = { home: 'Главная', profiles: 'Профили', statistics: 'Статистика', settings: 'Настройки' };
const densityNames = [['compact', 'Компактная'], ['standard', 'Стандартная']] as const;
const homeNames = { connection: 'Кнопка подключения', status: 'Статус', server: 'Карточка сервера' };
const statNames = { quota: 'Квота', traffic: 'Трафик', speed: 'Скорость', session: 'Сессия', history: 'История' };

export function AppearancePreview({ settings, width = 126, height = 88 }: {
  settings: Appearance; width?: number; height?: number;
}) {
  const theme = useTheme();
  const colors = getColors(settings.seed, settings.theme, settings.contrast, theme.systemDark);
  const radius = settings.geometry === 'strict' ? 4 : settings.geometry === 'soft' ? settings.radius / 2.4 : 11;
  const wide = settings.buttonStyle === 'wide';
  const slider = settings.buttonStyle === 'slider';
  const circle = settings.buttonStyle === 'circle';
  const normal = settings.navigation === 'standard';
  const split = settings.navigation === 'split';
  const centerY = wide ? 51 : 33;
  return <Svg width={width} height={height} viewBox="0 0 126 86" aria-hidden>
    <Rect width={126} height={86} rx={radius} fill={colors.surface} />
    <Rect x={12} y={12} width={34} height={4} rx={2} fill={colors.onSurfaceVariant} opacity={0.65} />
    <Rect x={wide || slider ? 34 : 51} y={centerY - (wide || slider ? 7 : 12)}
      width={wide || slider ? 58 : 24} height={wide || slider ? 14 : 24}
      rx={circle ? 12 : wide || slider ? 7 : radius} fill={colors.primaryContainer} />
    {slider ? <Circle cx={43} cy={33} r={5} fill={colors.primary} />
      : <Path d={`M63 ${centerY - 5}v5m-3 -3a4.5 4.5 0 1 0 6 0`} strokeWidth={1.6} stroke={colors.onPrimaryContainer} fill="none" strokeLinecap="round" />}
    <Rect x={23} y={wide ? 33 : 53} width={80} height={8} rx={3} fill={colors.surfaceElevated} />
    {!normal && <Rect x={split ? 23 : 21} y={69} width={split ? 62 : 84} height={11} rx={6} fill={colors.surfaceElevated} />}
    {split && <Rect x={88} y={69} width={15} height={11} rx={6} fill={colors.surfaceElevated} />}
    {normal && <Rect x={8} y={68} width={110} height={13} rx={4} fill={colors.surfaceContainer} />}
    <Rect x={25} y={71} width={normal ? 16 : 21} height={7} rx={4} fill={colors.secondary} />
    {[55, 74, 95].map((x) => <Circle key={x} cx={x} cy={74.5} r={2.2} fill={colors.onSurfaceVariant} />)}
  </Svg>;
}

export function ThemeOptions({ model }: { model: SettingsModel }) {
  return <Section title="Тема"><View style={styles.themes}>
    {(['light', 'dark', 'amoled', 'tinted'] as const).map((theme) => <AppearanceOption key={theme}
      label={themeNames[theme]} selected={model.preferences.theme === theme} onPress={() => model.update('theme', theme)}>
      <AppearancePreview width={65} height={46} settings={{ ...model.preferences, theme }} />
    </AppearanceOption>)}
  </View><Chip title={themeNames.system} selected={model.preferences.theme === 'system'} onPress={() => model.update('theme', 'system')} /></Section>;
}

export function PaletteOptions({ model }: { model: SettingsModel }) {
  return <Section title="Палитра"><View style={styles.palette}>
    {palettes.map(({ name, seed }) => <AppearanceOption key={seed} label={name}
      selected={model.preferences.seed.toUpperCase() === seed.toUpperCase()} onPress={() => model.update('seed', seed)}>
      <View style={[styles.swatch, { backgroundColor: seed, borderColor: seed }]} />
    </AppearanceOption>)}
  </View></Section>;
}

function rgb(seed: string) {
  return [1, 3, 5].map((at) => Number.parseInt(seed.slice(at, at + 2), 16));
}

function makeHex(values: number[]) {
  return '#' + values.map((value) => Math.round(value).toString(16).padStart(2, '0')).join('').toUpperCase();
}

function CustomColor({ model }: { model: SettingsModel }) {
  const { colors } = useTheme();
  const [hex, setHex] = useRetainedState('color/hex', model.preferences.seed);
  const [hue, setHue] = useRetainedState('color/hue', 280);
  const current = model.preferences.seed;
  const apply = (value: string) => { setHex(value); model.update('seed', value); };
  return <Section title="Свой цвет">
    <Surface>
      <View style={shared.row}>
        <Input accessibilityLabel="HEX-код" autoCapitalize="characters" autoCorrect={false} value={hex} style={shared.flex}
          maxLength={7} onChangeText={(text) => {
            setHex(text);
            if (/^#?[\dA-F]{6}$/i.test(text)) model.update('seed', text.startsWith('#') ? text : '#' + text);
          }} />
        <View style={[styles.swatch, { backgroundColor: current, borderColor: colors.outline }]} />
      </View>
      <View style={styles.wheel} accessibilityLabel="Оттенки">
        {Array.from({ length: 12 }, (_, index) => {
          const value = index * 30;
          const angle = value * Math.PI / 180;
          const color = swatch(value, 53, 61);
          return <Pressable key={value} accessibilityRole="button" accessibilityLabel={`Оттенок ${value}°`}
            accessibilityState={{ selected: hue === value }}
            onPress={() => { setHue(value); apply(color); }} style={[styles.hue, {
              left: 87 + Math.cos(angle) * 86, top: 87 + Math.sin(angle) * 86, backgroundColor: color,
              borderColor: hue === value ? colors.onSurface : colors.surfaceContainer,
            }]} />;
        })}
        <Text style={styles.wheelLabel} variant="caption" muted>Оттенок · {hue}°</Text>
      </View>
      <View style={styles.tones}>
        {[23, 36, 49, 62, 75, 88].map((tone) => <Pressable key={tone} accessibilityRole="button"
          accessibilityLabel={`Тон ${tone}`} onPress={() => apply(swatch(hue, 53, tone))}
          style={[styles.tone, { backgroundColor: swatch(hue, 53, tone) }]} />)}
      </View>
      {rgb(current).map((value, index) => <Range key={index} label={['Красный', 'Зелёный', 'Синий'][index]} value={value} minimum={0}
        maximum={255} step={1} format={String} onChange={(amount) => {
          const next = rgb(current); next[index] = amount; apply(makeHex(next));
        }} />)}
    </Surface>
  </Section>;
}

export function AppearanceSections({ model, page, notify }: {
  model: SettingsModel; page: 'colors' | 'type' | 'geometry' | 'layout' | 'navigation' | 'settings' | 'profiles' | 'statistics'; notify: Notify;
}) {
  const p = model.preferences;
  const change = model.update;
  async function loadFont() {
    if (Platform.OS === 'web') {
      notify('Функция пока недоступна');
      return;
    }
    try {
      const result = await DocumentPicker.getDocumentAsync({ copyToCacheDirectory: true });
      if (result.canceled) return;
      const asset = result.assets[0];
      const extension = /\.(ttf|otf)$/i.exec(asset.name)?.[1]?.toLowerCase();
      if (!extension || (asset.size ?? 0) > 15_000_000) {
        notify('Выберите файл шрифта TTF или OTF до 15 МБ');
        return;
      }
      const target = new File(Paths.document, `kivora-font-${Date.now()}.${extension}`);
      new File(asset.uri).copy(target);
      try {
        await loadAsync(customFontFamily(target.uri), target.uri);
      } catch {
        if (target.exists) target.delete();
        notify('Не удалось загрузить шрифт');
        return;
      }
      change('customFontUri', target.uri);
      change('font', 'custom');
    } catch {
      notify('Не удалось открыть файл шрифта');
    }
  }

  return <>
    {page === 'colors' && <>
      <ThemeOptions model={model} /><PaletteOptions model={model} />
      <Choice title="Контраст" options={[[ 'soft', 'Мягкий' ], ['standard', 'Стандартный'], ['high', 'Высокий']]}
        value={p.contrast} onChange={(value) => change('contrast', value)} />
      <CustomColor key={p.seed === defaultPreferences.seed ? 'default' : 'custom'} model={model} />
    </>}
    {page === 'type' && <>
      <Choice title="Шрифт" options={[[ 'roboto', 'Roboto' ], ['system', 'Системный / SF Pro'], ['mono', 'Моно'], ['custom', 'Свой']]}
        value={p.font} onChange={(value) => change('font', value)} />
      {p.font === 'custom' && <Button icon="document-outline" label={p.customFontUri ? 'Заменить файл шрифта' : 'Выбрать TTF или OTF'}
        variant="tonal" onPress={() => void loadFont()} />}
      <Range label="Масштаб текста" value={p.fontScale} minimum={0.85} maximum={1.25} step={0.05}
        format={(value) => `${Math.round(value * 100)}%`} onChange={(value) => change('fontScale', value)} />
    </>}
    {page === 'geometry' && <>
      <Choice title="Геометрия" options={[[ 'strict', 'Строгая' ], ['expressive', 'Expressive'], ['soft', 'Мягкая']]}
        value={p.geometry} onChange={(value) => change('geometry', value)} />
      {p.geometry === 'soft' && <Range label="Скругление" value={p.radius} minimum={0} maximum={36} step={1}
        format={(value) => `${value} pt`} onChange={(value) => change('radius', value)} />}
      <Range label="Отступы" value={p.spacing} minimum={12} maximum={24} step={1} format={(value) => `${value} pt`}
        onChange={(value) => change('spacing', value)} />
      <Choice title="Общая плотность" options={densityNames} value={p.density} onChange={(value) => change('density', value)} />
      {tabs.map((tab) => <Choice key={tab} title={tabNames[tab]} value={p.tabDensity[tab] ?? 'inherit'}
        options={[[ 'inherit', 'Общая' ], ...densityNames]} onChange={(value) => {
          const updated = { ...p.tabDensity };
          if (value === 'inherit') delete updated[tab];
          else updated[tab] = value;
          change('tabDensity', updated);
        }} />)}
    </>}
    {page === 'layout' && <>
      {p.previewMode === 'visual' && <Surface style={styles.largePreview}><AppearancePreview settings={p} width={188} height={125} /></Surface>}
      <Section title="Варианты Expressive">
        <View style={shared.wrap}>{([
          ['Lavender', { seed: '#8261D1', geometry: 'soft', radius: 32, buttonStyle: 'morph', navigation: 'floating', profileIconShape: 'arch' }],
          ['Forest', { seed: '#357C55', geometry: 'expressive', buttonStyle: 'circle', navigation: 'split', profileIconShape: 'circle' }],
          ['Graphite', { seed: '#656779', geometry: 'strict', buttonStyle: 'wide', navigation: 'standard', profileIconShape: 'rounded' }],
        ] as [string, Partial<Preferences>][]).map(([name, values]) => <AppearanceOption key={name} label={name}
          selected={Object.entries(values).every(([key, value]) => p[key as keyof Preferences] === value)}
          onPress={() => model.setState((previous) => ({ ...previous, preferences: updatePreferences(previous.preferences, values) }))}
          >
          <AppearancePreview settings={{ ...p, ...values }} width={93} height={68} />
        </AppearanceOption>)}</View>
      </Section>
      <Choice title="Кнопка подключения" options={buttonOptions} value={p.buttonStyle} onChange={(value) => change('buttonStyle', value)} />
      <Range label="Размер кнопки" value={p.buttonSize} minimum={100} maximum={180} step={4} format={(value) => `${value} pt`}
        onChange={(value) => change('buttonSize', value)} />
      <Choice title="Карточка сервера" options={[[ 'compact', 'Компактная' ], ['expressive', 'Expressive'], ['minimal', 'Простая']]}
        value={p.serverCardStyle} onChange={(value) => change('serverCardStyle', value)} />
      <Section title="Модули главной">
        {p.homeOrder.map((module, index) => <OrderItem key={module} label={homeNames[module]} index={index} length={p.homeOrder.length}
          hidden={module !== 'connection' && p.hiddenHome.includes(module)}
          onMove={(direction) => change('homeOrder', move(p.homeOrder, index, direction))}
          onToggle={module === 'connection' ? undefined : () => change('hiddenHome', p.hiddenHome.includes(module)
            ? p.hiddenHome.filter((item) => item !== module) : [...p.hiddenHome, module])} />)}
      </Section>
    </>}
    {page === 'navigation' && <>
      <Choice title="Навигация" options={navOptions} value={p.navigation} onChange={(value) => change('navigation', value)} />
      <Choice title="Подписи вкладок" options={[[ 'always', 'Всегда' ], ['active', 'Только активная'], ['icons', 'Только иконки']]}
        value={p.navigationLabels ?? (p.navigation === 'standard' ? 'always' : 'active')} onChange={(value) => change('navigationLabels', value)} />
      <Choice title="Размер навигации" options={[[ 'compact', 'Компактный' ], ['standard', 'Стандартный'], ['large', 'Крупный']]}
        value={p.navigationSize} onChange={(value) => change('navigationSize', value)} />
      <Toggle label="Скрывать навигацию при прокрутке" detail="На главном экране навигация всегда видна. Прокрутка вверх возвращает её."
        value={p.hideNavigationOnScroll} onChange={(value) => change('hideNavigationOnScroll', value)} />
      <Choice title="Заголовки экранов" options={[[ 'large', 'Крупные' ], ['compact', 'Компактные'], ['center', 'По центру']]}
        value={p.headingStyle} onChange={(value) => change('headingStyle', value)} />
      <Choice title="Таймер подключения" options={[[ 'text', 'Текст' ], ['capsule', 'Тональная капсула'], ['blocks', 'Часы, минуты, секунды']]}
        value={p.timerStyle} onChange={(value) => change('timerStyle', value)} />
    </>}
    {page === 'settings' && <>
      <Choice title="Уведомления внутри приложения" options={[[ 'top', 'Сверху' ], ['bottom', 'Снизу']]}
        value={p.snackbarPosition} onChange={(value) => change('snackbarPosition', value)} />
      <Choice title="Список настроек" options={[[ 'grouped', 'Группы Expressive' ], ['cards', 'Отдельные карточки']]}
        value={p.settingsLayout} onChange={(value) => change('settingsLayout', value)} />
      <Choice title="Разделение групп настроек" options={[[ 'segments', 'Раздельные сегменты' ], ['solid', 'Сплошной контейнер']]}
        value={p.settingsGroupStyle} onChange={(value) => change('settingsGroupStyle', value)} />
      <Toggle label="Иконки строк настроек" value={p.showSettingsIcons} onChange={(value) => change('showSettingsIcons', value)} />
      <Choice title="Выбор оформления" options={[[ 'visual', 'Визуальные миниатюры' ], ['list', 'Компактный список']]}
        value={p.previewMode} onChange={(value) => change('previewMode', value)} />
      <Choice title="Выделение миниатюры" options={[[ 'outline', 'Контур' ], ['tonal', 'Тональная заливка'], ['corner', 'Угловая отметка']]}
        value={p.previewSelection} onChange={(value) => change('previewSelection', value)} />
      <Choice title="Описания настроек" options={[[ 'detailed', 'Подробные' ], ['minimal', 'Минималистичные']]}
        value={p.settingDescriptions} onChange={(value) => change('settingDescriptions', value)} />
    </>}
    {page === 'profiles' && <>
      <Choice title="Отображение профилей" options={[[ 'list', 'Компактный список' ], ['grid', 'Сетка в две колонки']]}
        value={p.profileLayout} onChange={(value) => change('profileLayout', value)} />
      <Choice title="Контейнер подписки" options={[[ 'unified', 'Единый контейнер' ], ['separate', 'Отдельный заголовок']]}
        value={p.subscriptionContainer} onChange={(value) => change('subscriptionContainer', value)} />
      <Choice title="Содержимое заголовка подписки" options={[[ 'minimal', 'Минимальное' ], ['information', 'Последнее обновление'], ['progress', 'Квота и срок']]}
        value={p.subscriptionHeader} onChange={(value) => change('subscriptionHeader', value)} />
      <Toggle label="Сворачивать верхнюю панель" value={p.collapseProfilesHeader} onChange={(value) => change('collapseProfilesHeader', value)} />
      <Toggle label="Кнопка «К выбранному»" value={p.jumpToSelected} onChange={(value) => change('jumpToSelected', value)} />
      <Toggle label="Количество профилей в группах" value={p.showGroupCounts} onChange={(value) => change('showGroupCounts', value)} />
      <Toggle label="Свайпы по профилям" detail="Слева и справа от строки — действие; переключение вкладок свайпом остаётся на навигации."
        value={p.profileSwipes} onChange={(value) => change('profileSwipes', value)} />
      <Choice title="Свайп влево" options={[[ 'favorite', 'Избранное' ], ['ping', 'Проверить TCP'], ['information', 'Информация'], ['hide', 'Скрыть']]}
        value={p.profileSwipeLeft} onChange={(value) => change('profileSwipeLeft', value)} />
      <Choice title="Свайп вправо" options={[[ 'favorite', 'Избранное' ], ['ping', 'Проверить TCP'], ['information', 'Информация'], ['hide', 'Скрыть']]}
        value={p.profileSwipeRight} onChange={(value) => change('profileSwipeRight', value)} />
      <Choice title="Форма значков" options={[[ 'rounded', 'Скруглённая' ], ['circle', 'Круг'], ['arch', 'Арка']]}
        value={p.profileIconShape} onChange={(value) => change('profileIconShape', value)} />
      <Choice title="Заголовки групп" options={[[ 'tonal', 'Тональные' ], ['outlined', 'Контур'], ['minimal', 'Минимальные']]}
        value={p.profileGroupStyle} onChange={(value) => change('profileGroupStyle', value)} />
      <Choice title="Контекстное меню" options={[[ 'longPress', 'Долгое нажатие' ], ['ellipsis', 'Кнопка …']]}
        value={p.contextMenu} onChange={(value) => change('contextMenu', value)} />
      <Choice title="Выбранный профиль" options={[[ 'fill', 'Заливка' ], ['outline', 'Обводка'], ['indicator', 'Полоса']]}
        value={p.selectionStyle} onChange={(value) => change('selectionStyle', value)} />
      <Choice title="Задержка" options={[[ 'number', 'Число' ], ['bars', 'Полосы'], ['both', 'Число и полосы']]}
        value={p.latencyStyle} onChange={(value) => change('latencyStyle', value)} />
      <Choice title="Строки названия" options={[[1, 'Одна'], [2, 'Две']]} value={p.nameLines}
        onChange={(value) => change('nameLines', value)} />
      <Toggle label="Флаг" value={p.showFlag} onChange={(value) => change('showFlag', value)} />
      <Toggle label="Протокол" value={p.showProtocol} onChange={(value) => change('showProtocol', value)} />
      <Toggle label="Задержка" value={p.showLatency} onChange={(value) => change('showLatency', value)} />
      <Toggle label="Цвет значка профиля" value={p.showProfileColor} onChange={(value) => change('showProfileColor', value)} />
    </>}
    {page === 'statistics' && <>
      <Choice title="Парные показатели" options={[[ 'separate', 'Раздельные карточки' ], ['combined', 'Единая карточка']]}
        value={p.metricPairLayout} onChange={(value) => change('metricPairLayout', value)} />
      <Choice title="Столбцы графика" options={[[ 'stacked', 'С накоплением' ], ['paired', 'Парные'], ['mirrored', 'Зеркальные']]}
        value={p.barLayout} onChange={(value) => change('barLayout', value)} />
      <Choice title="Вид графика" options={[[ 'bar', 'Столбцы' ], [ 'line', 'Линия' ], [ 'area', 'Область' ]]}
        value={p.chartStyle} onChange={(value) => change('chartStyle', value)} />
      <Choice title="Скорость" options={[[ 'bits', 'Биты/с' ], [ 'bytes', 'Байты/с' ]]}
        value={p.speedUnits} onChange={(value) => change('speedUnits', value)} />
      <Choice title="Хранение истории" options={[[7, '7 дней'], [30, '30 дней'], [90, '90 дней'], [365, 'Год'], ['all', 'Без лимита']]}
        value={p.retention} onChange={(value) => change('retention', value)} />
      <Section title="Модули статистики">
        {p.statisticsOrder.map((module, index) => <OrderItem key={module} label={statNames[module]} index={index}
          length={p.statisticsOrder.length} hidden={p.hiddenStatistics.includes(module)}
          onMove={(direction) => change('statisticsOrder', move(p.statisticsOrder, index, direction))}
          onToggle={() => change('hiddenStatistics', p.hiddenStatistics.includes(module) ? p.hiddenStatistics.filter((item) => item !== module)
            : [...p.hiddenStatistics, module])} />)}
      </Section>
    </>}
  </>;
}

const styles = StyleSheet.create({
  themes: { flexDirection: 'row', gap: 5, flexWrap: 'wrap' },
  themeOption: { flexGrow: 1, minWidth: 69, minHeight: 68, borderWidth: 1, borderRadius: 15,
    alignItems: 'center', justifyContent: 'center', gap: 5, paddingVertical: 6 },
  palette: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  paletteOption: { minWidth: 48, minHeight: 60, gap: 4, alignItems: 'center', justifyContent: 'center' },
  swatch: { width: 37, height: 37, borderRadius: 19, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  wheel: { width: 215, height: 215, position: 'relative', alignSelf: 'center', justifyContent: 'center', alignItems: 'center' },
  hue: { position: 'absolute', width: 44, height: 44, borderWidth: 3, borderRadius: 22 },
  wheelLabel: { textAlign: 'center' },
  tones: { flexDirection: 'row', gap: 4 },
  tone: { flex: 1, minHeight: 44, borderRadius: 11 },
  largePreview: { alignItems: 'center', justifyContent: 'center' },
});
