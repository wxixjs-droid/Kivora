# Execution gates
1. Bootstrap: inspect environment, initialize Expo TypeScript in existing root without deleting docs, pin lockfile, set scripts, establish theme tokens and mock adapter. Gate: project starts in Expo Go, typecheck passes.
2. Shell: four tabs, three navigation styles, home connection variants and state machine. Gate: UI01–05.
3. Profiles and statistics: synthetic fixtures, groups, search, filters, sheets, refresh state, charts. Gate: P01–06, S01–02.
4. Personalization: persistent settings, theme generation, fonts, overrides, presets, reset, onboarding, notifications UI, diagnostics, widget previews. Gate: T01–06, W01.
5. Device review: user tests on iPhone via Expo Go; record screenshots and corrections. Gate: E01–02. Do not move to native integration until user confirms interface.
6. Native feasibility: verify Apple capabilities, compatible engine/license, build profile, signing, iCloud and widgets. Native implementation and signed IPA only after prerequisites. Keep Expo-compatible UI path. Gate N01–02.
After each gate: update STATUS, run checks, record unresolved issues. No arbitrary feature expansion.
