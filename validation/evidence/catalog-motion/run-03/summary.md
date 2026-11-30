# Browser evidence run 03

Command: `node tools/tests/catalog_motion_browser.mjs "<chrome>" "<this directory>"`

Observed: Chrome/158.0.8127.37, CDP 1.3, win32 10.0.26300, 105.63 seconds.

- 108 canonical controls: 127 product actions across canonical plus editions, 103 study actions, 108 reduced-motion passes, 108 forced-colors passes.
- 62 Product Kit and 60 Agent Context controls exercised over file URLs.
- 16 blueprint/extension pages checked in light, dark, amoled and system appearance, with standard, compact and comfortable density.
- 6 keyboard checks used trusted Tab/Enter/Escape input; 8 script-disabled checks verified static initial values.
- `per-id.jsonl` has one line per ID and mode. `changed:true` records a real product state change; `study` records a catalog-only geometry study with its mark and animation counts.
- Screenshots: `KP-003-360-state.png`, `B06-768-state.png`, `dialog-360-open.png`, `spinner-360-loading.png`, `KSS-02-768-study.png`, `typography-768-study.png`, `B06-768-dark-compact.png`, `KDPV-768-amoled.png`.
- Limitations: Chrome only. This is not assistive-technology, visual-approval or signature-recognition evidence.
