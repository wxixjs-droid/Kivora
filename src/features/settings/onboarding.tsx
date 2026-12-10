import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Button, Heading, Icon, Surface, Text, shared, type Notify } from '../../components/ui';
import { useTheme } from '../../design/theme';
import { AppearancePreview, buttonOptions, navOptions, PaletteOptions, ThemeOptions } from './appearance';
import { Choice, Toggle } from './controls';
import type { SettingsModel } from './use-settings';
import { MotionContent } from '../../components/motion-content';
import { isDemoRuntime } from '../../adapters/native-connection';

export const performanceOptions = [
  ['smooth', 'Плавность'], ['balanced', 'Баланс'], ['saving', 'Экономия'], ['custom', 'Свой режим'],
] as const;
const pages = ['Kivora', 'Тема и палитра', 'Кнопка и навигация', 'Поведение приложения', 'Перенос профилей'];

export function Onboarding({ model, onOpenProfiles }: {
  model: SettingsModel; notify: Notify; onOpenProfiles: () => void;
}) {
  const { colors, space, radius } = useTheme();
  const [page, setPage] = useState(0);
  const p = model.preferences;

  return <View style={shared.flex}>
    <Heading title={pages[page]} onBack={page > 0 ? () => setPage(page - 1) : undefined}
      end={<Button label="Пропустить" variant="plain" onPress={model.finishOnboarding} />} />
    <View style={[styles.progress, { paddingHorizontal: space + 4 }]} accessibilityLabel={`Шаг ${page + 1} из 5`}>
      {pages.map((item, index) => <View key={item} style={[styles.mark, { flex: index === page ? 2 : 1,
        backgroundColor: index <= page ? colors.primary : colors.outlineVariant }]} />)}
    </View>
    <MotionContent key={page} style={shared.flex}>
    <ScrollView contentContainerStyle={[styles.content, { paddingHorizontal: space + 4 }, page === 0 && styles.intro]}>
      {page === 0 && <>
        <View style={[styles.hero, { backgroundColor: colors.primaryContainer, borderRadius: radius + 24 }]}>
          <View style={[styles.power, { backgroundColor: colors.primary, borderRadius: radius + 12 }]}>
            <Icon name="power-outline" size={51} color={colors.onPrimary} />
          </View>
        </View>
        <Text variant="display" accessibilityRole="header">Добро пожаловать</Text>
        <Text muted style={styles.introCopy}>Выберите оформление и добавьте подписку.{isDemoRuntime ? ' В Expo Go доступен деморежим.' : ''}</Text>
      </>}
      {page === 1 && <><ThemeOptions model={model} /><PaletteOptions model={model} /></>}
      {page === 2 && <>
        <Surface style={styles.preview}><AppearancePreview settings={p} width={196} height={131} /></Surface>
        <Choice title="Кнопка подключения" options={buttonOptions} value={p.buttonStyle} onChange={(value) => model.update('buttonStyle', value)} />
        <Choice title="Навигация" options={navOptions} value={p.navigation} onChange={(value) => model.update('navigation', value)} />
      </>}
      {page === 3 && <>
        <Choice title="Производительность" options={performanceOptions} value={p.performance}
          onChange={(value) => model.update('performance', value)} />
        <Toggle label="Тактильный отклик" value={p.haptics} onChange={(value) => model.update('haptics', value)} />
        <Toggle label="Адаптивная оптимизация" detail="Эксперимент. Реакция на нагрев требует нативной версии."
          value={p.adaptive} onChange={(value) => model.update('adaptive', value)} />
        <Toggle label="Подключаться при запуске" detail="По последнему выбранному профилю"
          value={p.autoConnect} onChange={(value) => model.update('autoConnect', value)} />
        <Toggle label="Восстанавливать подключение после потери сети" value={p.autoReconnect}
          onChange={(value) => model.update('autoReconnect', value)} />
      </>}
      {page === 4 && <>
        <Surface><Text variant="heading">Добавить профиль</Text>
          <Text muted>Перейдите в «Профили», чтобы выбрать способ импорта.</Text>
          <Button icon="add" label="Открыть профили" variant="tonal" onPress={() => {
            model.finishOnboarding(); onOpenProfiles();
          }} />
        </Surface>
      </>}
    </ScrollView>
    </MotionContent>
    <View style={[styles.footer, { paddingHorizontal: space + 4 }]}>
      <Button label={page < pages.length - 1 ? 'Продолжить' : 'Готово'} icon={page < pages.length - 1 ? 'arrow-forward' : 'checkmark'}
        onPress={page < pages.length - 1 ? () => setPage(page + 1) : model.finishOnboarding} />
    </View>
  </View>;
}

const styles = StyleSheet.create({
  progress: { flexDirection: 'row', gap: 5, marginTop: 3, marginBottom: 8 },
  mark: { height: 4, borderRadius: 2 },
  content: { flexGrow: 1, paddingVertical: 14, gap: 16 },
  intro: { justifyContent: 'center', gap: 17 },
  introCopy: { maxWidth: 345 },
  hero: { width: 166, height: 145, alignItems: 'center', justifyContent: 'center', marginBottom: 6 },
  power: { width: 94, height: 94, alignItems: 'center', justifyContent: 'center' },
  footer: { paddingVertical: 10 },
  preview: { alignItems: 'center' },
});
