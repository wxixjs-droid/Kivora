import { useState } from 'react';
import { usePersistentState } from '../../state/use-persistent-state';
import { initialProfiles, recoverProfiles } from './profile-state';
import { isDemoRuntime } from '../../adapters/native-connection';

function recoverRuntimeProfiles(json: string | null) {
  const state = recoverProfiles(json);
  if (isDemoRuntime) return state;
  const profiles = state.profiles.filter((profile) => !profile.id.startsWith('demo-'));
  const ids = new Set(profiles.map(({ id }) => id));
  return { ...state, profiles, subscriptions: state.subscriptions.filter((subscription) => !subscription.demo),
    favoriteIds: state.favoriteIds.filter((id) => ids.has(id)), selectedId: state.selectedId && ids.has(state.selectedId) ? state.selectedId : null };
}

export function useProfiles() {
  const [initial] = useState(initialProfiles);
  const model = usePersistentState('kivora.profiles', initial, recoverRuntimeProfiles);
  const state = model.value;
  return { ...model, state, selected: state.profiles.find(({ id }) => id === state.selectedId) ?? null };
}

export type ProfilesModel = ReturnType<typeof useProfiles>;
