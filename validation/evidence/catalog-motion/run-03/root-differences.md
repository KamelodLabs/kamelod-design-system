# Root versus generated editions

Observed after the corrective pass on 2026-11-30.

- The canonical root carries all 108 catalog IDs across 47 pages. `dist/product-kit` carries 62 IDs (48 components, 12 core patterns, B02 and Beacon). `dist/agent-context` carries 60 IDs (48 components and 12 core patterns).
- The root includes `catalog/`, all 12 blueprints, both extensions and `labs/ridge-observatory/`. Both editions exclude `catalog/`, `extensions/` and `labs/` by `dist/build.yaml`.
- The root gallery links Beacon and Ridge. The Product Kit gallery links Beacon but not Ridge. The Agent Context gallery links neither.
- The root has all 12 blueprint pages. The Product Kit ships only `blueprints/examples/productivity-workspace.html` (B02).
- Root `checksums.sha256` lists 1068 files. `dist/product-kit/checksums.sha256` lists 284 files. `dist/agent-context/checksums.sha256` lists 272 files.
- `dist/css/native.css` is the same generated transform in the root and both editions (sha256 `0e8bb8c2c785989f8079033cef59e802196e2b06181995306e9b45520cb2d206`).
- Not run in this pass: manual assistive-technology testing, human visual review and signature recognition. No cross-browser, production, stability or release claim is made.
