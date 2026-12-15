# Baton

Baton is a local toolkit for coordinating work across coding agents. It records what a task should achieve, who owns it, what changed and which checks passed. Another agent can pick up the work from the same record.

[Workflow](#how-work-moves-through-baton) · [Task states](#task-states) · [Architecture](#architecture) · [Skills](docs/skills/README.md) · [Commands](#start-here)

## How work moves through Baton

A **requirement** states what success looks like. A **milestone** groups related tasks for review. Each **task** describes one piece of work, links to a requirement and names the role responsible for it.

1. **Understand the request.** The agent identifies the goal and constraints. `route` helps it choose how to respond. It can answer a question directly or make a small, low-risk edit and check the result. Larger changes follow the steps below.
2. **Plan the work.** The planner defines tasks, dependencies and acceptance criteria. A detailed plan also specifies the files in scope and how to validate the result. `runtime set` records the actions to test and their expected results.
3. **Choose a task.** `next` reports a prerequisite, a blocker or the next eligible action. When it returns a task, the agent checks its scope, owner and [reusable patterns](library/README.md).
4. **Do the work.** `task start` records the owner and reuse decision. The owner makes the change, checks the result and supplies evidence with `task done`.
5. **Verify the milestone.** `verify` runs the registered checks. `runtime record` adds any required observations. If the source changes, Baton keeps the old results and requires fresh evidence.
6. **Review and hand off.** `stop` explains what is still needed. Someone other than the task owners checks the evidence and records a decision with `gate review`. Once the gate passes, `milestone complete` closes the milestone. The next session resumes with `next`.

## Task states

| State | What it means | Next action |
| --- | --- | --- |
| `todo` | Work is defined and waiting to start. | Check dependencies, then use `task start`. |
| `in-progress` | An owner is working on the task. | Record evidence with `task done`, or describe a blocker with `task block`. |
| `blocked` | Something prevents progress. | Resolve the cause and use `task unblock` to return the task to `todo`. |
| `done` | The owner has recorded the result. | Verify the milestone. If review requires changes, use `task reopen` while the milestone is active. |

Reopening a task also resets its dependent tasks. They return to `todo` unless an open escalation keeps them blocked. Baton preserves the earlier evidence in the activity history.

## Architecture

[![Baton architecture. A coding agent calls a local Node.js CLI. Setup, planning and verification share one project state file.](docs/architecture.svg)](docs/architecture.svg)

The **coding agent** interprets the request, reads the relevant [skills](docs/skills/README.md) and edits files. The **CLI** checks the rules for each command. The **project directory** holds the instructions, shared state and evidence that carry work between sessions.

| Component | Responsibility |
| --- | --- |
| Host setup | `connect` writes instructions. `skill add` installs a guide and `skill sync` exports it for Claude Code. |
| Planning and tasks | `next` selects work using saved requirements, dependencies and task status. |
| Checks and review | `verify` runs checks. `gate show` reports readiness and blockers. `stop` recommends what to do next. |
| Storage | `.flow/state.json` holds the work history. `.flow/runs/` stores check output and `.flow/evidence/` holds supporting files. |

[Open the full-size graph](docs/architecture.svg) or [follow a command through the source code](docs/architecture.md).

## Start here

Use Node.js 22 or newer. From the toolkit root, these commands show the available commands, list all 30 skills and preview how Baton handles a small edit. They leave saved work unchanged.

```powershell
node bin/flow.js --help
node bin/flow.js skill list
node bin/flow.js route edit --size small
```

Use `new` to initialize a new directory or `import` to adopt an existing one. For an initialized directory, pass its path with `--project`. Run `next` to see where to begin, `status` for the full record and `stop` to check readiness at handoff.
