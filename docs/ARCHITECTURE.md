# Архитектура (предложение, не утверждённый выбор библиотек)
Использовать strict TypeScript. Expo Router или совместимый навигатор выбрать после проверки SDK. UI не импортирует нативные модули напрямую.
```
app/                 routes, layouts
src/design/          tokens, theme, typography, motion
src/components/      reusable controls, sheets, cards
src/features/        home, profiles, statistics, settings, onboarding
src/domain/          types, validation, pure state transitions
src/adapters/        mock, native boundary, storage
src/state/           persistent settings, runtime state
src/fixtures/        synthetic data only
src/tests/           unit and integration
```
## Границы
ConnectionAdapter: observe state, request connect/disconnect/cancel. Runtime state authoritative from adapter; stale responses ignored using operation IDs. Serialize operations; never show connected before confirmation. Mock adapter deterministic, with success/failure/cancel scenarios; clearly labeled in dev builds.
Profile repository: stable local IDs, subscription ownership, favorites by ID, selection by ID. Refresh transaction: validate result, compute diff, retain previous data on failure, preserve UI state, handle deleted selected profile. Do not equate empty invalid response with valid deletion.
Settings repository: versioned schema, validate imported JSON, migrate old versions, merge missing defaults, reject invalid values without losing current settings. Persist atomic snapshots; debounce disk writes if needed but UI updates immediately. Presets contain appearance and approved experiments only. Runtime VPN state and credentials excluded.
Statistics adapter: provider metadata and local counters separate; missing values shown as unknown, never invented. Fixture values labeled mock. Native and mock implementations interchangeable.
Native boundaries: VPN, raw TCP, WidgetKit, iCloud, Quick Actions. Stage 1 uses placeholders/fixtures where unsupported. Do not import unsupported modules in Expo Go path. Native compatibility and entitlements verified before implementation.
## Data entities
Subscription: id, displayName, source reference, refresh status, lastSuccessfulRefresh, provider metadata.
Profile: id, subscriptionId or local, name, protocol, optional country, secret reference, latency result.
Latency: unknown | checking | measured | timeout | error; measuredAt optional; TCP label explicit.
Connection: disconnected | connecting | connected | reconnecting | disconnecting | error.
Appearance: theme, seed, navigation, buttonStyle, font, global geometry, per-tab overrides, motion, haptics, home layout, profile fields, chart style, widget appearance.
Operational settings: refresh, notifications, auto-connect, auto-reconnect; separate from appearance presets.
