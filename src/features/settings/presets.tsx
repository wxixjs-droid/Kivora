import * as Clipboard from 'expo-clipboard';
import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { ActionRow, Button, ConfirmationContent, IconButton, Input, Sheet, Surface, Text, shared, type Notify } from '../../components/ui';
import { useTheme } from '../../design/theme';
import { AppearancePreview } from './appearance';
import { defaultPreferences, parsePreset, selectAppearance, serializePreset, updatePreferences, type Preset } from './settings-state';
import type { SettingsModel } from './use-settings';
import { AppearanceOption } from './appearance-option';

function uniqueId() {
  return `preset-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function Presets({ model, notify }: { model: SettingsModel; notify: Notify }) {
  const { radius } = useTheme();
  const { state, setState, preferences } = model;
  const [dialog, setDialog] = useState<'new' | 'actions' | 'rename' | 'delete' | 'unsaved' | 'compare' | 'restore' | null>(null);
  const [subject, setSubject] = useState<Preset>();
  const [name, setName] = useState('');
  const [useDefaults, setUseDefaults] = useState(false);
  const [nextPreset, setNextPreset] = useState<Preset>();
  const working = selectAppearance(preferences);
  const active = state.presets.find(({ id }) => id === state.activePresetId);
  const dirty = active !== undefined && JSON.stringify(working) !== JSON.stringify(active.appearance);
  const close = () => setDialog(null);

  function switchTo(preset: Preset, save: boolean) {
    setState((previous) => ({
      ...previous, activePresetId: preset.id, preferences: updatePreferences(previous.preferences, preset.appearance),
      presets: save ? previous.presets.map((item) => item.id === previous.activePresetId
        ? { ...item, appearance: selectAppearance(previous.preferences) } : item) : previous.presets,
    }));
    close();
  }

  function select(preset: Preset) {
    if (active?.id === preset.id) return;
    if (dirty) {
      setNextPreset(preset);
      setDialog('unsaved');
    } else {
      switchTo(preset, false);
    }
  }

  function create() {
    if (!name.trim()) return;
    const preset: Preset = { id: uniqueId(), name: name.trim(), appearance: useDefaults ? selectAppearance(defaultPreferences) : working };
    const activate = nextPreset ?? preset;
    setState((previous) => ({
      ...previous, presets: [...previous.presets, preset], activePresetId: activate.id,
      preferences: updatePreferences(previous.preferences, activate.appearance),
    }));
    setNextPreset(undefined);
    close();
  }

  async function importPreset() {
    try {
      const result = await DocumentPicker.getDocumentAsync({ type: ['application/json', 'text/plain'], copyToCacheDirectory: true });
      if (result.canceled) return;
      const asset = result.assets[0];
      if ((asset.size ?? 0) > 200_000) {
        notify('Файл пресета слишком большой');
        return;
      }
      const text = asset.file ? await asset.file.text() : await new File(asset.uri).text();
      const parsed = parsePreset(text);
      if (!parsed) {
        notify('Файл пресета не поддерживается');
        return;
      }
      setState((previous) => ({ ...previous, presets: [...previous.presets, { ...parsed, id: uniqueId() }] }));
      notify('Пресет импортирован');
    } catch {
      notify('Не удалось импортировать пресет');
    }
  }

  async function exportPreset(preset: Preset) {
    try {
      const json = serializePreset(preset.name, preset.appearance);
      if (Platform.OS === 'web' || !await Sharing.isAvailableAsync()) {
        await Clipboard.setStringAsync(json);
        notify('JSON пресета скопирован');
        return;
      }
      const file = new File(Paths.cache, `kivora-preset-${Date.now()}.json`);
      file.create();
      file.write(json);
      await Sharing.shareAsync(file.uri, { mimeType: 'application/json', UTI: 'public.json' });
    } catch {
      notify('Не удалось экспортировать пресет');
    }
  }

  const title = dialog ? {
    new: 'Новый пресет', actions: subject?.name ?? 'Пресет', rename: 'Переименовать пресет',
    delete: 'Удалить пресет?', unsaved: 'Несохранённые изменения', compare: 'Сравнение оформления', restore: 'Вернуть сохранённый вид?',
  }[dialog] : '';
  return <>
    <View style={shared.wrap}>
      <Button label="Создать" icon="add" onPress={() => { setName(''); setNextPreset(undefined); setUseDefaults(false); setDialog('new'); }} />
      <Button label="Импорт JSON" icon="download-outline" variant="tonal" onPress={() => void importPreset()} />
    </View>
    {state.presets.length === 0 && <Surface><Text muted>Сохраните текущее оформление, чтобы быстро вернуться к нему.</Text></Surface>}
    {dirty && active && <Surface><Text variant="label">Оформление «{active.name}» изменилось</Text>
      <Button variant="outlined" label="Сравнить оформление" onPress={() => setDialog('compare')} />
      <Button variant="tonal" label="Сохранить изменения" onPress={() => {
        setState((previous) => ({ ...previous, presets: previous.presets.map((preset) => preset.id === active.id
          ? { ...preset, appearance: selectAppearance(previous.preferences) } : preset) }));
        notify('Пресет сохранён');
      }} />
    </Surface>}
    {state.presets.map((preset) => {
      const selected = preset.id === active?.id;
      const open = () => { setSubject(preset); setDialog('actions'); };
      return <View key={preset.id} style={[styles.preset, { borderRadius: radius }]}>
        <View style={shared.flex}><AppearanceOption label={preset.name} selected={selected} onPress={() => select(preset)} onLongPress={preferences.contextMenu === 'longPress' ? open : undefined}>
          <AppearancePreview settings={preset.appearance} width={90} height={60} />
        </AppearanceOption></View>
        {preferences.contextMenu === 'ellipsis' && <IconButton name="ellipsis-horizontal" label={`Действия: ${preset.name}`} onPress={open} />}
      </View>;
    })}
    <Sheet visible={dialog !== null} title={title} onClose={close} presentation={dialog === 'delete' || dialog === 'restore' ? 'dialog' : 'sheet'}>
      {dialog === 'compare' && active && <>
        <View style={[shared.row, { alignItems: 'flex-start', flexWrap: 'wrap' }]}>
          <View style={{ flex: 1, minWidth: 130, gap: 8 }}><Text strong>Сохранённое</Text><AppearancePreview settings={active.appearance} width={140} height={96} /></View>
          <View style={{ flex: 1, minWidth: 130, gap: 8 }}><Text strong>Текущее</Text><AppearancePreview settings={working} width={140} height={96} /></View>
        </View>
        <Button label="Сохранить текущий вид" onPress={() => {
          setState((previous) => ({ ...previous, presets: previous.presets.map((preset) => preset.id === active.id ? { ...preset, appearance: selectAppearance(previous.preferences) } : preset) }));
          close(); notify('Пресет сохранён');
        }} />
        <Button label="Восстановить сохранённое" variant="outlined" onPress={() => setDialog('restore')} />
      </>}
      {dialog === 'restore' && active && <ConfirmationContent detail="Несохранённые изменения оформления будут заменены сохранённым пресетом."
        actionLabel="Восстановить" onClose={close} onConfirm={() => {
          setState((previous) => ({ ...previous, preferences: updatePreferences(previous.preferences, active.appearance) }));
        }} />}
      {dialog === 'delete' && subject && <ConfirmationContent detail={`«${subject.name}» будет удалён из списка.`}
        actionLabel="Удалить" danger onClose={close} onConfirm={() => {
          setState((previous) => ({ ...previous, presets: previous.presets.filter(({ id }) => id !== subject.id),
            activePresetId: previous.activePresetId === subject.id ? null : previous.activePresetId }));
        }} />}
      {dialog === 'new' && <>
        <Input accessibilityLabel="Название пресета" maxLength={80} value={name} onChangeText={setName} placeholder="Название" />
        {preferences.previewMode === 'visual' && <Surface style={{ alignItems: 'center' }}>
          <AppearancePreview settings={useDefaults ? defaultPreferences : working} width={166} height={110} />
        </Surface>}
        <Button label={useDefaults ? 'Стандартный вид' : 'Текущее оформление'} variant="tonal"
          onPress={() => setUseDefaults(!useDefaults)} />
        <Button label="Создать пресет" disabled={!name.trim()} onPress={create} />
      </>}
      {dialog === 'actions' && subject && <>
        <ActionRow icon="create-outline" label="Переименовать" onPress={() => { setName(subject.name); setDialog('rename'); }} />
        <ActionRow icon="copy-outline" label="Дублировать" onPress={() => {
          setState((previous) => ({ ...previous, presets: [...previous.presets, {
            ...subject, id: uniqueId(), name: `${subject.name.slice(0, 70)} · копия`,
          }] })); close();
        }} />
        <ActionRow icon="share-outline" label="Экспортировать JSON" onPress={() => { close(); void exportPreset(subject); }} />
        <ActionRow icon="trash-outline" label="Удалить" onPress={() => setDialog('delete')} />
      </>}
      {dialog === 'rename' && subject && <>
        <Input accessibilityLabel="Новое название пресета" maxLength={80} value={name} onChangeText={setName} />
        <Button label="Сохранить" disabled={!name.trim()} onPress={() => {
          setState((previous) => ({ ...previous, presets: previous.presets.map((preset) => preset.id === subject.id
            ? { ...preset, name: name.trim() } : preset) })); close();
        }} />
      </>}
      {dialog === 'unsaved' && nextPreset && <>
        <Text muted>Сохранить правки в «{active?.name}» перед переключением?</Text>
        <Button label="Сохранить и переключить" onPress={() => switchTo(nextPreset, true)} />
        <Button label="Сохранить как новый" variant="tonal" onPress={() => { setUseDefaults(false); setName(''); setDialog('new'); }} />
        <Button label="Переключить без сохранения" variant="plain" onPress={() => switchTo(nextPreset, false)} />
        <Button label="Отмена" variant="plain" onPress={close} />
      </>}
    </Sheet>
  </>;
}

const styles = StyleSheet.create({
  preset: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10 },
  presetMain: { flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1, paddingVertical: 8 },
});
