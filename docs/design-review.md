# Analysis of the proposed development flow

Your original system has the right central idea: retain project reasoning and quality while AI performs development. Advisor, planning, specialist perspectives, and supervision are useful responsibilities. The missing pieces were the contracts connecting them and the path for projects that already have working code.

## Changes made

| Original proposal | Modification | Why |
| --- | --- | --- |
| Always start with an idea | Two entry points: new project and existing project import | Existing projects need a baseline and a continuation point |
| Many named agents | Roles independent of model, process, or provider | One capable session can handle simple work without agent overhead |
| Harness after specialist work | Harness persists the entire development loop | Decisions and blockers must survive handoffs and context loss |
| Supervisor approves quality | Mechanical gate plus recorded acceptance review | Passing a test command alone does not prove product acceptance |
| Ask for a stronger model for complexity | Dated, sourced catalog with task complexity and expiration | Models change; recommendation is separate from host configuration |
| General code-organization rules | Evidence-based architecture recommendations | File count or naming conventions alone do not justify a rewrite |
| Tests should be useful | Explicit reviewed commands, exit codes, logs, and freshness | Planned or stale tests must not appear as current validation |
| Add skills | Canonical project skills and host discovery adapters | Preserve custom instructions while allowing reusable expertise |
| Requirement traceability | Requirement → milestone task → evidence → check run → review | Makes completion claims inspectable |

## Operational loop

```mermaid
flowchart TD
  A[New project] --> C[Create harness]
  B[Existing project] --> D[Inspect current state]
  D --> C
  C --> E[Advisor: facts, gaps, suggestions]
  E --> F[Requirements and acceptance criteria]
  F --> G[Planner: next milestone and dependencies]
  G --> H[Executor: resume scoped task]
  H --> I[Record evidence and run checks]
  I --> J{Supervisor review}
  J -->|Changes needed| H
  J -->|Accepted and current evidence| K[Complete milestone]
  K --> G
  L[(Durable project state)] --- E
  L --- G
  L --- H
  L --- J
```

## Existing-project policy

The scan identifies an observed stage such as `implementation-present`. It does not assign an arbitrary percentage complete. Its suggestions carry evidence and uncertainty. The advisor inspects implementation and asks about missing product goals when necessary, distinguishes unfinished work from intentionally absent features, and proposes the smallest useful next increment.

Import creates an active baseline milestone. It never invents completed milestones for existing code. The advisor records evidence of working behavior, the planner defines the next change, and the baseline can be reviewed. Documentation-only baselines may use an explained no-check waiver; registered failing checks cannot be waived.

## Keep these responsibilities, activate them when useful

Advisor and planner define outcomes and scope. Code, architecture, UX, motion, testing, documentation, and research are task roles. Risk and release perspectives become relevant when the change warrants them. A reviewer evaluates the result against acceptance evidence. A role does not require a dedicated continuously running process, a separate subscription, or a specific model.

No agent may manufacture evidence for another role. The CLI checks distinct reviewer/owner names, but this is not identity verification or proof of independent review. Use a separate reviewer session or human for meaningful independence.

## Implemented scope and next evolution

The CLI, durable state, scanner, resumption, check runner, review gate, skill management, provider entry files, and model catalog are implemented. Existing app code remains unchanged by onboarding.

Future extensions should be driven by actual usage: configurable inventory exclusions for large monorepos, import of external issue history, resource-bundle skill packaging, local model capability probes, and a visual view of the same state. An autonomous inference loop would be a separate feature with explicit provider configuration, budgets, execution controls, and failure recovery. None of those are disguised as implemented capabilities in this version.
