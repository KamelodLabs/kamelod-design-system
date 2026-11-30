# Catalog studies

Open the [catalog directory](index.html), choose an ID, and follow the note at the specimen. Activate the specimen’s own controls to change its state. **Focus example control**, when available, only moves focus to one authored control. If that control is unavailable, follow the specimen’s instructions.

| Mode | What to expect |
| --- | --- |
| Product example | A note and, where authored, a focus shortcut. The guide does not select, type, submit, approve or grant permission. |
| Replay study | An optional annotation of a visible reference, figure or signature. It may scroll the subject into view instantly. The example itself is unchanged. |
| Show study | In reduced motion or forced colors, the annotation is still. Use Clear study or Escape from the study control to remove it. |
| No script | The directory, owner links, source fragments and static initial states remain available. Native HTML features still work where supported. |

## Adopt a specimen

Start with its contract and the paired `COMPONENT` fragment. Keep the native semantics, accessible names, keyboard behavior, focus return and actual state boundaries. For enhanced motion, take only the relevant rules from `examples/shared/specimen-motion.css` and their resolved KDL tokens, plus the scoped behavior from the referenced script where required. The displayed Popover fragment explains the native baseline and the additional placement and motion dependencies separately.

Replace recorded or synthetic content with your own data and connect outcomes to real application state. Do not copy fixture workflow shortcuts or `catalog-motion.js`, `catalog-motion.css` and their bindings into product code. These examples do not implement live approvals, publishing, purchasing, equipment or service integrations.

## Maintain a binding

Each owner page declares its entries on one deferred `catalog-motion.js` script, outside paired `COMPONENT` markers. Each row names the catalog ID, owner anchor, fixture, family, recipe, scoped study selector, subject label and note. Use `data-kdl-study="true"` for a study or `data-kdl-trigger="<selector>"` for one explicit focus target inside the fixture. Omit the selector for instruction only; never search another fixture or substitute a different action. Use `data-kdl-guide` for a prerequisite that the user can complete in the specimen. The editions carry only the bindings on their own included pages.

Choose a study target rendered in the initial state and outside `.well`, readback and action areas. A selector may follow an existing state (for example, the currently visible tab panel). Treat durations and easing as [KDL motion tokens](../foundations/motion.md). Keep the nonanimated highlight informative on its own.

From the repository root, run `python -m unittest discover -s tools/tests -p test_catalog_motion.py -v`. The browser regression uses local Chrome or Chromium and Node.js 22+ with its built-in WebSocket. Set `CHROME_BIN` if the browser is installed outside its usual path. For actual screenshot evidence, pass a fresh directory under `validation/evidence/catalog-motion/` to `node tools/tests/catalog_motion_browser.mjs <chrome-path> <evidence-directory>`.
