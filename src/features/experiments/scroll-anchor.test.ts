import assert from 'node:assert/strict';
import { test } from 'node:test';
import { restoreScrollAnchor } from './scroll-anchor.ts';
import { initialProfiles } from '../profiles/profile-state.ts';
import { profileRowLayouts, profileRows, type ProfileRow } from '../profiles/profile-layout.ts';
import { defaultPreferences } from '../settings/settings-state.ts';

test('a saved profile remains the scroll anchor after switching list to grid and changing text size', () => {
  const state = initialProfiles();
  const rows = profileRows(state, state.profiles, true, true);
  const metrics = profileRowLayouts(rows, { ...defaultPreferences, profileLayout: 'grid', fontScale: 1.25, nameLines: 2 }, 56, 1);
  const keys = (row: ProfileRow) => 'profiles' in row ? row.profiles.map(({ id }) => `${row.source}:${id}`) : [row.key];
  const restored = restoreScrollAnchor(rows, { y: 2000, key: 'main:demo-amsterdam', inner: 7 }, keys, (index) => metrics[index]);
  const row = rows[restored.index];
  assert.ok('profiles' in row && row.profiles.some(({ id }) => id === 'demo-amsterdam'));
  assert.equal(restored.y, metrics[restored.index].offset + 7);
  assert.deepEqual(restoreScrollAnchor([], { y: 0 }, keys), { y: 0, index: 0 });
});
