# KDL evidence protocol

Evidence records what was actually executed and observed. It is not a summary of intent, and it is never fabricated. Apply this protocol to every check that produces artifacts beyond the automated validation JSON.

## Record format

Write one JSON record per check. Start from `validation/evidence/template.json`. Required fields:

| Field | Meaning |
|---|---|
| `id` | Stable check identifier, for example `browser.reflow`. |
| `check` | Human-readable check name. |
| `result` | `Passed`, `Failed`, `Not Run`, `Blocked` or `Not Applicable`. |
| `method` | `automated`, `automated-browser`, `manual-assistive` or `human-review`. |
| `tool` | Object with `name` and `version` of the actual tool. |
| `environment` | Operating system, browser, viewport, appearance and density actually used. |
| `target` | URL, file path or identifier that was inspected. |
| `command` | Exact command executed, or `null` when no command applies. |
| `artifacts` | Relative paths to screenshots, logs or recordings. |
| `findings` | Observed results, one item per finding. |
| `limitations` | What the evidence does not prove. |
| `timestamp` | ISO 8601 UTC time of the run. |

Example shape:

```json
{
  "id": "browser.reflow",
  "check": "Rendered reflow inspection",
  "result": "Not Run",
  "method": "automated-browser",
  "tool": {"name": "<tool name>", "version": "<tool version>"},
  "environment": {"os": "<os>", "browser": "<browser version>", "viewport": "1440x900", "appearance": "light", "density": "standard"},
  "target": "http://localhost:8000/examples/index.html",
  "command": "python -m http.server 8000",
  "artifacts": ["validation/evidence/browser/1440.png"],
  "findings": ["<observed result>"],
  "limitations": ["<what this does not prove>"],
  "timestamp": "2026-01-01T00:00:00Z"
}
```

## Browser inspection

1. Serve the repository root with any static server, for example `python -m http.server 8000` from the repository root. Start the server in the background (or use the agent's server capability) and stop it after evidence capture; do not block the task on a foreground server process.
2. Open `http://localhost:8000/examples/index.html`.
3. Capture screenshots at 360, 768 and 1440 CSS pixel widths. Record the actual viewport and device scale factor.
4. Check the browser console for errors and unhandled rejections.
5. Check keyboard behavior: tab order, visible focus, no keyboard trap and activation with Enter or Space.
6. Check reduced motion: emulate or observe `prefers-reduced-motion: reduce` and confirm animation behavior.
7. Check forced colors: emulate or observe `forced-colors: active` and confirm content and boundaries remain visible.
8. Record the real browser name and version, operating system and timestamp.

Any browser tool is allowed. The evidence must describe a real run. If a browser is unavailable, record `Blocked`; do not simulate screenshots or console output.

## Accessibility

Automated accessibility tools such as axe or Lighthouse are useful but are NOT a substitute for assistive-technology testing. Automated output may be recorded as automated evidence only.

Manual assistive-technology evidence requires:

- the real assistive technology name and version;
- the real browser name and version;
- the operating system;
- the tasks performed and their observed outcomes;
- human attestation that the run occurred.

Without those, the check remains `Not Run` or `Blocked`. Never write a pass for assistive evidence that was not performed.

## Visual review and signature recognition

Visual review, perceptual palette evaluation and signature recognition require human review. An agent may capture screenshots and prepare comparisons, but may not assert that visual approval or recognition occurred. Those results remain `Not Run` until a human attests to them.

## Storage and integrity

- Store evidence under `validation/evidence/<check>/`, for example `validation/evidence/browser/`.
- Keep the record and its artifacts together.
- Do not edit evidence after the fact. If a run is repeated, add a new record with a new timestamp.
- After adding evidence files, run `python tools/kdl.py integrity --write` so the root checksum manifest includes them.
- Do not update `validation/REPORT.md` to `Passed` without evidence that covers the exact check and scope.

## Relationship to automated validation

`python tools/kdl.py validate --write-evidence` writes `validation/evidence/automated.json`. That file is generated, not hand-edited. If it changes, run `integrity --write` afterwards.

Automated output proves only what the commands executed. It does not prove rendering, assistive compatibility, visual quality, performance or recognition.
