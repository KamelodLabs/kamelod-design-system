# Validation report — 2.0.0-dev.1

**Development preview. Target 2.0.0-rc.1 not accepted.** This report records actual scoped checks, not a certification or publication authorization.

## Executed evidence

| Check | Result | Scope |
|---|---|---|
| Source parsing | Passed | 153 JSON/YAML sources; strict duplicate YAML keys |
| Preliminary schemas | Passed | 19 schema meta-validations; 253 record/document checks after registry schema correction |
| Core reference integrity | Passed | 48 component IDs; core pattern composition and blueprint references |
| HTML component markers | Passed | 55 paired, unique specimen markers across 22 sheets |
| Native token resolution | Passed | 9 appearance/density contexts; 220 tokens per context |
| Selected contrast pairs | Passed | 45 opaque sRGB pairs against applicable 4.5 or 3 thresholds; see raw ratios |
| SVG structural scan | Passed | 10 original studies; restricted check, not comprehensive sanitization |
| HTML local links and duplicate IDs | Passed | 67 pages including derived kit; no broken local href/src or same-page fragment, no duplicate IDs |
| Historical Markdown | Passed | Exact byte equality, SHA-256 recorded |
| Resolver negative tests | Passed | A2, System and extension contexts rejected explicitly; repeat CSS output identical |
| JavaScript syntax | Passed | `node --check examples/shared/reference.js`; not a functional test |
| OKLCH conversion | Materialized | 56 primitive color entries, numerical conversion only |
| Browser inspection | Blocked | Chromium policy rejected both local file and loopback HTTP navigation. No screenshot, visual inspection, interactive verification or reflow results. |
| Original HTML comparison | Blocked | Four historical HTML files were not provided. |
| Dependency artifacts | Blocked | External acquisition unavailable; no pinned Lucide SVGs, font files or verified exact license texts included. |
| Assistive, perceptual, recognition and production testing | Not Run | Requires rendered contexts, participants and product implementation. |

Raw evidence is in `evidence/`. The initial registry schema failure was corrected by declaring two string metadata properties. The subsequent schema checks passed. No mandatory browser or dependency failure is converted into a pass. The contrast minimum among all pairs is not a universal text threshold: border/focus are separately evaluated at 3:1 where applicable.

## Quality gates

| Gate | Status | Reason |
|---|---|---|
| Integrity | Unverified | Preliminary checks pass; full contract/authority/DTCG validation and dependency verification incomplete. |
| Experience | Unverified | Browser behavior, assistive technology and end-to-end flow evidence absent. |
| Identity | Unverified | Geometric studies exist; font, optical, palette and recognition testing absent. |
| Craft | Unverified | Rendered visual, reflow, platform and performance inspection not completed. |

No gate is accepted, and no release candidate authorization is asserted.

## Phase acceptance

- F01: summary materialization exists for all twenty blocks and ten resolutions; exact full transcript reconciliation is incomplete. R08/R09/R10 supersession rules documented.
- F02: Native token sets, three appearances, density, CSS and a limited resolver exist and passed scoped checks. Full TK0–TK4 taxonomy, complete semantic roles, DTCG Resolver output, comprehensive authorization/modifiers and all twelve validator modules are not complete. Dark feedback colors and some typographic role details are provisional reconstructions.
- F03: 48 preliminary component contracts and 22 HTML sheets exist. 10 signature SVG studies and 72 candidate icon mappings exist. Exact icon assets, full signature variants, exhaustive component variants/states and accessibility verification remain incomplete. Eleven historical markers have candidate reconstructions; card-interactive-2 is unresolved in the registry, not a specimen.
- F04: 12 core pattern contracts, 12 blueprint specifications, 4 blueprint HTML layout studies, 2 extension packages, 24 specialized pattern contracts and five chart studies exist. Specialized intelligence compositions are documented candidates, not ten implemented components. Patterns are basic flow references, not full workflow implementations. Product Kit is a fixed Native/B02 example, Agent Context is CT1 with manual CT2/CT3 selection; configurable generation remains incomplete.
- F05: static, numerical and schema checks executed; checksum and ZIP integrity verified externally during packaging. Full release acceptance remains unverified.

## Known limitations

No font binaries or unverified third-party SVGs are redistributed. Exact font rendering and glyph coverage are not claimed. No proprietary trademark exclusivity or legal ownership is asserted. The gallery and specimens use local fallbacks and original simple SVG reference geometry, not Lucide assets. Schemas are preliminary and not exhaustive behavior specifications. No production implementations or D4 maturity are claimed. D2 materialization means the indicated file exists, not that the entire contract is complete. This preview is intended for internal inspection and further implementation.
