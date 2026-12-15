# How Baton reuses patterns

Before a task starts, Baton looks for an existing approach that fits the requested outcome. A match gives the agent a pattern to consider. The agent decides whether to apply it and records the reason.

## Lookup steps

1. **Find relevant categories.** Baton compares task details with the terms in the category index, then reads the matching categories.
2. **Inspect the matches.** When `next` returns a task, its `reuse` field includes up to three matches. Check the problem, approach, limitations, evidence and permission for each candidate.
3. **Choose an approach.** Use `task start` to record the pattern, an authorized adaptation, direct use or a reason to skip. If the lookup returns no matches, Baton records that outcome.
4. **Verify the result.** Test the current task against its own acceptance criteria. Record what worked and any limits in the task evidence.

## Inspect the library

Run these read-only commands from the toolkit root.

```powershell
node bin/flow.js systems categories
node bin/flow.js systems search --category workflow
node bin/flow.js systems search --query "atomic write"
```

| Built-in pattern | What it explains |
| --- | --- |
| [State storage](architecture/atomic-state.json) | How one writer updates the shared state without losing another writer's changes. |
| [Category lookup](workflow/category-reuse.json) | How Baton finds a relevant pattern and records the reuse decision. |
| [Runtime evidence](workflow/runtime-proof.json) | How checks and observations stay tied to the work they tested. |
| [Stopping rules](workflow/quality-stop.json) | How Baton separates required fixes from optional improvements. |

A reference hash tells you whether a source file has changed. Direct use or adaptation also requires permission. Check both before using code.

[Back to the workflow](../README.md#how-work-moves-through-baton) · [Architecture](../docs/architecture.md)
