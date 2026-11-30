# Changelog

## Unreleased
- Refined the canonical catalog for product-usable motion and behavior: every one of the 108 reference entry points is covered by a measured product transition, a visible catalog study, or an intentional immediate state; interactive specimens use KDL press/feedback/state/enter/exit roles, menus and popovers fit short viewports, guide actions no longer mutate drafts, consent, approval, or permissions, and reduced-motion and forced-colors equivalents remain functional. Automated browser evidence covers the canonical checkout and both offline editions; human assistive, visual and recognition evidence remain not run, and the release remains unverified.
- Added a declarative distribution build (`dist/build.yaml`, `dist/overrides/`, `tools/kdl.py dist-build`) and removed the legacy distribution drift and refresh commands; agent-context now closes registry references inside the distribution and both distributions are reproducible from policy.
- Added the agent-operability layer: `ai/agent-protocol.md`, `ai/intents.yaml` with 9 intents (including `human-evidence`), `ai/handoff-template.md`, `ai/evidence-protocol.md`, `ai/dependency-acquisition.md`, and the `brief`, `doctor` and `deps` commands.
- Added the agent task schema/template extension, evidence record template, dependency target layout documentation, and tests for intents, brief, doctor, deps, the task schema and the evidence template.
- Added a standard-library CI gate (`ci/check.py`), a GitHub Actions workflow with Ubuntu and Windows jobs, and updated README, tooling and validation documentation.
- Recorded scoped automated browser evidence for the reference gallery: screenshots at 1440/768/360, console check, reduced-motion and forced-colors captures, and HTTP Lighthouse navigation desktop/mobile with accessibility 100, best practices 100, SEO 100 and agentic browsing 100 (45/45 audits). Manual visual, assistive and recognition evidence remain not run.
- Installed pinned Lucide 1.82.0 icons and OFL-1.1 variable fonts with license files and provenance; dependency checks pass.
- Added agent-discovery metadata: gallery meta description, root `robots.txt`, root and distribution `llms.txt`; ARD remains unpublished because no canonical public domain is configured.
- Removed the legacy source, legacy evidence, migration registry/schema, historical comparison and historical component notices. The canonical surface is now 18 schemas and 13 registries; evidence integrity is automated and only assistive, visual and recognition evidence remain not run.
- Manual, visual and assistive evidence remains not run; the release remains unaccepted.
- Hardened reference tooling: deterministic UTF-8/LF atomic I/O, integrity verification and regeneration for the three checksum manifests, and full reporting of all 15 registered checks with explicit blocked and not-run outcomes.
- Added standard-library unittest coverage, packaging metadata, VCS line-ending hygiene and stricter product/release schemas.
- Documentation now states the exact evolution loop; the release remains unaccepted and all gates remain unverified.

## 2.0.0-dev.1
- Initial materialization of approved KDL 2.0 specifications, with preliminary reference resources.
- Preserves original Markdown byte-for-byte. Original HTML files absent; card-interactive-2 remains unresolved.
- Release candidate target 2.0.0-rc.1 is not yet accepted. See validation evidence.
