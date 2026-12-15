# Reuse, creative suggestions and visual comparisons

Flow uses three independent pieces. Every task checks for reusable systems. Open-ended recommendations can also use creative exploration. A visual comparison is helpful when trying the two alternatives can change the decision.

| Responsibility | Inputs | Output | Boundary |
| --- | --- | --- | --- |
| [System lookup](../src/systems.js) | Task, requirement, detailed plan or explicit category | Prior patterns, known pitfalls and a recorded choice | Reads selected categories. Never executes or imports the referenced code. |
| [Creative comparison](../src/ideas.js) | Shared goal, applicable knowledge, host proposals | Eligible finalists, a recommendation and a stopping reason | Advice is read-only. The host generates ideas and evaluates their fit. |
| [Prototype generator](../src/prototypes.js) | Two eligible finalists and matching interaction states | One offline HTML comparison | An explicit build writes a new file. No dependencies or network requests. |

## 1. Check past work on every task

The standard and creative approaches can use the same evidence. The standard approach can reuse a proven design directly where authorized. The creative approach can combine principles from different domains or challenge a limitation in a past implementation.

`next` checks a runnable task before handoff. `task start` repeats the check so starting directly also covers lightweight tasks. Flow matches the task title, linked requirement, acceptance, planned outcome, context, files and scope. It normalizes case, punctuation and simple camel case. It matches whole phrases in [categories.json](../library/categories.json), reads matching category folders and ranks documents by their matching terms. The top three appear in `next.reuse` with a total count. Use `systems search --category NAME` to inspect all entries in a category. Use `--category speech,interface` when adding or starting a task if the intended capability is implicit, expressed in another language or poorly covered by the vocabulary.

For an untracked direct edit, the host runs `systems search --query "short capability"`. Flow does not parse a private conversation. An empty result allows normal execution. The lookup is lexical. Add synonyms through a new curated entry or maintain the category vocabulary when needed.

### Acting on a match

The agent chooses the best fit within the user's scope without asking them to decide routine implementation details. Use the existing ownership and [model attribution options](planning-handoff.md) for detailed tasks. For example, a lightweight task that adds Persian text support could start with this command.

```powershell
node bin/flow.js task start --id T-ID --actor builder --reuse pattern:interface/logical-rtl --reason "Use first-strong direction per paragraph with the web editor's native API"
```

| Choice | Meaning |
| --- | --- |
| `pattern:CATEGORY/ID` | Apply the idea using the destination project's own implementation. |
| `use:CATEGORY/ID` | Reuse the authorized implementation unchanged. |
| `adapt:CATEGORY/ID` | Modify the authorized implementation for the destination. |
| `skip` | Give a specific reason such as an incompatible dependency, a native solution or an irrelevant match. |

On a match, add `--reason TEXT` describing the decision. Unmatched tasks do not need extra options. No lookup automatically copies code. Record the change and the results of replaying the document's verification cases in `task done --evidence`. The task and activity retain the decision, project, source hash and reason. Reopening work triggers a fresh choice. Required checks and review still apply.

The [library](../library/README.md) is shared by projects that use the same Flow CLI installation. It contains curated knowledge and provenance. The source files stay with their owners. Each original document is marked `pattern`. Set `permission` to `adapt` only if copying and modifying that code is permitted, and retain required notices. Record the basis in evidence. Direct use and adaptation require a current digest. Flow can check references in its own toolkit and direct Projects subdirectories. For external projects, provide `--source-project PATH` at task start so Flow can verify the original project and hash without saving its absolute path.

## 2. Capture experience once

Discovery is an explicit, read-only operation on one project's saved history. It searches completed task descriptions and evidence in the chosen category, returning up to ten leads, their IDs and any available plan files and review context. This is separate from task lookup, which never loads other projects' histories. Inspect the implementation, tests, relevant decisions and failed approaches. A successful historical run can still be unrelated to the selected mechanism.

```powershell
node bin/flow.js systems discover --project "$project" --category speech
node bin/flow.js systems draft --project "$project" --category speech --task T-ID --file src/transcribe.py
```

For a project with no saved task, omit `--task`. A draft can name a new lowercase category. Save the draft locally, fill in a stable lowercase ID, title, matching terms, problem, approach, dependencies, failure modes in `avoid`, a replayable `verify` instruction and the actual `evidence`. Keep portable descriptions free of private data, keys, client branding and copied source. Review what can be shared before publishing it. Use a separate toolkit library for unrelated trust boundaries.

```powershell
node bin/flow.js systems save --project "$project" --source reviewed-system.json --actor curator
```

This command creates `library/CATEGORY/ID.json` in the toolkit and updates only the compact vocabulary. The source must still match its draft. Existing IDs cannot be overwritten. Use a versioned ID for a revised implementation. Additions use an exclusive writer lock. After an interrupted save, verify the writer has stopped before reconciling the lock or an incomplete entry. Run toolkit verification after approved library changes because those documents are part of toolkit source. Discovery and normal task lookup write no library files.

## 3. Generate and compare proposals

Use `route suggest` for open-ended advice. The [creative-thinker instructions](../templates/skills/creative-thinker/SKILL.md) give the host two independent passes with one goal and the same constraints. Do not feed the first solution into the creative brief. Give both passes only the relevant project facts and lessons. A single host can perform both passes. Flow never starts another model or silently changes provider settings.

```powershell
node bin/flow.js route suggest
node bin/flow.js ideas brief --query "lesson progress" --lenses cognition,ux,games
node bin/flow.js ideas evaluate --source examples/loop-comparison.json
```

The [principle references](../library/principles.json) cover cognition, visual accessibility, UX, architecture, game mechanics and gamification. Each includes an application and a limitation. Use the relevant ones only. The creative pass explores three different mechanisms per round by simplifying, reframing and borrowing from a different domain. Keep a second round for a named gap. Compare the best eligible survivor to the standard proposal. Ties favor the standard approach. An ineligible idea cannot win through novelty.

| Dimension | Weight |
| --- | ---: |
| User value | 30% |
| Originality | 15% |
| Feasibility | 20% |
| Clarity | 15% |
| Relevance | 20% |

Each rating is a host judgment from 0 to 5. The creative search targets 80 points, with at most two rounds and 1,800 declared creative-generation tokens. A second round that gains under five points stops with low gain. A named gap is required to continue below target. The CLI counts each undeclared round as 900 tokens. It rejects over-budget submissions and extra rounds after satisfaction. Only the host can enforce actual model token usage. A creative score never satisfies a project acceptance criterion. Keep advice ephemeral with `--source -` and JSON on standard input.

## 4. Prototype both choices

Try the [interactive loop example](../examples/loop-comparison.html). It compares a code trace with a prediction game. Both use the same starting state, JavaScript and transfer question. The [input](../examples/loop-comparison.json) uses illustrative ratings. Neither design has been tested with learners.

```powershell
node bin/flow.js prototype build --source examples/loop-comparison.json --out .flow/evidence/loop-comparison.html
```

The [comparison instructions](../templates/skills/compare-prototypes/SKILL.md) cover UI, games, architecture and algorithms. The generator accepts plain text, code snippets, optional highlighted items and explicitly linked screens. A path must exist from every reachable state to a finish. Input text is rendered inert. Navigation is local, independent for each side, and resettable. The recommendation starts hidden. For a nonvisual issue, compare tradeoffs directly. A suggestion or preview gives no permission to implement or release either option.

## Validation

Run `node --test --test-name-pattern "system lookup|creative |paired prototypes" test/flow.test.js`. The integration cases cover a separate toolkit with a deliberately broken unrelated category, new vocabulary, external source drift, rework, exclusions, scoring limits, independent installation and a reproducible escaped HTML artifact. Check keyboard navigation, recovery and responsive layout in a real browser as well.
