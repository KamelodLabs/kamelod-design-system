# KDL dependency acquisition

## Authorization rule

Pinned Lucide 1.82.0 icon assets and three OFL-1.1 variable fonts are currently included with their license files and provenance under `assets/icons/lucide/` and `assets/fonts/`. Any new acquisition, upgrade or replacement is an external action and requires explicit authorization from the repository owner before a network request, download or vendor copy is made.

A declared `network` capability is not authorization. A tool that can reach the network is not authorization. Without an explicit instruction to acquire, produce a plan and report `Blocked`.

Never fabricate an asset, substitute a different resource, copy an unrelated file or invent a license. Never rename a file to make a check pass.

## Current installed state

- Lucide: `lucide-static@1.82.0`, ISC, 72 SVGs plus `LICENSE`; npm shasum and integrity are in `assets/icons/lucide/PROVENANCE.json`.
- Fonts: Space Grotesk, Instrument Sans and Source Code Pro variable fonts from Google Fonts commit `5026800714d07231937d92eb4cceabf06e05d74e`, OFL-1.1, WOFF2 with per-font license files; hashes, versions and axes are in `assets/fonts/PROVENANCE.json`.
- `python tools/kdl.py deps --check` currently passes. Re-run it after any acquisition or upgrade.

## Target layout

Icons use the Lucide provider:

- SVG: `assets/icons/lucide/<resource>.svg`
- License: `assets/icons/lucide/LICENSE`

Fonts use one binary and one license file per font:

- Binary: `assets/fonts/<font-id>.woff2`
- License: `assets/fonts/<font-id>.LICENSE.txt`

`<resource>` and `<font-id>` come from `registries/icons.yaml` and `registries/fonts.yaml`. Do not derive or guess them.

## Provider and license references

- Lucide provider: `lucide`.
- Lucide version: `1.82.0` as declared in `registries/dependencies.yaml` and `registries/icons.yaml`.
- Lucide license: ISC, with applicable MIT notices. Record the exact license text provided with the acquisition.
- Font licenses: OFL-1.1 as declared in `registries/fonts.yaml`.
- Source URLs in registries are references for provenance and verification. They are not instructions to fetch automatically.

Every acquired file must have a recorded provider, version, license and source. Update registry availability only after the file exists and has been verified; never mark an artifact available in advance.

## Plan and verification

Run these commands from the repository root:

1. `python tools/kdl.py deps` — print the acquisition plan for every icon and font target. This is read-only and exits 0.
2. `python tools/kdl.py deps --check` — verify that target files exist and are plausible. Icons must parse as SVG; font and license files must be non-empty. Exit 0 only when every target is present and valid.
3. `python tools/kdl.py validate` — the `preview.dependency-artifacts` registry check turns `passed` automatically when every target is present and valid. Missing targets keep it `blocked`; invalid artifacts make it `failed`.
4. `python tools/kdl.py integrity --write` — regenerate the checksum manifests after files are added.

Do not change registry availability to `available` merely because a plan exists. Availability reflects observed files, not intent.

## Evidence to record

- Authorization reference for the acquisition.
- Provider, version and source for every file.
- Target path and observed bytes or digest.
- License identifier and the exact license text file.
- `deps --check` output with present, missing and invalid counts.
- `validate` result and integrity result after acquisition.

If any step cannot be completed, report `Blocked` or `Failed` with the exact reason. Do not present a partial acquisition as complete.
