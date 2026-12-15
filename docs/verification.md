# Verification record

The local Node.js integration suite covers new projects, non-destructive import, resumption, read-only analysis, review gates, stale fingerprints, failure logs, command timeout, changed files during checks, dependency/risk blockers, host instruction preservation, skill export conflicts, blocked tasks, reopening work, model expiration, state rollback, and writer exclusion.

Planning-handoff coverage also exercises complete task contracts, roadmap prerequisites, reported planner/executor/reviewer models and effort, dependency ordering and cycle rejection, plan revision history, escalation resolution, intentional model exceptions, roadmap invalidation, dependent task reopening, preserved completed contracts, rejected-review routing, and compatibility with existing state. These are CLI simulations; they do not call actual models or attest model identity.

Project model research tests cover onboarding prompts, source references, coverage gaps, expiry, deliberate application, invalidation after routing/research changes, missing task assignments, direct stronger-executor assignment, and budget-to-strong handoffs followed by planner escalation. Synthetic source fixtures validate data handling and are not model-performance evidence.

Run `node --test`, or run `node bin/flow.js verify` for an evidence record in this repository's harness. No test requires a model API, network access, or installed provider CLI.

Built-in skill frontmatter is validated by the skill installer and exercised by installation/export tests. The bundled skill-creator `quick_validate.py` could not run because its Python runtime lacks PyYAML; that optional validator is not reported as passing. No dependency was installed to work around it.

Host discovery follows official documentation and connector file behavior is covered by tests. A live fresh-session trial in Claude Code and a local agent has not been performed. The project harness retains a follow-up milestone for those trials. The implementation is ready for acceptance review; a second reviewer has not been impersonated to approve the baseline.
