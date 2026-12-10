import { useState } from 'react';
import { Button, ConfirmationDialog, Surface, Text } from '../../components/ui';
import { changedPreferences, resetPreference, settingValue, type PreferenceChange } from './preference-diff';
import type { SettingsModel } from './use-settings';

export function ChangedSettings({ model }: { model: SettingsModel }) {
  const [reset, setReset] = useState<PreferenceChange | null>(null);
  const changes = changedPreferences(model.preferences);
  return <>
    <Text strong>Изменено параметров: {changes.length}</Text>
    {!changes.length && <Surface><Text muted>Все параметры имеют стандартные значения.</Text></Surface>}
    {changes.map((entry) => <Surface key={entry.path.join('.')}>
      <Text strong>{entry.label}</Text><Text muted variant="label">Стандартное: {settingValue(entry.baseline)}</Text>
      <Text variant="label">Текущее: {settingValue(entry.value)}</Text>
      <Button label={`Сбросить: ${entry.label}`} variant="plain" onPress={() => setReset(entry)} />
    </Surface>)}
    <ConfirmationDialog visible={reset !== null} title="Сбросить параметр?" detail={reset?.label ?? ''} actionLabel="Сбросить"
      onClose={() => setReset(null)} onConfirm={() => {
        if (reset) model.setState((previous) => ({ ...previous, preferences: resetPreference(previous.preferences, reset.path) }));
      }} />
  </>;
}
