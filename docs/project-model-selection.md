# Project-specific model selection

New projects request model research through `next` after onboarding. The agent inspects the project, searches current official documentation, relevant benchmarks, and first-person developer reports, then records a recommendation. Flow supplies the schema, audit history, expiration checks, routing application, and execution gates; it does not contain its own search engine or make autonomous model API calls.

The policy is: prioritize the strongest suitable available planner, then minimize execution cost while meeting acceptance criteria. Provider names remain configurable. Sol is the default stronger executor candidate alongside Astra planning/review and Luna budget execution.

## Research commands

```powershell
node bin/flow.js research template
node bin/flow.js research set --source project-research.json --actor research-session
node bin/flow.js research show
node bin/flow.js research apply --reason "Adopt the researched project recommendations"
node bin/flow.js research status
node bin/flow.js next
```

Add `--project PATH` for another project. Existing projects retain their previous behavior until `research require --reason "Use project-specific model selection"` is run. Research is required for new projects by default. The initial lightweight assessment can still be performed to gather the context the research needs; detailed plan publication, execution, and gate approval require current applied research.

Each report includes project stack, complexity, budget, privacy, hardware, and available hosts; dated sources classified as official, benchmark, or community; coverage notes for all three categories; planner, budget executor, stronger executor, and reviewer recommendations; alternatives, source links, confidence, planner rationale, trial results, and limitations. Missing benchmark or community evidence must be explained rather than fabricated. At least one official source is required. The CLI checks structure and references, not whether a URL's claims are true.

The 2 December 2026 review recommends GPT-6.2 Astra for planning and review, GPT-6 Luna for bounded execution and GPT-6.2 Sol for stronger execution. All three selectors appear in this desktop host. The project keeps its existing effort settings. Retry-adjusted cost and engineering quality at those settings still need project trials. [Project research record](flow-model-research.json) · [Codex model guidance](https://learn.chatgpt.com/docs/models) · [Terminal-Bench](https://www.tbench.ai/) · [First-person Rust comparison using older models](https://www.reddit.com/r/codex/comments/1wnx8i9/i_gave_astra_sol_and_opus_55_the_same_rust_task/)

Research expires after its configured interval (1–90 days). Refresh on meaningful changes to the stack, workload, host availability, model releases, or measured results, not just on a schedule. A report is not automatically applied. New research or manual routing edits require deliberate application; changed research revisions require the planner to republish task assignments. Pause detailed in-progress work before changing research.

## Per-task selection

The detailed plan's task contract now includes:

```json
{
  "executionTier": "strong",
  "modelReason": "This task changes interdependent persistence and gate transitions; assign the stronger executor directly."
}
```

Use `budget` for narrow, well-specified work, and `strong` for harder integrations or diagnosis. With the default candidates these resolve to Luna and Sol respectively. The CLI validates actual reported execution settings against the selected tier. It never assumes that every task must fail on Luna first. A legacy profile without strongExecutor falls back to its existing executor rather than introducing an unexpected provider; configure or apply research to establish a distinct stronger model.

## Two escalation paths

Implementation difficulty with a still-valid plan:

```powershell
node bin/flow.js task escalate --id T-ID --actor luna-worker --to strong --reason "Difficult implementation failure" --evidence "Describe attempts and observed failure"
```

This requires an in-progress budget task, preserves its contract and plan revision, and returns it to the queue for the stronger executor. `next` includes the previous executor's evidence. The handoff changes the effective tier without rewriting the planner's original assignment. A stronger executor cannot escalate repeatedly to itself.

Incorrect architecture, scope, interfaces, or assumptions:

```powershell
node bin/flow.js task escalate --id T-ID --actor sol-worker --to planner --reason "The planned interface does not exist" --evidence "Describe the inspected code"
```

This blocks the milestone until a planner publishes a revised plan with a resolution. Omitting `--to` keeps the existing planner-escalation behavior. The CLI cannot infer whether the executor classified the problem correctly; the skill instructions and review must check that judgment.

## Representative trials

Before treating a recommendation as established, compare candidates on isolated copies of the same project state: one bounded edit, one integration, and one diagnosis if relevant. Keep requirements, harness, verification, and effort settings recorded. Record actual results and evidence in `trials`, then publish a refreshed research record. Count retries and review effort when comparing cost. An empty trials array explicitly means untested; neither community reports nor passing Flow unit tests become fabricated local model trials.
