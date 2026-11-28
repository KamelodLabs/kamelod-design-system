# Kamelod Design Language 2.0

**Development preview 2.0.0-dev.1 — target 2.0.0-rc.1.** Internal reference; not a stable release or an accepted release candidate.

Build what comes next. KDL is a federated, framework-independent language for the Kamelod ecosystem. Start with [DESIGN.md](DESIGN.md), [AGENTS.md](AGENTS.md), or open [the local reference gallery](examples/index.html) directly in a browser. No network required for the included basic HTML. Fonts use declared local fallbacks; the pinned Lucide asset files are not included because acquisition was unavailable.

## Use
1. Inspect `registries/components.yaml` and the corresponding contract and HTML marker.
2. Copy `templates/product/kamelod.product.yaml` into a product repository; configure affinity, identity and architecture before implementation.
3. Install the tooling dependencies using `python -m pip install -r tools/requirements.txt` in an isolated environment. Run `python tools/kdl.py inspect`, `python tools/kdl.py validate`, `python tools/kdl.py resolve --product templates/product/kamelod.product.yaml`, or `python tools/kdl.py release-check` from the repository root.
4. Read `validation/REPORT.md` and `release.yaml` before claiming availability or quality. All specimens are references, not production libraries.

## Distributions
`dist/product-kit/` and `dist/agent-context/` are derived starter snapshots with their own manifests. The full repository is the authoritative distribution. See `governance/materialization.md` for phase acceptance and limitations.

## Español
Vista preliminar de desarrollo, no release candidate aceptada. Los 20 bloques y R01–R10 están aprobados como especificación; los recursos requieren evidencia independiente. Abrir `examples/index.html` para explorar el sistema.
