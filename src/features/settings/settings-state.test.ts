import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  defaultPreferences, deserializeSettings, initialSettings, parsePreset,
  resetSettings, selectAppearance, serializePreset, updatePreferences,
} from './settings-state.ts';

test('phase two component styles survive restart and preset export without operational data', () => {
  const preferences = updatePreferences(defaultPreferences, {
    actionButtonShape: 'expressive', interactiveChipStyle: 'outlined', surfaceStyle: 'mixed', textFieldStyle: 'capsule',
  });
  const saved = deserializeSettings(JSON.stringify({ ...initialSettings, preferences }));
  const exported = parsePreset(serializePreset('Компоненты', selectAppearance(saved.preferences)));
  assert.ok(exported);
  for (const key of ['actionButtonShape', 'interactiveChipStyle', 'surfaceStyle', 'textFieldStyle'] as const) {
    assert.equal(exported.appearance[key], preferences[key]);
  }
  assert.equal(Object.hasOwn(exported.appearance, 'vpn'), false);
  assert.equal(saved.preferences.vpn.mtu, defaultPreferences.vpn.mtu);
});

test('legacy presets gain component defaults and remain separate from working appearance', () => {
  const legacy = { format: 'kivora-preset', version: 1, name: 'Старый', appearance: { seed: '#123456', navigation: 'split' } };
  const preset = parsePreset(JSON.stringify(legacy));
  assert.ok(preset);
  assert.equal(preset.appearance.textFieldStyle, 'filled');
  assert.equal(preset.appearance.navigation, 'split');
  const original = JSON.stringify(preset);
  const changed = updatePreferences({ ...defaultPreferences, ...preset.appearance }, { textFieldStyle: 'outlined' });
  assert.equal(changed.textFieldStyle, 'outlined');
  assert.equal(JSON.stringify(preset), original);
  assert.equal(parsePreset(JSON.stringify({ ...legacy, appearance: { textFieldStyle: 'unknown' } })), null);
});

test('safe operational defaults and only approved experiments', () => {
  assert.equal(defaultPreferences.autoConnect, false);
  assert.equal(defaultPreferences.autoReconnect, false);
  assert.equal(defaultPreferences.swipeTabs, false);
  assert.equal(defaultPreferences.restoreLastTab, false);
  assert.equal(defaultPreferences.adaptive, false);
  assert.deepEqual(defaultPreferences.notifications, {
    errors: true, connectionLost: true, expiry: true, connectionSuccess: false, updateSuccess: false,
  });
});

test('profile presentation migrates, persists and exports without profile records', () => {
  const preferences = updatePreferences(defaultPreferences, { profileLayout: 'grid', subscriptionContainer: 'separate',
    subscriptionHeader: 'progress', collapseProfilesHeader: true, profileSwipes: true, jumpToSelected: true,
    showGroupCounts: false, profileSwipeLeft: 'hide', profileSwipeRight: 'ping' });
  const saved = deserializeSettings(JSON.stringify({ ...initialSettings, preferences }));
  const preset = parsePreset(serializePreset('Профили', selectAppearance(saved.preferences)));
  assert.ok(preset);
  assert.equal(preset.appearance.profileLayout, 'grid');
  assert.equal(preset.appearance.profileSwipeLeft, 'hide');
  assert.equal(preset.appearance.showGroupCounts, false);
  assert.equal(Object.hasOwn(preset.appearance, 'profiles'), false);
  const legacy = parsePreset(JSON.stringify({ format: 'kivora-preset', version: 1, name: 'Старый', appearance: { theme: 'dark' } }));
  assert.equal(legacy?.appearance.subscriptionContainer, 'unified');
  assert.equal(legacy?.appearance.profileSwipes, false);
});

test('navigation and heading settings round-trip while legacy labels follow their existing navigation style', () => {
  const legacy = deserializeSettings(JSON.stringify({ ...initialSettings, preferences: { navigation: 'floating' } }));
  assert.equal(legacy.preferences.navigationLabels, undefined);
  assert.equal(legacy.preferences.hideNavigationOnScroll, false);
  const preferences = updatePreferences(legacy.preferences, { navigationLabels: 'icons', navigationSize: 'large', headingStyle: 'center',
    timerStyle: 'blocks', hideNavigationOnScroll: true });
  const preset = parsePreset(serializePreset('Навигация', selectAppearance(preferences)));
  assert.ok(preset);
  assert.equal(preset.appearance.navigationLabels, 'icons');
  assert.equal(preset.appearance.timerStyle, 'blocks');
  assert.equal(preset.appearance.hideNavigationOnScroll, true);
  assert.equal(updatePreferences(preferences, { seed: '#123456' }).navigationLabels, 'icons');
  assert.equal(updatePreferences(preferences, { navigation: 'floating' }).navigationLabels, 'icons');
});

test('all second-part component variants persist and round-trip through preset allowlist', () => {
  const styles = {
    switchStyle: 'expressive', choicePresentation: 'menu', sliderStyle: 'segmented', sheetStyle: 'floating',
    dialogStyle: 'compact', checkboxStyle: 'circle', progressStyle: 'segmented', settingsGroupStyle: 'solid',
    segmentStyle: 'outlined', showSettingsIcons: false,
  } as const;
  const preferences = updatePreferences(defaultPreferences, styles);
  const state = deserializeSettings(JSON.stringify({ ...initialSettings, preferences }));
  const preset = parsePreset(serializePreset('Варианты', selectAppearance(state.preferences)));
  assert.ok(preset);
  for (const [key, value] of Object.entries(styles)) {
    assert.equal(preset.appearance[key as keyof typeof styles], value);
  }
  assert.equal(Object.hasOwn(preset.appearance, 'vpn'), false);
  assert.equal(parsePreset(JSON.stringify({format:'kivora-preset',version:1,name:'Некорректный',appearance:{switchStyle:'fake'}})), null);
});

test('legacy settings gain component defaults without changing VPN settings or named presets', () => {
  const state = deserializeSettings(JSON.stringify({ ...initialSettings,
    preferences: { theme: 'dark', vpn: { mtu: 1350, stack: 'mixed' } },
    presets: [{ id:'old',name:'Старый',appearance:{seed:'#123456'} }], activePresetId:'old',
  }));
  assert.equal(state.preferences.switchStyle, 'material');
  assert.equal(state.preferences.choicePresentation, 'inline');
  assert.equal(state.preferences.showSettingsIcons, true);
  assert.equal(state.preferences.vpn.mtu, 1350);
  assert.equal(state.preferences.vpn.stack, 'mixed');
  assert.equal(state.activePresetId, 'old');
  const next = updatePreferences(state.preferences, { switchStyle:'minimal', showSettingsIcons:false });
  assert.equal(state.presets[0].appearance.switchStyle, 'material');
  assert.equal(next.vpn.mtu,1350);
});

test('partial legacy settings retain valid fields while filling missing defaults', () => {
  const state = deserializeSettings(JSON.stringify({version: 0, onboardingDone: true, preferences: {
    theme: 'dark', seed: '#198846', homeOrder: ['server', 'connection'], buttonSize: -5,
    tabDensity: {profiles: 'compact', home: 'invalid'}, bogus: true,
  }}));
  assert.equal(state.onboardingDone, true);
  assert.equal(state.preferences.theme, 'dark');
  assert.equal(state.preferences.seed, '#198846');
  assert.deepEqual(state.preferences.homeOrder, ['server', 'connection', 'status']);
  assert.deepEqual(state.preferences.tabDensity, {profiles: 'compact'});
  assert.equal(state.preferences.buttonSize, defaultPreferences.buttonSize);
  assert.equal(Object.hasOwn(state.preferences, 'bogus'), false);
});

test('preset allowlist strips device-local and runtime fields and rejects invalid imports', () => {
  const preferences = {...defaultPreferences, font: 'custom' as const, customFontUri: 'file:///local/font.ttf', autoConnect: true, swipeTabs: true};
  const json = serializePreset('Океан', selectAppearance(preferences));
  assert.doesNotMatch(json, /autoConnect|file:\/\/\/|notifications/);
  assert.equal(parsePreset(json)?.appearance.swipeTabs, true);
  assert.equal(parsePreset(json)?.appearance.font, 'custom');
  assert.equal(parsePreset('{'), null);
  assert.equal(parsePreset(JSON.stringify({format: 'kivora-preset', version: 1, name: 'Шрифт', appearance: {fontScale: 900}})), null);
  assert.equal(parsePreset(JSON.stringify({format: 'kivora-preset', version: 1, name: 'Шрифт', appearance: {credentials: 'forbidden'}})), null);
  assert.equal(parsePreset(JSON.stringify({format: 'kivora-preset', version: 2, name: 'Шрифт', appearance: {font: 'system'}})), null);
});

test('changing performance derives the statistics interval', () => {
  const smooth = updatePreferences(defaultPreferences, {performance: 'smooth'});
  assert.equal(smooth.frameRate, 120);
  assert.equal(smooth.interval, 1000);
  const custom = updatePreferences(smooth, {performance: 'custom', customFrameRate: 30});
  assert.equal(custom.frameRate, 30);
  assert.equal(custom.interval, 5000);
});

test('reset preserves saved presets and keeps onboarding complete', () => {
  const preset = {id: 'p', name: 'Вид', appearance: selectAppearance({...defaultPreferences, theme: 'dark'})};
  const working = {...initialSettings, presets: [preset], onboardingDone: true, activePresetId: 'p', preferences: {...defaultPreferences, autoConnect: true, theme: 'dark' as const}};
  const next = resetSettings(working, 'appearance');
  assert.deepEqual(next.presets, [preset]);
  assert.equal(next.preferences.theme, defaultPreferences.theme);
  assert.equal(next.preferences.autoConnect, true);
  const all = resetSettings(next, 'all');
  assert.deepEqual(all.presets, [preset]);
  assert.equal(all.onboardingDone, true);
  assert.equal(all.preferences.autoConnect, false);
});

test('new profile styling and VPN options migrate without losing appearance or operational settings', () => {
  const previous = {...defaultPreferences, theme: 'dark', autoConnect: true};
  const recovered = deserializeSettings(JSON.stringify({version: 1, networkRecoveryVersion: 1, preferences: previous}));
  assert.equal(recovered.preferences.theme, 'dark');
  assert.equal(recovered.preferences.vpn.mtu, 1400);
  const changed = updatePreferences(recovered.preferences, {profileIconShape: 'arch', profileGroupStyle: 'outlined',
    vpn: {...defaultPreferences.vpn, mtu: 1360}});
  const preset = serializePreset('Арка', selectAppearance(changed));
  assert.equal(parsePreset(preset)?.appearance.profileIconShape, 'arch');
  assert.doesNotMatch(preset, /pingTimeout|bypassDomains|1360/);
  assert.equal(changed.autoConnect, true);
});

test('crash recovery disables automatic startup work once and keeps user data and appearance', () => {
  const before = {version: 1, onboardingDone: true, preferences: {
    ...defaultPreferences, pingOnLaunch: true, autoConnect: true, restoreLastTab: true, seed: '#357C55',
  }};
  const recovered = deserializeSettings(JSON.stringify(before));
  assert.equal(recovered.preferences.pingOnLaunch, false);
  assert.equal(recovered.preferences.autoConnect, false);
  assert.equal(recovered.preferences.restoreLastTab, false);
  assert.equal(recovered.preferences.seed, '#357C55');
  assert.equal(recovered.onboardingDone, true);
  const saved = {...recovered, preferences: {...recovered.preferences, pingOnLaunch: true}};
  assert.equal(deserializeSettings(JSON.stringify(saved)).preferences.pingOnLaunch, true);
});
