---
name: flow-execute
description: Continue an active Flow milestone from saved state, implement a scoped task, and record validation and handoff evidence.
---

Run Flow `next` for the project and read `.flow/AGENTS.md`. Resume the selected task and inspect its requirement, acceptance criteria, dependencies, relevant decisions, and existing code. Do not restart completed work or expand the feature scope to satisfy a generic architecture preference.

For detailed milestones, `next` supplies the planned task contract, revision, and execution model preference. Read every contract field, including non-goals, expected validation results, and escalation conditions. Check the live files, interfaces, invariants, preconditions, dependencies, and acceptance commands against the handoff before starting affected work. Select the executor and effort returned by the project's routing in the host when available. Flow cannot switch the host model. Report actual host/model/effort with `task start --id ID --actor NAME --host HOST --model MODEL --effort EFFORT`. Do not falsify attribution to pass a gate. An intentional model exception needs `--override-reason` and is recorded.

Implement the smallest coherent change within the contract and use relevant project skills. Add tests for meaningful changed behavior, then run the planned checks through Flow. Test programs must return nonzero on failure. Handle routine implementation and test failures locally; do not escalate every syntax error.

Work from the one selected contract and its referenced files. Confirm its entry points against the code and use the exact effort from `next` when the task pins `executionEffort`. In the handoff record changed paths, the commands actually run, observed results, and remaining gaps against the acceptance criteria.

Search for an existing feature/component home before creating files; extend it instead of leaving parallel New/v2/Copy implementations. Follow the configured package manager and lockfile rather than a fixed tool preference. Separate content/configuration from presentation where the current feature benefits, and leave a short extension note using real entry points. Choose boundaries by responsibility; do not split working files to satisfy an arbitrary line count or add frameworks/i18n routes for hypothetical growth.

If a reusable library is explicitly configured, inspect relevant entries before rebuilding. Record source/version, reuse permission, and adaptation in task evidence; remove secrets, private data, and client-specific branding, and retain required notices. Copy into the project rather than importing live from another client's folder. Absence of a registry must not block work or trigger creation of one outside the project. Respect the contract's dependency policy and authorization already given; raise consequential scope or dependency changes through the existing escalation process.

Apply UI checks to any delivered visual surface, including agent widgets and admin panels; use `flow-ui-resources` if installed. At a runnable project or release handoff, use `flow-delivery` if installed and report actual setup/smoke evidence and gaps. For delivered LLM workflows, verify task correctness and critical tool behavior as well as output shape; do not impose agent-runtime requirements on ordinary applications.

Escalate before changing architecture, interfaces, product scope, or a decision fixed by the plan. Also escalate when a stated escalation condition occurs or repeated attempts reveal a mistaken plan. Use `task escalate --id ID --actor NAME --reason TEXT --evidence TEXT` with a concrete observation. This blocks execution until the planner publishes a revised plan with a resolution. `task unblock` cannot bypass a planner escalation. If the handoff lacks an essential decision or actual conditions conflict with it, stop the affected work, preserve the edits and evidence, and escalate to the planner with the exact gap or mismatch. Continue independent work whose contract still holds.

For a new midstream user subtask, use the midstream replanning instructions in `flow-advisor` before implementing it or resuming affected work. Resume from the recorded checkpoint after the subtask and its affected checks are complete.

Record completion evidence with `task done`. This records an implementation claim; it does not approve a milestone. Record blockers explicitly with `task block` and explain the missing dependency. Use `task unblock` when resolved. Update significant decisions and risks through the CLI.

Before ending, persist the work state and run `next` so another session can continue. State which checks actually ran and any unresolved limitations. Do not present heuristic scan results or planned tests as executed validation.

Use the effective model returned by `next`: task executionTier selects the project's budget or strong route. For a difficult implementation problem within a still-valid plan, use `task escalate --to strong --id ID --actor NAME --reason TEXT --evidence TEXT`. Include attempted fixes and diagnostic observations. This preserves the contract and hands work to the stronger executor. Do not repeatedly escalate to the same tier. Incorrect scope, architecture, interfaces, or assumptions use `--to planner` (the default) and require replanning. Never use a stronger executor to silently change decisions reserved for the planner.

## Applied design and verification

For a visual task, verify the affected component state in a real layout and use the approved theme. For a data change, identify the authoritative write and its recovery case. Before consolidating existing code, trace every supported caller and preserve separate contracts. Consult the matching design or cleanup skill via the project's Flow instructions and keep the evidence in this task's handoff.

## Website help

When a website guide or help page is in scope, use `user-documentation`. For an unfamiliar journey, use `software-discovery` to establish the reader's role, the controls they can reach and the result they should see. Match guide steps to the labels on the screen. For an original Persian guide use `plain-persian-writing`. For an English source guide use `persian-translation`.

Use the named skills from the project when installed, or from the owning Flow toolkit's `templates/skills/<name>/SKILL.md`.

## Project reference documents

Use `product-documentation` for a whole-project handbook or an explanation of product decisions. Use `design-system-documentation` for an implementation reference covering UI construction, components, styles and assets. When both volumes are requested, analyze the product once and deliver two independently navigable documents. A focused how-to continues to use `user-documentation`. Resolve these skills from the project or the owning toolkit's templates.
