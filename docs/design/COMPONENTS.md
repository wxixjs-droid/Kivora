# UI contract
Flat Material 3 Expressive, no gradients/glow. Semantic colors generated from seed; sample dark palette in README. Technical starting values (adjust after device review): 4pt spacing grid, 16pt page padding, 44pt minimum interactive target, 52pt profile row, 2pt row gap, 16–28pt card radius. Safe areas and keyboard avoidance mandatory. Text scaling must not clip controls. Reduced motion overrides expressive animation.
## Home
Header Kivora; central connection module; status; active server card; navigation. No quota, traffic, subscription lists. Wide button variant bottom within thumb reach. Circle is genuinely circular. Slider: horizontal capsule, thumb follows finger, right connects, left disconnects, incomplete gesture returns; do not trigger on accidental short drag. Provide accessible action alternative. Pending operation cancellable. Error card temporary, only Open log. Card opens Profiles directly. Layout customization cannot hide connection control.
## Navigation
Standard bottom bar with labels and selected pill; floating pill expands selected tab to label; split floating panel with separate settings. All share same route state. Experimental horizontal swipes must not conflict with slider, lists or sheets.
## Profiles
Header search/add/refresh controls; filter button opens sheet. Favorites fixed above collapsible groups. Row compact; optional flag, protocol, latency, color. Selection indication independent of latency. Tap selects; long press opens sheet. Group long press management; group tap expands. No extra ellipsis per row. Preserve scroll on refresh. Empty state geometric illustration + add action.
## Statistics
Subscription selection on this tab only. Provider quota, expiry, config count; local 7-day chart and session speeds. Missing provider data displayed as unknown. Bar default, line/area optional. Do not mix local traffic with provider quota.
## Settings
Sections: connection, subscriptions, notifications, personalization, backup, advanced editor, experiments, About, diagnostics (last). Exact intermediate order provisional. Personalization nested screens with live preview, no Apply. Reset confirmation at all levels. Experimental list exactly two approved items. No Face ID.
## Widgets
See references/widgets.svg. Medium Capsule: server header, protocol/latency, wide capsule. Medium Circle: left round power control, right status/server/chips. Small 02A: server details above capsule, status below. Small 02B: status above capsule, server card below. Independent optional fields and palette. Native widget interaction is tap only; app slider drag is separate. No generated image concepts.
## Motion
Provisional durations: 150–250ms for simple transitions, 250–400ms for expressive morph; use reduced motion and avoid artificial splash delay. Never animate fake network success. Haptics independently switchable.
