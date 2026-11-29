# Validation report — 2.0.0-dev.1

**Development preview. Target 2.0.0-rc.1 not accepted.** This report records actual scoped checks, not a certification or publication authorization.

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
- F04: 12 core pattern contracts, 12 blueprint specifications, 5 blueprint HTML studies, 2 extension packages, 24 specialized pattern contracts and six chart studies exist. B03 demonstrates a local shift transfer; the sampling backlog area study belongs to the visualization extension. Specialized intelligence compositions are documented candidates, not ten implemented components. Patterns are basic flow references, not full workflow implementations. Product Kit is a fixed Native/B02 generated snapshot; Agent Context is a portable CT1 context with reference closure; configurable non-curated generation remains incomplete.
- F05: static, numerical and schema checks executed; checksums are locally verified by `kdl.py integrity`; external ZIP verification is not performed. Full release acceptance remains unverified.

## Known limitations

Pinned Lucide 1.82.0 icons and OFL-1.1 variable fonts are redistributed with their license files under `assets/icons/lucide/` and `assets/fonts/`. Exact font rendering, glyph coverage and trademark status are not claimed. No unverified third-party SVGs beyond the pinned Lucide package are redistributed. No proprietary trademark exclusivity or legal ownership is asserted. The gallery and specimens still use local fallbacks and original simple SVG reference geometry where declared. Schemas are preliminary and not exhaustive behavior specifications. No production implementations or D4 maturity are claimed. D2 materialization means the indicated file exists, not that the entire contract is complete. Automated browser evidence does not prove assistive compatibility, human visual acceptance or recognition. This preview is intended for internal inspection and further implementation.
