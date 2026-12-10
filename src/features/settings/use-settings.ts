import { usePersistentState } from '../../state/use-persistent-state';
import { deserializeSettings, initialSettings, updatePreferences, type Preferences } from './settings-state';

export function useSettings() {
  const { value: state, setValue: setState, ready, storageError } = usePersistentState(
    'kivora.settings', initialSettings, deserializeSettings,
  );
  return {
    state, setState, ready, storageError, preferences: state.preferences,
    update<K extends keyof Preferences>(key: K, value: Preferences[K]) {
      setState((previous) => ({
        ...previous, preferences: updatePreferences(previous.preferences, { [key]: value }),
      }));
    },
    finishOnboarding() {
      setState((previous) => ({ ...previous, onboardingDone: true }));
    },
    restartOnboarding() {
      setState((previous) => ({ ...previous, onboardingDone: false }));
    },
  };
}

export type SettingsModel = ReturnType<typeof useSettings>;
