# Strong planning, economical execution

Project-specific research and per-task budget/strong selection extend this guide. Follow [model selection](project-model-selection.md) before detailed planning in new projects. Add executionTier and modelReason to task contracts. `strongExecutor` defaults to Sol medium/high; `next` chooses the appropriate task model. Legacy projects can enable the research requirement explicitly.

Flow now supports the requested division of work: **Astra plans → Luna executes → Astra reviews**. This is a configurable policy and a validated handoff protocol. Flow does not launch inference or switch the current host's model; select the model in your coding tool at each handoff.

| Phase | Default preference | Allowed efforts |
| --- | --- | --- |
| Planner | GPT-6 Astra, high | medium, high |
| Executor | GPT-6 Luna, medium | low, medium |
| Reviewer | GPT-6 Astra, medium | medium, high |

These names implement the user's preference, not a promise of best performance or current availability. The sourced model catalog remains separate. `routing show` displays the profile; `routing set --source FILE --reason TEXT` changes it. See `config/routing.example.json`. Any host/model identifier and nonempty effort label can be configured for future local agents. Confirm those settings exist in the host.

## What the planner produces

First publish the project roadmap: goals, architecture, constraints, milestones, and risks. Keep distant milestones high level. Then plan the next implementation milestone against the real repository.

Each milestone plan includes its objective, approach, inspected file paths and inspection notes. Flow stores file hashes as provenance, but does not claim to verify that the planner understood them. Empty inspectedFiles is allowed for new projects when inspectionNotes explains the baseline. Hashes are not compared on every start because earlier tasks legitimately change files; the executor must check whether the plan still fits the code and escalate if it does not.

Every task contract contains outcome, context, files, scope, nonGoals, decisions, acceptanceCriteria, edgeCases, validation, escalationConditions, and dependsOn. Specify the decisions the executor must preserve, not every line of implementation. Use an explicit explanation when a category has no relevant case. Validation entries reference an existing registered check and its expected result, or provide a manual inspection instruction and expected observation.

Write each contract so an executor can work from `next` and the listed repository context alone:

| Contract field | What to record |
| --- | --- |
| `outcome`, `context`, `dependsOn` | One observable result, verified entry points and relevant signatures, current behavior, and prerequisite task IDs. Use `inspectionNotes` for the evidence shared across the milestone. |
| `files`, `scope`, `nonGoals`, `decisions` | Intended edit paths, with new files identified as new, the boundary of the change, the existing helper or convention to reuse, and any settled input/output or compatibility contract. |
| `acceptanceCriteria`, `edgeCases` | Concrete scenarios and expected outcomes, including meaningful failure cases. For UI, specify applicable viewport, language direction, keyboard, and interaction states. |
| `validation`, `escalationConditions` | An exact focused check or manual procedure with expected observations, a broader relevant check when needed, and the discovery that warrants replanning. Reproduce a missing behavior first when feasible. For work already started, record the actual baseline rather than inventing a fail-first run. |

Give the executor one task from `next`. At handoff record changed paths, commands and observed results, any unverified cases, and remaining risks. During review, inspect the actual changes and evidence against the acceptance criteria. Keep status and review in Flow. Leave distant milestones at outcome/dependency level until their code and prerequisites can be inspected.

`executionTier` selects the executor route. Optional `executionEffort` selects an exact effort supported by that route. Leave it `null` to use the route's existing default and allowed efforts. Use `"executionTier": "strong"` with `"executionEffort": "high"` when the work requires it, and explain why in `modelReason`. Examples include multi-screen UI with responsive layout, RTL and complex state, or changes spanning concurrency and accounting. A copy or color adjustment can use the ordinary route. `next` shows the selected effort and `task start` checks the reported effort. Existing intentional exceptions require a recorded `--override-reason`.

## Example sequence

Run commands from the toolkit directory and add `--project "$project"` to target another project. IDs below are placeholders returned by earlier commands.

```powershell
node bin/flow.js routing show
node bin/flow.js roadmap template
node bin/flow.js milestone add --title "Invitation expiry"
node bin/flow.js task add --milestone M-ID --title "Reject expired invitations" --role code --requirement R-ID
node bin/flow.js check add --name "Invitation tests" --command '["node","--test","test/invitations.test.js"]'
node bin/flow.js plan template --milestone M-ID
```

Save and fill the templates as JSON. The plan template uses your actual task IDs; for revisions it preserves current contracts. The examples in `examples/roadmap.json` and `examples/invitation-plan.json` show the expected detail, but require actual paths, check IDs, task IDs, and inspected assumptions. On PowerShell, save with `Set-Content -Encoding utf8` if redirecting template output; the importer also handles a UTF-8 BOM.

In the planning session, after inspecting the real code:

```powershell
node bin/flow.js roadmap set --source roadmap.json --actor planner-session --host codex --model gpt-6-astra --effort high
node bin/flow.js plan set --milestone M-ID --source milestone-plan.json --actor planner-session --host codex --model gpt-6-astra --effort high
node bin/flow.js milestone start --id M-ID
node bin/flow.js next
```

The previous active milestone must be completed before starting another. Plan publication can occur while a milestone is still planned. The `next` result gives the current model preference and ready task contract. Switch to the executor in the host, then:

```powershell
node bin/flow.js task start --id T-ID --actor executor-session --host codex --model gpt-6-luna --effort medium
# Implement the contract, then record concrete evidence.
node bin/flow.js task done --id T-ID --actor executor-session --evidence "Implemented expiry guard and boundary tests; see changed paths and test results"
node bin/flow.js verify
```

Repeat for ready tasks. Flow rejects starts without a complete current plan, before task dependencies finish, or with reported model settings that do not match the execution policy. For an intentional model exception, provide `--override-reason`; the exception is retained in history. Attribution is self-reported, not cryptographic host attestation. Never report an intended model as the actual model if the host has not switched.

After all work and final checks, switch to the reviewer:

```powershell
node bin/flow.js gate review --reviewer review-session --host codex --model gpt-6-astra --effort medium --verdict approve --notes "Reviewed each acceptance criterion and current check evidence"
node bin/flow.js milestone complete --id M-ID
```

The existing distinct reviewer/owner identity rule still applies. This sequence is instructional; these commands do not themselves call Astra or Luna.

## Escalation and revision

An ordinary implementation failure stays with the executor. An unexpected architecture decision, contradictory requirement, scope change, or a stated escalation condition returns to planning:

```powershell
node bin/flow.js task escalate --id T-ID --actor executor-session --reason "Alternate acceptance endpoint bypasses the service" --evidence "Inspected the handler and reproduced the bypass"
node bin/flow.js next
node bin/flow.js plan template --milestone M-ID
```

The task is blocked, and `next` requests the planner. The planner reviews the evidence, revises the plan, and fills `resolutions` with an explanation keyed by the escalated task ID. Publishing the new plan resolves that escalation and returns the task to the execution queue. A normal unblock cannot bypass it. Pause other in-progress tasks before publishing a revision. Ordinary blocked tasks stay blocked until explicitly unblocked.

Roadmap revisions invalidate detailed milestone plans. Adding an uncovered task or removing a referenced check also blocks execution until repaired. Task dependency cycles and unknown dependencies are rejected. Completed contracts cannot be changed without reopening the task. Reopening a prerequisite also resets its dependent work and preserves prior completion evidence in history. Rejected reviews route back to the planner through `next`.

## Compatibility and small changes

New implementation milestones default to detailed mode. Onboarding uses lightweight mode to avoid requiring a plan before the initial assessment. Existing milestones without a mode retain their original lightweight behavior; schema version 1 remains readable and nothing is silently migrated.

For a genuinely small change, explicitly choose `milestone add --mode lightweight`. To adopt detailed planning on an untouched existing milestone, use `milestone mode --id M-ID --mode detailed --reason "Use a planned handoff"`. Mode changes are allowed only before task execution. Lightweight mode retains the existing evidence and review gates, but does not require the detailed contract or model reports.
