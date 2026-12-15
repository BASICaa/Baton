# Baton architecture

Baton lets two coding agents continue the same project without sharing a chat history. Each agent reads the project's instructions and calls a local Node.js CLI. The CLI keeps tasks, ownership, decisions and verification results together in `.flow/state.json`.

[![A coding agent exchanges commands and results with the CLI. Setup writes instructions, planning updates the shared state, and verification checks the evidence.](architecture.svg)](architecture.svg)

[Open the full-size diagram](architecture.svg) · [Browse the skills](skills/README.md) · [Back to setup](../README.md#start-here)

## Reading the graph

Follow the arrows from the coding agent. The agent interprets the request, selects the model and edits files. [`bin/flow.js`](../bin/flow.js) parses one command, calls the relevant modules and returns a result. The three blue boxes group commands by purpose. A call to `next` can read project state and return immediately, without installing skills or running checks.

The **toolkit files** supply templates, reusable patterns and configuration. The **project files** belong to the directory selected by `--project`, which defaults to the current directory for project commands. Two projects can share one toolkit while keeping different skills, checks and task histories. Double arrows show where commands both read and write data.

## How a skill reaches an agent

1. **Connect the host.** [`connect`](../src/adapters.js) maintains a marked section in `AGENTS.md` for Codex, `CLAUDE.md` for Claude Code or `.flow/LOCAL_AGENT.md` for a local agent. It preserves text outside the section.
2. **Install a guide.** [`skill add`](../src/skills.js) reads one `SKILL.md` from [the catalog](../templates/skills/) or a supplied file. It checks the name and description and writes `.agents/skills/<name>/SKILL.md`. The CLI records the name, path and installation time in project state.
3. **Export for Claude Code if needed.** [`skill sync`](../src/adapters.js) selects registered skills and copies their project versions into `.claude/skills/`. If a destination differs, the command stops so you can reconcile the two copies.
4. **Use the guide.** The return arrow on the left represents the host reading those files. The agent applies the instructions. Installing a skill runs no task and grants no account access.

The [skill installation steps](skills/README.md#install-a-skill) show the commands. Updating a bundled template affects future installs. Existing copies keep their local edits.

## How a task passes between agents

The task owner records what changed. A reviewer can then inspect the same acceptance criteria, evidence and blockers from another session.

| Step | What happens |
| --- | --- |
| Decide how to respond | [`route`](../src/requests.js) accepts a goal and facts such as size and risk. It can recommend a direct edit or a detailed plan. A question can be answered without starting a project task. |
| Find the relevant work | [`next`](../src/workflow.js) checks prerequisites, the active milestone and task dependencies. It can return a blocker, a task with its [reuse candidates](../src/systems.js), or a review step. The host checks that this matches the request. |
| Record the change | `task start` records the owner and reuse choice. The owner performs the work and records evidence with `task done`. [Detailed plans](../src/planning.js) also tie execution to an agreed contract and plan revision. |
| Test the result | `verify` launches registered commands and writes their output to `.flow/runs/`. [Runtime scenarios](../src/runtime.js) can also require an observation. The observer records the method and result and can reference a file under `.flow/evidence/`. |
| Review and hand off | [`gate show`](../src/workflow.js) reports readiness and blockers. [`stop`](../src/stopping.js) recommends the next action. When the evidence is current, a reviewer distinct from the task owners can record a decision. Completing the milestone is a separate command. |

To inspect a handoff, set `$project` to an initialized directory and run these read-only commands from the toolkit root. If `next` returns `research-models`, the agent needs to check the model research before it can select a task.

```powershell
node bin/flow.js next --project "$project"
node bin/flow.js gate show --project "$project"
node bin/flow.js stop --project "$project"
```

Baton compares the current [source fingerprint](../src/verification.js) with the one saved during verification. If they differ, the old run stays in the history. The reviewer needs fresh checks and any required observations for the changed work.

## What protects the handoff

[`store.js`](../src/store.js) allows one writer at a time per project. A command that changes existing state acquires `.flow/lock`, reads the latest state, writes a temporary file and renames it over `state.json`. It releases the lock when the operation finishes. If a writer crashes, confirm the recorded process has stopped before clearing a leftover lock.

The atomic replacement covers the state file alone. If a disk error interrupts an installation, compare the [skill registry and files](skills/README.md#check-installed-copies) before retrying. Review registered commands before running them and inspect their logs before sharing them.

For more detail, see [task contracts](planning-handoff.md), [model research](project-model-selection.md), [runtime evidence](runtime.md) and [the CLI integration tests](../test/flow.test.js).
