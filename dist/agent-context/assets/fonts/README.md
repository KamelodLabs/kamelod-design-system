# Font assets

Pinned OFL-1.1 variable fonts are included as WOFF2 with per-font license files and `PROVENANCE.json`.

## Layout

- `assets/fonts/<font-id>.woff2` — one variable WOFF2 per font in `registries/fonts.yaml`.
- `assets/fonts/<font-id>.LICENSE.txt` — the OFL-1.1 text for that font.
- `assets/fonts/PROVENANCE.json` — pinned Google Fonts commit, source URLs, SHA-256, versions and variable axes.

The WOFF2 files were compressed from the pinned variable TTFs with fontTools + Brotli; variable axes are preserved. Do not edit, substitute or rename font files by hand. Re-acquisition, upgrade or replacement follows `ai/dependency-acquisition.md`; after any change run `python tools/kdl.py deps --check`, `python tools/kdl.py integrity --write` and `python tools/kdl.py validate`.
