# Icon assets

Pinned Lucide 1.82.0 SVG assets are included under `lucide/` with the package `LICENSE` and `PROVENANCE.json`.

## Layout

- `assets/icons/lucide/<resource>.svg` — one SVG per resource in `registries/icons.yaml`.
- `assets/icons/lucide/LICENSE` — the Lucide ISC license text.
- `assets/icons/lucide/PROVENANCE.json` — provider, package version, npm shasum/integrity, source and verification scope.

Do not edit, rename or substitute assets by hand. Re-acquisition, upgrade or replacement follows `ai/dependency-acquisition.md`; after any change run `python tools/kdl.py deps --check`, `python tools/kdl.py integrity --write` and `python tools/kdl.py validate`.
