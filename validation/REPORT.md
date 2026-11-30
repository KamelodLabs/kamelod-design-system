# Validation report — 2.0.0-dev.1

**Development preview. Target 2.0.0-rc.1 not accepted.** This report records actual scoped checks, not a certification or publication authorization.

## Delivery LF normalization and final catalog recheck — November 30, 2026

[Run 08](evidence/catalog-motion/run-08/browser-inspection.json) is the exact-byte evidence for the delivery payload. Seven intended text files still had CRLF despite the LF policy: `patterns/examples/catalog-branches.js`, its Product Kit and Agent Context copies, and four `validation/evidence/catalog-browser/` records. Converting them to LF changed source bytes, so the authoritative harness ran again on the normalized tree. It finished at **2026-11-30T23:05:33.954Z** in Chrome `158.0.8127.37` (CDP `1.3`) and reproduced all counts: **108** canonical rows (50 product motion, 43 visible studies, 15 deliberate immediate outcomes, 0 unresolved), **83** supplemental cases and **18/18** Tooltip Escape cells (**36/36** authored surfaces). [Input digests](evidence/catalog-motion/run-08/input-hashes.jsonl) bind **113** local files, including the LF `catalog-branches.js`. The evidence remains scoped Chromium behavior, not assistive-technology, human visual or release acceptance.

## Historical Tooltip Escape correction — November 30, 2026

[Run 07](evidence/catalog-motion/run-07/browser-inspection.json) verifies Tooltip's mandatory [Escape contract](../components/overlays/tooltip/contract.yaml) at **360×480**. The previous runtime had a dismissal style but no interaction that entered it. The independent run reported six failures on the catalog pin fixture. The new regression reproduced the baseline failure in **18/18 cells** across the canonical reference, Product Kit and Agent Context: both authored tooltips remained visible at opacity 1 after trusted Escape. Only the test harness differed from run 06 for this reproduction.

The reference script now observes Escape for active tooltip wrappers without consuming the event; fresh pointer or focus entry clears dismissal. The same dismissal state applies to normal motion, reduced motion and forced colors.

| Mode | Keyboard focus | Pointer hover with focus elsewhere |
|---|---:|---:|
| Normal | 3/3 editions passed | 3/3 editions passed |
| Reduced motion | 3/3 editions passed | 3/3 editions passed |
| Forced colors | 3/3 editions passed | 3/3 editions passed |

Each [matrix cell](evidence/catalog-motion/run-07/tooltip-escape.jsonl) tests the catalog pin fixture (`#source-time-info`) and the documented component example (`#tip`): **36/36 surface checks passed**. The tests verify readable content before Escape, immediate dismissal, stable focus, trigger geometry, scroll and pin readback, no event cancellation, and reopening after fresh hover or focus entry.

The [run 07 catalog recheck](evidence/catalog-motion/run-07/canonical-ledger.jsonl) finished at **2026-11-30T22:27:28.202Z** in Chrome `158.0.8127.37` (CDP `1.3`). On that run's bytes, all **108** canonical rows and **83** [supplemental cases](evidence/catalog-motion/run-07/supplemental.jsonl) passed: 50 with visible product motion, 43 with visible studies, 15 with deliberate immediate outcomes, and zero unresolved. These are scoped Chromium results; they do not attest to assistive-technology, human visual or release acceptance.

## Historical canonical catalog motion acceptance — November 30, 2026

[Run 06](evidence/catalog-motion/run-06/browser-inspection.json) covers all **108 canonical IDs**: **50** with visible product motion, **43** with visible catalog studies and **15** with an intentional, immediate product outcome. **No ID is unresolved in the sampled scenario.** The [canonical ledger](evidence/catalog-motion/run-06/canonical-ledger.jsonl) records one row per ID, including the named input, observed surface, semantic result and trajectory or still rationale.

| Layer | Tested / catalog | Product motion | Visible study | Immediate product outcome | Unresolved |
|---|---:|---:|---:|---:|---:|
| Components | 48 / 48 | 12 | 30 | 6 | 0 |
| Core patterns | 12 / 12 | 11 | 0 | 1 | 0 |
| Blueprints | 12 / 12 | 11 | 0 | 1 | 0 |
| Data visualization | 12 / 12 | 5 | 3 | 4 | 0 |
| Intelligence | 12 / 12 | 9 | 0 | 3 | 0 |
| Signatures | 10 / 10 | 0 | 10 | 0 | 0 |
| Applied | 2 / 2 | 2 | 0 | 0 | 0 |
| **Total** | **108 / 108** | **50** | **43** | **15** | **0** |

**What counted.** Chrome 158.0.8127.37 (CDP 1.3, Windows 10.0.26300, DPR 1) delivered browser-trusted pointer or keyboard input. At 768×900, a motion pass required two visible, in-progress samples of a changing property of the named surface. For studies, the ink was matched to its rendered fixture target, with stroke extent included for flat SVG geometry. An immediate-state pass required a semantic result absent before input and visible within the first two observed frames, without animation on the measured surface. This covers live text and native choices or disclosures, direct search/filter changes, and actions such as review, approval and a permission-gated local CSV preview. The ledger gives the reason for each such case without treating absent motion as success on an animated surface.

**Preference and viewport coverage.** The [83 supplemental cases](evidence/catalog-motion/run-06/supplemental.jsonl) include all 43 study equivalents in reduced motion, representative forced-colors studies, Dialog/Menu/Popover/Tabs and other specimens at 360×480, and Beacon/Ridge at 1440×900. Tooltip and KP-004/005 also passed with the same outcome and no subject animation in reduced and forced modes. The run ended at **2026-11-30T21:59:10.705Z**, with no captured console errors, browser exceptions or unexpected requests. [Input digests](evidence/catalog-motion/run-06/input-hashes.jsonl) bind 91 local files to this run.

**Corrections from the expanded audit.** Tooltip had no measured entry trajectory: the base `display: none` rule removed the before-state. The scoped styling now allows the existing tokenized visibility/opacity transition to run. The proposal workshop animated feedback beyond the visible viewport after creation or revision save. Creation now uses the Edit handoff feedback where native focus lands, and revision save animates the local Edit result. The saved title and Check readbacks still update immediately, without offscreen pulses.

**Scope.** Run 06 verifies one named scenario per catalog ID plus the listed variants. It does not assert every workflow branch, input method, style variant or pixel, performance under load, cross-engine compatibility, real high-contrast palettes, human recognition or assistive-technology behavior. Run 05 below is retained as historical binding, edition and focused regression evidence, not as a substitute for Run 06.

## Historical catalog product audit — November 30, 2026

[Run 05](evidence/catalog-motion/run-05/browser-inspection.json) separates binding integrity from product motion. It covers all **108 canonical bindings** in normal, reduced-motion and forced-colors modes, plus **62 Product Kit** and **60 Agent Context** bindings over offline file URLs. The **473-row** [binding and supporting ledger](evidence/catalog-motion/run-05/per-id.jsonl) includes theme/density on 16 pages, keyboard checks and eight no-script initial-state samples. It is not a motion tally.

The [trusted-input matrix](evidence/catalog-motion/run-05/trusted-scenarios.jsonl) records **50 cases**, including gallery keyboard evidence at 360, 768 and 1440 CSS pixels. Chrome 158.0.8127.37, CDP 1.3, Windows 10.0.26300, DPR 1; completed at **2026-11-30T21:16:59.438Z**. The first matrix row records SHA-256 digests for 194 inputs. Short-viewport cases include 360×480 and a 360×186 menu overflow stress case.

| Layer | Catalog (product / study) | Visible product motion, unique IDs | Behavior only, unique IDs | Independently sampled study | Not measured by the trusted matrix |
|---|---:|---|---|---|---:|
| Components | 48 (18 / 30) | 6 — Dialog, Drawer, Popover, Menu, Tabs, Spinner | — | — | 42 |
| Core patterns | 12 (12 / 0) | 1 — KP-008 exception row | 3 — KP-005, KP-006, KP-012 | — | 8 |
| Blueprints | 12 (12 / 0) | 1 — B06 cart row | — | — | 11 |
| Data visualization | 12 (9 / 3) | 1 — KDPV-01 metric | 1 — KDPV-12 permission | — | 10 |
| Intelligence | 12 (12 / 0) | 2 — KIAP-04 fragment row, KIAP-08 wording readout | 2 — KIAP-05, KIAP-10 | — | 8 |
| Signatures | 10 (0 / 10) | — | — | 1 — KSS-02 | 9 |
| Applied | 2 (2 / 0) | 2 — Beacon feed trace, Ridge left pane | — | — | 0 |
| **Total** | **108 (65 / 43)** | **13** | **6** | **1** | **88** |

These counts are by ID, not by scenario. **Behavior** verifies the named action or a guide’s state preservation. **Visible product motion** requires trusted input on the named control and at least two visible in-progress samples showing a changing property on the named subject. A changed body/DOM, whole-viewport image hash, or animation object alone cannot pass. **Static equivalent** checks the same visible result with no subject animation (Dialog, Tabs, KDPV-01 and KIAP-04 in reduced and forced modes); the study equivalent is recorded separately. **Study only** identifies a catalog annotation, not a product transition. **Not measured** means no independent sample for that ID; it does not waive other checks or imply a pass or a failure. Additional branches within sampled IDs remain out of scope unless named in the matrix.

### Failure closures

| Reproduced on the baseline | Correction and case in the trusted matrix |
|---|---|
| The generic action overwrote the KIAP-05 draft with `Atlas`, granted/revoked KP-012 consent, and approved KIAP-10 before falling through to a scope change on the next activation. B06 searched for `NP-04` and showed no matching supplies instead of reviewing the cart. | The dispatcher is gone. Repeated guide activation preserves a dirty draft, private/granted consent, pending/approved scope, active records and KDPV-12 permission. Disabled KP-005/006 name their prerequisite; once available, the guide focuses Edit/Check, never the prior title. Hidden/missing targets do not fall through. B06 focuses Review cart; only the trusted submit changes and animates the cart row. |
| At 360×480, a lower-edge Menu or Popover could place the first item or Close below the viewport. Overlay exits relied on a fixed closing timer, and forced colors did not suppress the Tabs panel animation. | Short-viewport cases cover both panels in all three modes; the menu scroll stress exercises End, activation and return. The two-invoker Popover case verifies placement and focus for the actual opener, explicit dismissal, Escape and light dismiss. Dialog/Drawer/Popover native exit is immediate; named-surface opacity exits sampled at 360 and 1440 in normal mode. Rapid reopen and a preference change during Dialog exit preserve state and focus. Tabs retain selection and a still panel in both quiet modes. |
| KSS-02 recorded 0 of 41 visible frames when the replay control was visible and its subject below the fold. | At 360×480, trusted playback starts with the subject below the fold, scrolls it into view without smooth scrolling and samples the registered ink. Reduced/forced modes show a still annotation. Escape clears it without changing fixture semantics. |
| The displayed Popover fragment implied no script was required for full anchored motion; a KIAP-04 fragment became visible with no row motion. | Both offline editions display the corrected split between native Popover semantics and enhanced placement/motion dependencies. KIAP-04 animates only the row added by the explicitly stepped two-fragment recording. |

[Run 04](evidence/catalog-motion/run-04/browser-inspection.json) remains historical. Its 482 rows do not represent 108 real motion proofs. The fresh baseline audit joined 65 product and 43 study rows across all layers; 61 of 65 product rows relied on DOM changes, while the additional animation/image checks did not require named-subject visible motion from trusted input. Reproduction inputs were the clean baseline and the local `kdl-functional-130834` / `kdl-functional-focused-131209` capture directories.

**Limits:** These are representative local fixture checks in one Chromium build. No Firefox/Safari, mobile hardware/pinch zoom, full variant or workflow coverage, actual Windows High Contrast palettes, rendering performance under CPU or network throttling, manual assistive technology, human visual or recognition approval, or production integrations were verified. Forced-colors screenshots and computed boundaries are evidence for the emulated palette only. Unverified release gates remain unchanged.

## Executed evidence

| Check | Result | Scope |
|---|---|---|
| Source parsing | Passed | All JSON/YAML sources outside `dist/` and `evidence/` parsed; strict duplicate YAML keys |
| Preliminary schemas | Passed | 18 schema meta-validations; 240 record/document checks; preliminary constraints only |
| Core reference integrity | Passed | 48 component contracts matched to `release.yaml` counts; core pattern composition, blueprint references and specimens |
| HTML component markers | Passed | 55 paired, unique specimen markers across 22 sheets |
| Native token resolution | Passed | 9 appearance/density contexts; 220 tokens per context |
| Selected contrast pairs | Passed | 45 opaque sRGB pairs against applicable 4.5 or 3 thresholds; see raw ratios |
| SVG structural scan | Passed | 10 original studies; restricted check, not comprehensive sanitization |
| Distribution integrity | Passed | 3 generated checksum manifests (root, product-kit, agent-context); 0 mismatched, missing or unlisted after `kdl.py integrity --write` |
| Distribution build | Passed | product-kit and agent-context generated from `dist/build.yaml`; 0 drift; references resolve inside each distribution; agent-context reference closure included; no production/release claim |
| Reference behavior | Passed | 36 canonical root HTML pages (dist excluded); no broken local href/src or fragments, no duplicate IDs; `node --check examples/shared/reference.js` passed when Node is available |
| Dependency artifacts | Passed | 72/72 Lucide 1.82.0 SVGs parse, 3/3 variable-font WOFF2 files and 4/4 license files are present. Provider, pinned version, source and SHA-256 are recorded in `assets/icons/lucide/PROVENANCE.json` and `assets/fonts/PROVENANCE.json`. |
| Dependency acquisition plan | Passed | `kdl.py deps --check` reports no missing or invalid targets; the plan and registry availability reflect the installed pinned assets. |
| Agent protocol and intents | Materialized | `ai/agent-protocol.md` and `ai/intents.yaml` define 9 intents with context, capabilities, commands, acceptance, evidence, stop conditions and handoff, including `human-evidence` for real AT/visual/recognition runs. This is an operating aid, not a quality gate. |
| Evidence integrity | Passed | Evidence records are schema-validated and verified against `checksums.sha256`; every referenced artifact exists and matches its digest. Truthfulness attestation remains a manual review step. |
| Version consistency | Passed | `VERSION` matches release, template, both extensions, both distribution manifests and the product-kit release |
| Native CSS drift | Passed | Generated CSS equals `dist/css/native.css` bytes |
| Resolver negative tests | Passed | A2, System and extension contexts rejected explicitly; repeat CSS output identical |
| OKLCH conversion | Materialized | 56 primitive color entries, numerical conversion only |
| Browser inspection | Passed (scoped automated) | HeadlessChrome 158.0.0.0 opened `examples/index.html` via `file://` and HTTP. File evidence: full-page screenshots at 1440/768/360, reduced-motion and forced-colors captures, 0 console messages, first Tab stops. HTTP evidence: Lighthouse navigation desktop and mobile each reported accessibility 100, best practices 100, SEO 100 and agentic browsing 100 (45 passed, 0 failed). See `validation/evidence/browser/browser-inspection.json` and `browser-http-inspection.json`. Manual assistive and human visual review remain Not Run. |
| Assistive, perceptual, recognition and production testing | Not Run | Requires rendered contexts, participants and product implementation. |

Raw evidence is in `evidence/`. Recorded evidence follows `ai/evidence-protocol.md`; automated results are not assistive, visual or recognition evidence. The initial registry schema failure was corrected by declaring two string metadata properties. The subsequent schema checks passed. No mandatory browser or dependency failure is converted into a pass. The contrast minimum among all pairs is not a universal text threshold: border/focus are separately evaluated at 3:1 where applicable.

## Quality gates

| Gate | Status | Reason |
|---|---|---|
| Integrity | Unverified | Automated checks pass; full contract/authority/DTCG validation and manual evidence attestation remain incomplete. |
| Experience | Unverified | Scoped automated browser inspection exists; assistive technology, end-to-end flow and human visual evidence remain absent. |
| Identity | Unverified | Geometric studies exist; font, optical, palette and recognition testing absent. |
| Craft | Unverified | Rendered visual, reflow, platform and performance inspection not completed. |

No gate is accepted, and no release candidate authorization is asserted.

## Phase acceptance

- F01: summary materialization exists for all twenty blocks and ten resolutions. R08/R09/R10 supersession rules documented; R11 records the legacy surface removal.
- F02: Native token sets, three appearances, density, CSS and a limited resolver exist and passed scoped checks. Full TK0–TK4 taxonomy, complete semantic roles, DTCG Resolver output, comprehensive authorization/modifiers and all twelve validator modules are not complete. Dark feedback colors and some typographic role details are provisional reconstructions.
- F03: 48 preliminary component contracts and 22 HTML sheets exist. 10 signature SVG studies, 72 Lucide 1.82.0 icon assets and 3 OFL-1.1 variable font binaries exist with license files and provenance. Full signature variants, exhaustive component variants/states and accessibility verification remain incomplete.
- F04: 12 core pattern contracts, 12 blueprint specifications and 12 corresponding HTML studies, 2 extension packages, 24 specialized pattern contracts and six chart studies exist. B03 demonstrates a local shift transfer; the sampling backlog area study belongs to the visualization extension. Specialized intelligence compositions are candidates, not ten implemented components. These are local reference flows. Product Kit is a fixed Native/B02 generated snapshot; Agent Context is a portable CT1 context with reference closure; configurable non-curated generation remains incomplete.
- F05: static, numerical and schema checks executed; checksums are locally verified by `kdl.py integrity`; external ZIP verification is not performed. Full release acceptance remains unverified.

## Known limitations

Pinned Lucide 1.82.0 icons and OFL-1.1 variable fonts are redistributed with their license files under `assets/icons/lucide/` and `assets/fonts/`. Exact font rendering, glyph coverage and trademark status are not claimed. No unverified third-party SVGs beyond the pinned Lucide package are redistributed. No proprietary trademark exclusivity or legal ownership is asserted. The gallery and specimens still use local fallbacks and original simple SVG reference geometry where declared. Schemas are preliminary and not exhaustive behavior specifications. No production implementations or D4 maturity are claimed. D2 materialization means the indicated file exists, not that the entire contract is complete. Automated browser evidence does not prove assistive compatibility, human visual acceptance or recognition. This preview is intended for internal inspection and further implementation.
