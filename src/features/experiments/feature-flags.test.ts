import assert from 'node:assert/strict';
import { test } from 'node:test';
import { defaultPreferences, deserializeSettings, initialSettings, parsePreset, selectAppearance, serializePreset } from '../settings/settings-state.ts';
import { experimentFlags, runtimePreferences } from './feature-flags.ts';

const normal = { available: true, lowPower: false, thermal: 0, active: true, maximumFrameRate: 120 };

test('all new experiments default off and legacy presets gain safe defaults', () => {
  const flags = experimentFlags(defaultPreferences, false, normal);
  for (const value of Object.values(flags)) assert.equal(value, false);
  const legacy = parsePreset(JSON.stringify({ format: 'kivora-preset', version: 1, name: 'Старый', appearance: { seed: '#123456' } }));
  assert.equal(legacy?.appearance.experimentLevitation, false);
  assert.equal(legacy?.appearance.experimentSafeStartup, false);
});

test('safe launch and temporary constraints never overwrite saved experiment choices or VPN', () => {
  const preferences = { ...defaultPreferences, experimentInteractiveTabs: true, experimentLevitation: true, experimentSpringPhysics: true,
    experimentFastScroll: true, experimentUnloadScreens: true, experimentSpatialCards: true, adaptive: true, swipeTabs: true, restoreLastTab: true };
  const original = JSON.stringify(preferences);
  const safe = experimentFlags(preferences, true, normal);
  assert.ok(Object.values(safe).every((value) => !value));
  assert.equal(experimentFlags(preferences, false, normal, true).unloadScreens, false);
  assert.equal(experimentFlags(preferences, false, { ...normal, lowPower: true }).springPhysics, false);
  assert.equal(runtimePreferences(preferences, { ...normal, thermal: 2 }, false).interval, 5000);
  assert.equal(runtimePreferences(preferences, normal, false).interval, preferences.interval);
  assert.equal(JSON.stringify(preferences), original);
  assert.equal(runtimePreferences(preferences, normal, true), preferences);
});

test('experiment flags survive persistence and preset export without operational data', () => {
  const state = deserializeSettings(JSON.stringify({ ...initialSettings, preferences: { ...defaultPreferences, experimentSafeStartup: true, experimentSpatialCards: true } }));
  const preset = parsePreset(serializePreset('Эксперименты', selectAppearance(state.preferences)));
  assert.ok(preset);
  assert.equal(preset.appearance.experimentSafeStartup, true);
  assert.equal(preset.appearance.experimentSpatialCards, true);
  assert.equal(Object.hasOwn(preset.appearance, 'vpn'), false);
});
