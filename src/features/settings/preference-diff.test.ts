import assert from 'node:assert/strict';
import { test } from 'node:test';
import { changedPreferences, resetPreference } from './preference-diff.ts';
import { defaultPreferences, deserializeSettings, initialSettings, parsePreset, selectAppearance, serializePreset, updatePreferences } from './settings-state.ts';

test('changed parameters derive automatically from defaults, including nested fields and new presentation values', () => {
  assert.deepEqual(changedPreferences(defaultPreferences), []);
  const p = updatePreferences(defaultPreferences, { previewMode: 'list', previewSelection: 'corner', metricPairLayout: 'combined',
    barLayout: 'mirrored', collapsedStatistics: ['traffic'], notifications: { ...defaultPreferences.notifications, errors: false },
    tabDensity: { profiles: 'compact' }, vpn: { ...defaultPreferences.vpn, mtu: 1350 } });
  const paths = changedPreferences(p).map(({ path }) => path.join('.'));
  assert.ok(paths.includes('previewMode') && paths.includes('notifications.errors') && paths.includes('tabDensity.profiles') && paths.includes('vpn.mtu'));
  const reset = resetPreference(p, ['notifications', 'errors']);
  assert.equal(reset.notifications.errors, true);
  assert.equal(reset.previewMode, 'list');
  assert.equal(reset.vpn.mtu, 1350);
  assert.deepEqual(resetPreference(p, ['tabDensity', 'profiles']).tabDensity, {});
  assert.equal(resetPreference(p, ['__proto__', 'fake']), p);
});

test('statistics collapse and selector styling persist and round-trip through old-compatible presets', () => {
  const p = updatePreferences(defaultPreferences, { previewSelection: 'corner', settingDescriptions: 'minimal', collapsedStatistics: ['traffic', 'speed'], barLayout: 'paired' });
  const state = deserializeSettings(JSON.stringify({ ...initialSettings, preferences: p }));
  const preset = parsePreset(serializePreset('Статистика', selectAppearance(state.preferences)));
  assert.ok(preset);
  assert.deepEqual(preset.appearance.collapsedStatistics, ['traffic', 'speed']);
  assert.equal(preset.appearance.barLayout, 'paired');
  assert.equal(preset.appearance.previewSelection, 'corner');
  assert.equal(deserializeSettings(JSON.stringify({ version: 1, preferences: { theme: 'dark' } })).preferences.previewMode, 'visual');
});
