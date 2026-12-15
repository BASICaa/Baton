# Shared operating protocol

This protocol applies equally to Codex, Claude Code, and a local agent with filesystem and process tools. In commands below, replace example IDs with IDs returned by the CLI and pass `--project PATH` for the target project. The `.flow/AGENTS.md` entry point records the absolute CLI path; update that path if the toolkit moves.

New implementation milestones use **detailed mode**. Follow [the planning handoff guide](planning-handoff.md) to publish the roadmap and task contracts before execution, and include actual host/model/effort on task starts and reviews. The shorter commands below describe the original lightweight flow; they remain valid for onboarding and explicitly lightweight milestones.

## Session entry and handoff

Start with the [current request](request-routing.md). A question, lesson, diagnosis, review, status report or proposed plan ends with the requested answer unless the user also asked for action. Preserve pending work. Do not start a task, refresh model research, publish a plan or record a review to answer a question.

For project work, read the project instructions and `.flow/AGENTS.md`. Consult relevant installed skills when permitted. For mixed or consequential changes, use `route` to preview scope and verification. Inspect `next`, the task and linked acceptance criterion. Continue only the matching work. A direct edit needs no additional planning ceremony and still respects current task ownership, checks and review. Read only the implementation and decisions needed for the task. Record blockers, progress, significant decisions and evidence, then call `next` again at handoff.

No provider owns the state. The JSON schema is versioned at `schemaVersion: 1`. Use CLI mutations to retain audit history and enforce transitions. Hand editing is possible because files are local, but bypasses those checks. Concurrent agents can read; writes serialize through a project lock. This is not a distributed multiwriter database.

For an underspecified brief, separate consequential unanswered questions from reversible assumptions. Inspect accessible project facts first and block only work that depends on a missing answer. Briefs and client-facing notes may explain the goal, but Flow remains authoritative for task status.

Inspect the [category lookup](reuse-and-ideas.md) in `next.reuse` before rebuilding anything. A matching task needs `--reuse` and `--reason` on start. Check permission and replay the relevant cases in the destination. For an explicit suggestion request use `route suggest` and keep any prototype separate from the task queue.

Installed `flow-ui-resources` supplies UI research and quality checks, including Persian/RTL surfaces. Installed `flow-delivery` supplies runnable artifact and release handoff guidance, with product-agent evals only when the delivered product needs them. These optional skills are self-contained and use the existing task evidence/check workflow. Their instructions do not grant deployment or account permissions, install external connectors, or add a new runtime to Flow.

## Planning and traceability

```powershell
node bin/flow.js requirement add --title "Invite a teammate" --acceptance "An owner can invite a teammate; an expired invitation is rejected"
node bin/flow.js milestone add --title "Team invitations" --depends M-BASELINE
node bin/flow.js task add --milestone M-INVITES --title "Implement invitation expiry" --role code --requirement R-INVITE
```

Dependencies reference existing milestones; a new milestone cannot introduce a cycle because it only depends on earlier entries. One milestone is active at a time. A task belongs to a milestone and a requirement. Multiple tasks may link to one requirement. Requirement changes are represented by new requirement records and follow-up tasks in this initial version.

## Execution and evidence

For a planned change, define [runtime scenarios and an optional quality target](runtime.md) after defining tasks and registering the relevant checks. Use `runtime set` before starting work. A simple, low-risk edit can use its existing checks without a formal runtime plan.

```powershell
node bin/flow.js task start --id T-EXPIRY --actor claude-implementation
node bin/flow.js task done --id T-EXPIRY --actor claude-implementation --evidence "Expiry behavior implemented in src/invites; expired and valid paths covered by the integration test"
```

Evidence is a claim to be reviewed, not a substitute for executed checks. Use concrete paths, commands, observations, or output artifacts. Roles and actors are different: the role describes work; actor identifies its executor.

Tasks transition `todo → in-progress → done`, with `blocked` and explicit unblock/reopen transitions. Unblocking returns the task to `todo`. Reopening completed work in the active milestone clears its previous completion claim and retains the old evidence in history.

## Register and execute checks

Candidate commands from the scanner are not automatically trusted or run. Inspect the actual script and project setup first. Register a direct executable plus arguments as a JSON array:

```powershell
node bin/flow.js check add --name "Node tests" --command '["node","--test"]' --timeout 60
node bin/flow.js verify
```

Commands run at the project root unless `--cwd` specifies a contained relative directory. Shell operators are not interpreted. On Windows, `.cmd` package-manager shims require an explicit shell or an absolute JavaScript entry point; see CLI help. Use an installed executable available in PATH or an absolute executable path.

Verification captures exit code, timestamps, log path, active milestone, work revision, and a source fingerprint. All registered checks apply to every milestone until explicitly removed. A failing or missing check blocks review approval. Code changes or relevant state changes stale previous evidence; run checks after task and decision updates. If a check changes scanned files itself, its result is stale and must be inspected and rerun. Generated folders such as `dist` and `coverage` are excluded.

The scanner and fingerprint are bounded heuristics. Excluded secrets and generated paths are not covered by freshness checks. A custom project with additional generated files may need tooling configuration before adopting these gates.

## Review and progression

After completing the tasks and running checks, use `runtime record` for any manual scenarios and agreed score. Read `stop` to decide whether to repair, pause or review. Keep optional improvements separate with `stop suggest`. Use `milestone complete` only after a current approval. An empty completed queue returns `idle`.

```powershell
node bin/flow.js gate show
node bin/flow.js gate review --reviewer codex-review --verdict changes-requested --notes "Expired invitations still succeed through the API path"
node bin/flow.js task reopen --id T-EXPIRY --reason "Handle API expiry path"
```

After fixes, final task evidence, and passing validation:

```powershell
node bin/flow.js gate review --reviewer codex-review --verdict approve --notes "Reviewed the API and UI paths against acceptance criteria; current integration checks pass"
node bin/flow.js milestone complete --id M-INVITES
node bin/flow.js next
node bin/flow.js milestone start --id M-NEXT
```

The reviewer identity must differ from task owners. Approval requires every task done, no open high risk, current passing checks (or an explained no-check waiver when no checks are registered), and current review evidence. Release operations are separate from a milestone gate; completion does not itself deploy anything.

## Decisions and risk

```powershell
node bin/flow.js decision add --title "Keep current database" --reason "It meets the measured workload" --alternatives "Migrate to a managed relational service" --impact "Avoid migration; reassess after load measurements"
node bin/flow.js risk add --title "Invitation abuse" --severity high --mitigation "Add rate limits and test rejection behavior"
node bin/flow.js risk resolve --id RISK-EXAMPLE --reason "Rate limits implemented and verified"
```

Use `risk accept --id ... --reason ...` to document an explicit acceptance instead of claiming mitigation. The CLI records the explanation; it does not establish organizational authority. Keep decisions proportional to the change rather than recording every minor edit.

## Model selection and portability

Treat task complexity, context needs, tools, privacy, latency, and cost as selection inputs. Consult `models recommend`; refresh stale recommendations using the `flow-models` skill. Make model switches through the host's supported controls. The toolkit never assumes a model exists solely because its name is in the catalog.

The provided discovery connectors are lightweight entry files and optional skill copies. They do not install plugins, launch Codex or Claude, provision local inference, or rewrite tool permissions. Hosts that do not discover these files automatically must be explicitly given `.flow/LOCAL_AGENT.md` and the relevant skill content.
