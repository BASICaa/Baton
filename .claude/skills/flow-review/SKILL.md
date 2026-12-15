---
name: flow-review
description: Review a completed Flow milestone against acceptance criteria, current check evidence, and project risks before recording a gate decision.
---

Read the milestone, linked requirements, task evidence, decisions, and risks from `.flow/state.json`. Inspect the resulting implementation and the actual latest run logs under `.flow/runs/`. Review product acceptance and changed behavior, not just process artifacts.

For a detailed milestone, also read its roadmap and task contracts. Check that the implementation stayed within scope, covered planned edge cases, and supports each expected validation outcome. Consult `routing show` for the reviewer model preference (Astra medium by default, high allowed). Select the model through the host and report actual `--host`, `--model`, and `--effort` when recording `gate review`. These are self-reported records, not proof of which model ran.

Use changes-requested with concrete failing acceptance evidence when rework is needed. `next` routes rejected reviews back to the planner. Reopening a prerequisite invalidates dependent task completions; do not reuse their old evidence without rechecking the work.

Use a reviewer identity distinct from task owners, and preferably a separate review session. Flow checks identity strings but cannot establish reviewer independence. Look for missing scenarios, regressions, unsupported completion claims, and disproportionate architecture changes.

For a runnable artifact or release handoff, check the delivered files, required assets/configuration, setup instructions, and actual smoke/verification evidence; use `flow-delivery` if installed. Distinguish local artifact readiness from an authorized and verified deployment. Check ownership/rollback only when relevant to scope. For UI, include the delivered states and languages rather than only a happy-path screenshot. For LLM products, inspect critical eval failures separately from aggregate scores and distinguish schema validity from correct task completion. An agreed deferral must be explicit; untested behavior is not a passing result.

For researched projects, inspect the current applied model report and each task's executionTier/modelReason. Treat empty trials as untested. Check whether any budget-to-strong handoff stayed within the contract; architecture or scope changes require a recorded planner resolution. Benchmark or community claims must not substitute for the project's acceptance evidence.

When a task pins `executionEffort`, review the reported effort and any recorded exception alongside its scope, actual diff and acceptance evidence. For consequential UI work, verify the named viewport, direction, keyboard and interaction cases against the task contract.

Run `gate show` to inspect mechanical blockers. All registered checks must have passed against the current source fingerprint and current milestone work state. Skipped checks are not passes. A documentation-only milestone can use an explicit, explained waiver if no executable check makes sense.

Record `gate review` with `approve` only when acceptance evidence supports it; otherwise use `changes-requested` with actionable notes. Approval is a local project record, not authorization to deploy, publish, spend money, or contact others. Complete the milestone with `milestone complete`; let the CLI reject missing or stale evidence. Never bypass a blocked gate by directly editing the state file.

## Applied design and verification

For a removed file, check indirect consumers and the recovery path. For a palette, check the composited foreground/background pairs actually used. For a design with saved state, check a failed or canceled action against the owning model. Use the relevant cases in the existing acceptance review.
