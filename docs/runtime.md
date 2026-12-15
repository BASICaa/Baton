# Runtime verification and adaptive stopping

Flow separates **required behavior** from **optional improvements**. A draft must survive a reload. Keyboard shortcuts might make editing faster. An 80-point usability target can be enough to finish the milestone, but losing a draft always blocks acceptance.

Use `node bin/flow.js stop` to inspect the current decision. It does not run checks, change files, create tasks, approve a review or publish anything. Existing projects can use it with their current gate. A score appears only when the project defines a measure.

## Choose the evidence before starting

Use `route` to estimate how much checking fits the request. The host chooses the actual cases. Keep ordinary replies and small edits simple.

| Level | Example | Evidence |
| --- | --- | --- |
| 0 | Explain a function or propose a plan | Answer the request. No runtime plan. |
| 1 | Correct a label | Check the result where the user sees it. A formal plan is optional. |
| 2 | Change a bounded feature | Exercise the primary action and inspect relevant neighboring behavior. |
| 3 | Connect a client to an API | Define a primary journey and an edge case. |
| 4 | Change consequential behavior | Include primary, edge and recovery cases. Protect every mandatory outcome and obtain appropriate review. |

For a planned milestone, define its tasks and register the checks you have inspected first. Consult `runtime capabilities` for active checks and the last inventory of project stacks, test files and candidate commands. Refresh that inventory with `analyze` when needed. Candidates never run automatically. Confirm credentials, device access and services in the actual environment.

`runtime template` prints a starting example. Save the edited plan under `.flow/` so submitting it does not change the source fingerprint. Use `--project PATH` when calling Flow from a different directory. Paths passed to `--source` resolve from the calling directory.

### Example 1 — A real CLI regression

Assume a registered check runs the draft command and returns its output. Use its actual ID in `.flow/runtime-plan.json`.

```json
{
  "goal": "fix",
  "level": 2,
  "scenarios": [
    {
      "id": "save",
      "surface": "cli",
      "action": "Save a draft named intro and read it back",
      "before": "The command returned success and printed an empty line",
      "expected": "The read returns the saved title",
      "checkId": "C-EXAMPLE",
      "outputIncludes": "Draft title = intro"
    }
  ]
}
```

```powershell
node bin/flow.js runtime set --source .flow/runtime-plan.json --actor planner
```

Set the plan once on the active milestone while every task is still pending. The task list then stays fixed. Reopen an existing task for a required repair. A referenced check must remain active until the milestone is complete. Plans are optional for older workflows.

After implementation and task completion, run the registered checks.

```powershell
node bin/flow.js verify
node bin/flow.js runtime show
node bin/flow.js stop
```

An automatic case requires a successful exit. The optional `outputIncludes` also requires a case-sensitive literal in the combined output log. Keep complex assertions in the test itself. A generic build check cannot establish a user journey unless it actually tests that journey. Automatic cases take their results only from `verify`.

Each scenario needs a unique `id`, `surface`, `action` and `expected` result. Set `case` to `primary` (default), `edge` or `recovery`. A primary case for `fix`, `refactor` or `optimize` also needs `before`. Reproduce the failure, preserve representative inputs or record the original workload and timing. Replay under comparable conditions. The other goals are `edit` and `feature`.

### Example 2 — Stop at 80 and offer one improvement

For a different milestone, put this plan in `.flow/runtime-plan.json` before execution. The required save behavior and the optional editing conveniences are separate. The team has agreed on a ten-point checklist.

```json
{
  "level": 2,
  "scenarios": [
    {
      "id": "draft",
      "surface": "web",
      "action": "Save a draft and reload the page",
      "expected": "The same text is present after reload"
    }
  ],
  "quality": {
    "profile": "mvp",
    "method": "rubric",
    "metric": "Ten equally weighted editing conveniences in the project checklist",
    "minGain": 2,
    "maxAttempts": 4
  }
}
```

Run `runtime set`, complete the tasks and run `verify` as above. If no executable checks apply, the existing gate requires a reasoned `gate waive`. A waiver never satisfies a runtime case. Exercise the real interface. For a passing run, the observer might supply `.flow/runtime-result.json` as follows.

```json
{
  "observations": [
    {
      "id": "draft",
      "status": "passed",
      "method": "Desktop browser, save and hard reload",
      "observed": "Draft 17 still showed the submitted text after reload"
    }
  ],
  "quality": {
    "earned": 8,
    "possible": 10,
    "basis": "Eight checklist items worked. Keyboard save and duplicate draft were absent."
  }
}
```

```powershell
node bin/flow.js runtime record --source .flow/runtime-result.json --actor tester
node bin/flow.js stop
node bin/flow.js stop suggest --actor tester --title "Add keyboard save" --reason "The shortcut would satisfy one more point on the ten-item checklist" --effort "Small, including a shortcut collision check" --estimate 90
node bin/flow.js stop
```

The result is `review` with 80 measured and 90 projected. After approval, `stop` returns `move-on`. Use the existing [review and completion commands](protocol.md#review-and-progression). The optional suggestion leaves the score, task list, revision and approval intact. It does not authorize implementation. A new suggestion replaces the displayed one and preserves the earlier activity record. Without a score, omit `--estimate` and explain the benefit in words.

## What counts as evidence

| Surface | Examples of direct evidence |
| --- | --- |
| Browser or mobile | Exercise the interaction, reload or reopen, capture a trace or screenshot when useful. |
| API or bot | Inspect the response and resulting state, including denied or duplicate requests. |
| Data or model output | Replay representative inputs, compare actual outputs and document the sampling method. |
| Game or animation | Run the scene, use the actual inputs and check the resulting state or timing. |

Each observation is a report by the named observer. Flow executes registered programs. The host supplies any manual browser, device or service observations. A round covers every manual case exactly once. Use `passed`, `failed`, `blocked` for missing prerequisites or `inconclusive` for insufficient evidence. Include the method and actual outcome even when a case fails. Omit quality points until all required cases pass.

An optional `artifact` field on an observation can point to an existing file such as `.flow/evidence/draft-trace.txt`. Keep sensitive data out of artifacts and logs. Flow checks the recorded SHA-256 digest of referenced files and bound check logs. A missing or altered file makes results stale. Work revisions, changes to scanned source files and fresh verification runs invalidate earlier observations. A new report clears an approving review. The [fingerprint limits](protocol.md#register-and-execute-checks) still apply. Flow cannot detect external service changes or validate the truth of a human report.

## Stopping rules

1. Finish required tasks and resolve blockers. A failed check, unverified case, open high risk or outstanding requested change cannot be offset by a score.
2. On the first failure, diagnose and repair. A second consecutive failure calls for a different strategy. A third calls for escalation with the evidence. Missing access calls for resolving the prerequisite.
3. Without a quality policy, go straight to review when required evidence passes. A policy can also be used alone with existing checks by omitting `scenarios` at level 1 or 2.
4. With a policy, use `measured` for a defined sample or `rubric` for an agreed point scale. A rubric keeps its original point total. Flow calculates `100 × earned / possible`. This describes the named measure only. Never infer project success from a fraction of required tests passing.
5. At or above target, stop expanding scope. Below it, focus on the measured gap. Pause when two consecutive gains fall below `minGain` (default 2 points) or `maxAttempts` is reached (default 3 assessed builds). Reassessing the same source fingerprint replaces its score in the comparison. A pause leaves the target unmet. Report the gap and let the user decide whether more effort is worthwhile.
6. Review remains mandatory. Only current approval permits completion. When all planned milestones are complete, `next` returns `idle`.

Choose an explicit `target` from above 0 through 100 or an agreed profile. An explicit target takes precedence. These defaults are project choices. They carry no prediction of real-world success.

| Profile | Exploration | Prototype | MVP | Standard | Premium |
| --- | ---: | ---: | ---: | ---: | ---: |
| Input | `exploration` | `prototype` | `mvp` | `standard` | `premium` |
| Points | 65 | 75 | 80 | 85 | 95 |

For critical work use level 4 and explicit mandatory cases. A percentage alone cannot establish that the work is safe.
