import assert from 'node:assert/strict';
import { test } from 'node:test';
import { initialProfiles, recoverProfiles } from './profile-state.ts';
import { orderedSubscriptions, profileRowLayouts, profileRows, selectedRowIndex } from './profile-layout.ts';
import { defaultPreferences } from '../settings/settings-state.ts';

test('pinned subscriptions retain manual order within each partition and persist without copies', () => {
  const state = initialProfiles();
  state.subscriptions[1].pinned = true;
  const loaded = recoverProfiles(JSON.stringify(state));
  assert.deepEqual(orderedSubscriptions(loaded.subscriptions).map(({ id }) => id), ['reserve', 'main']);
  assert.equal(loaded.subscriptions.length, 2);
  assert.equal(recoverProfiles(JSON.stringify(initialProfiles())).subscriptions[0].pinned, false);
});

test('grid pairs stay inside groups, favorites reference originals, collapse preserves selection', () => {
  const state = initialProfiles();
  state.selectedId = state.profiles[2].id;
  const rows = profileRows(state, state.profiles, true, true);
  const selected = rows[selectedRowIndex(rows, state.selectedId)];
  assert.ok('profiles' in selected);
  assert.equal(selected.source, 'main');
  assert.equal(selected.profiles.length, 1);
  const favorite = rows.find((row) => 'source' in row && row.source === 'favorites');
  assert.ok(favorite && 'profiles' in favorite);
  assert.equal(favorite.profiles[0], state.profiles[0]);
  const collapsed = profileRows({ ...state, collapsed: ['main'] }, state.profiles, true, true);
  assert.equal(selectedRowIndex(collapsed, state.selectedId), -1);
  assert.equal(state.selectedId, state.profiles[2].id);
  assert.equal(profileRows(state, [], false, false).length, 0);
});

test('virtualized row metrics cover the complete list and expand with accessible text scale', () => {
  const state = initialProfiles();
  const rows = profileRows(state, state.profiles, false, true);
  const normal = profileRowLayouts(rows, defaultPreferences, 56, 1);
  const large = profileRowLayouts(rows, { ...defaultPreferences, fontScale: 1.25, nameLines: 2 }, 56, 2);
  normal.forEach((row, index) => {
    assert.ok(row.length >= 44);
    assert.equal(row.offset, index ? normal[index - 1].offset + normal[index - 1].length : 0);
    assert.ok(large[index].length > row.length);
  });
});
