---
name: kivora-architecture
description: Kivora project guidance for kivora-architecture
---
Read docs/SPEC.md and docs/design/README.md.
Separate UI, domain state, persistence and platform adapters. Use mock adapters in Expo Go and explicit capability checks. Validate imports and version preset schemas. Never store secrets in exported presets or logs.
