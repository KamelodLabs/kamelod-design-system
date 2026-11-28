# KDL handoff template

Return this format after every task. Saving notes to agent memory is not delivery; this handoff is the deliverable. Use the exact section order and state unknown values explicitly rather than omitting them.

## Intent

`<intent id>` — `<role>`.

## Status

`completed` | `blocked` | `failed`

## Outcome

<What actually happened, in one to three sentences. Do not describe intended work as completed.>

## Changes

- `<path>` — <what changed and why>
- <Write "None" when no files changed.>

## Decisions

- <Decision, rationale and alternatives considered>
- <Write "None" when no decisions were required.>

## Reused resources

- <Registry entry, contract, pattern, schema, template or tool reused>
- <Write "None" when nothing was reused.>

## Validation

| Command | Exit code | Evidence |
|---|---|---|
| `<command>` | `<code>` | <artifact path or observed summary> |

Use Passed, Failed, Not Run, Blocked or Not Applicable for each check. Do not convert Blocked or Not Run into Passed.

## Assumptions

- <Assumption made for the task. Do not present an assumption as a fact.>
- <Write "None" when there were no assumptions.>

## Limitations

- <Known limitation, unsupported context or check not executed>
- <Write "None" when there are no limitations.>

## Next actions

- <Concrete next step and owner if known>
- <Write "None" when the task is complete.>

## Evidence artifacts

- `validation/evidence/<check>/<file>` — <what it records>
- <Write "None" when no artifacts were produced.>
