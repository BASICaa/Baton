---
name: flow-delivery
description: Prepare runnable project handoffs and release evidence in Flow, including setup, scoped verification, ownership, rollback, and evaluation of delivered LLM workflows.
---

# Project delivery with Flow

Use when preparing a project artifact, client handoff, release, or the acceptance plan for such a delivery. Keep the work proportional: a copy correction needs a short change/verification note; a runnable application needs setup and artifact checks. Use the existing Flow requirement, task contract, decisions, and check records. Do not start a parallel progress tracker or impose a new approval cycle on work already authorized by the user.

## Establish what is being delivered

Identify the deliverable and recipient: source repository, archive, static export, running service, bot, or agent workflow. Read the existing acceptance criteria, supported environment, and release instructions. Clarify missing facts only when they affect the deliverable; inspect accessible configuration rather than asking the user to repeat it. Label reversible assumptions and block only work that depends on unanswered consequential questions.

Use the existing stack and configured package manager. Treat stack profiles as conditional guidance, and combine relevant concerns for hybrid products such as a Telegram bot using an LLM or an agent with a web panel. A frontend requires UI checks regardless of the product's agent label; a backend-only artifact does not require visual work. Preserve the user's language for client-facing explanations, with code and technical identifiers following project conventions.

## Make the artifact runnable

Check the selected deliverable against the actual project, omitting items that do not apply:

- Include source or the agreed executable/export, manifests and existing lockfiles, required configuration/scaffold files, and all referenced assets. Exclude secrets, client-private fixtures, dependency caches, and generated QA material unless part of the agreed deliverable.
- Explain install, build, start, and one representative use in the existing README or handoff note. State required runtime versions and environment-variable names with placeholders; never include real credentials. Document where configuration/content is changed and how to add the next likely item using the implementation already present.
- Inspect setup scripts before running them. Verify reproducibility in an isolated clean copy when appropriate, using the project's intended runner. Do not test against production data or trigger real transactions as an incidental smoke check. If access or an external service prevents a clean run, record the exact gap and which local checks succeeded.
- Run relevant checks and a representative user path for the delivered surface. For UI, inspect responsive behavior, keyboard interaction, and relevant loading/error/empty states; use `flow-ui-resources` if installed for its more detailed UI guidance. For a bot or API, exercise the conversation/request path and failure behavior relevant to acceptance.

Record command, working directory, artifact or source revision, environment, result, and evidence path. Reuse `.flow/runs/` records for registered checks. A check run before a material artifact change does not validate the new artifact; distinguish automated checks, manual observations, and untested claims. If a required acceptance check remains unverified, record a blocker or an explicitly agreed deferral rather than claiming completion.

## Hosting, ownership, and rollback

For a deployment task, determine the application's actual runtime requirements and the audience's access constraints before selecting hosting. Verify the chosen provider's current feature support and accessibility instead of copying provider defaults. A static artifact, long-running bot, and server-backed application can need different deployment targets.

Prepare the concrete artifact, deployment instructions, validation plan, and rollback steps before requesting any still-required authorization. Preserve authorization already given in the session. A Flow gate approval records acceptance evidence; it does not itself grant authority to publish, purchase services, transfer accounts, or send messages.

When deployment or account handover is in scope, identify who owns the domain, hosting, database, email, and required service accounts. Transfer secrets through the agreed credential mechanism, not source files or chat-based delivery notes. Identify the previous release/backup and a usable rollback method, including data-migration implications when relevant. After an authorized deployment, verify the actual URL or process and its primary path; report the difference between a locally built artifact and a verified running release.

## When the delivered product uses LLMs or autonomous tools

This section applies to the product being built, not every project managed by Flow. Flow itself does not call inference APIs or enforce production runtime budgets.

Choose the simplest workflow that meets the requirement. Use extra agents or an orchestration framework only for a concrete context, parallelism, or control need. Define permitted tools, consequential side effects, and user authorization boundaries. Similar API shapes do not establish provider compatibility; verify the actual structured output, streaming, and tool behavior used by the product.

Define a representative eval set with expected outcomes and a scoring rubric: normal input, meaningful edge cases, provider/network failures, unsafe retrieved instructions, and actions that should not occur. Distinguish schema validity from task correctness. Define critical cases separately so an aggregate pass percentage cannot hide a critical failure. Include duplicate-event/idempotency and access-control cases where the product writes data, processes payments, or handles admin operations.

Register the real eval runner as a Flow check when executable. Record the model/configuration and results; do not claim eval success from sample prose alone. For a product's tool loop, implement bounded retries, timeouts, and token/cost limits where required by its contract. Measure latency and cost per successful job on representative runs, with dated pricing assumptions and redacted logs. If no live run was authorized or possible, label estimates and missing runtime evidence clearly.

## Handoff evidence

Use the existing README, task evidence, or delivery note; create a separate document only when it helps the recipient. A concise handoff can cover:

```text
Delivered artifact/version and location:
Acceptance met and explicitly agreed deferrals:
Setup/start/use commands and required configuration:
Checks actually run, environment, results, evidence paths:
Manual smoke observations and remaining access/validation gaps:
How to change content/config or extend the delivered feature:
Deployment status, account ownership and rollback (when in scope):
```

Persist task evidence and significant delivery decisions through the Flow CLI, then run `next` at handoff. Task completion is an implementation claim; milestone acceptance still follows the existing verification and review gate.
