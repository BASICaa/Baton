---
name: keep-projects-lean
description: Prevent file sprawl, duplicate implementations, and unnecessary tests when building or modifying games, websites, or other software. Use for scaffolding, implementation, refactors, diff review, and cleanup of AI-generated repos or suspected dead code. Trace the actual code, runtime references, and data ownership before editing or removing files, and protect databases, important files, and user work.
---

# Keep Projects Lean

Use the smallest change that fully meets the request. File count is a signal to investigate. Optimize for behavior, maintainability, and evidence.

## Protect project data and important files

- Never delete, move, overwrite, truncate, reset, drop, prune, or reinitialize a database, its records or storage, save data, user uploads, or backups as a cleanup action. This includes extensionless stores, SQLite journal/WAL/SHM files, dumps, migrations, persistent Docker or cloud volumes, and anything whose storage purpose is uncertain. Apply the same boundary to indirect effects from scripts, migrations, tests, package hooks, containers, and external tools.
- Preserve out-of-scope or ambiguous files. Treat user edits, unknown untracked or ignored files, credentials and local configuration, active entry points, manifests and lockfiles, contract fixtures, current assets and their metadata, infrastructure, and release inputs as protected from cleanup removal, relocation, or regeneration. Make normal in-scope edits to active code or configuration only as required by the actual feature. Keep existing game saves, experiments, production data, and user work intact even when a cleanup request is broad.
- Avoid bulk cleanup and destructive shortcuts. Do not use recursive deletion, wildcard deletion, forced `git clean`, broad discard/restore/reset, volume removal, or database reset commands to tidy a project. Never hide a deletion by moving files outside the active project or replacing them with empty files. If ownership, data target, command effects, or recovery is uncertain, preserve the item and record the uncertainty. Explicit database maintenance is a separate task.
- Before tests or app startup, inspect what they connect to and what setup/teardown, writes, or migrations they run. Prefer static checks or in-memory/test-owned isolated fixtures. Verify the isolation and working directory before executing anything that can write. Do not read protected data contents merely to identify clutter.

## Understand the project before changing it

1. Read applicable repo instructions and check the working tree, including tracked changes and untracked files. Preserve pre-existing changes. Inspect the actual entry points, manifests, build and test configuration, and the relevant implementations.
2. Trace one working path from the caller, route, scene, or UI through the behavior and storage to its visible output or test. Identify the source of truth and any active alternative for an older version, platform, locale, feature flag, or environment. For a cleanup candidate, check its producers and consumers, including references outside the obvious source folder.
3. Check implicit reachability. Search by path, basename, symbol, registration key, and resource ID as applicable. Inspect framework routes, config, imports, reflection, globs, package exports, CI, scripts, scenes, saves, and generated manifests where relevant. Read [verification examples](#cleanup-verification-examples) for game/web signals and evidence patterns. Zero search hits, a name like `old`, an AI label, a Git ignore rule, or passing tests alone are insufficient.

## Prevent clutter during implementation

- Extend the closest working implementation and its normal entry points first. Give a new file a distinct responsibility, required convention, or reuse case. Keep temporary probes and screenshots in a known scratch location outside the project when feasible. Keep generated files only where the documented workflow or the user's deliverable calls for them. Follow the repo's policy for dependencies, lockfiles, and build outputs.
- Consolidate only when the copies implement the same contract. Compare input handling, outputs, side effects, error paths, compatibility, and callers. Reuse established abstractions when they fit. Avoid unrelated migrations, generic helpers with a single awkward use, speculative abstractions, scaffolds, and opportunistic formatting.
- Run the relevant existing tests first when safe. Add or extend tests when requested, required by the repo, or when a concrete regression would otherwise escape coverage. Prefer an existing test file or fixture when it fits. A test earns its place by checking distinct behavior, such as a supported platform, useful failure mode, integration boundary, or data compatibility. Preserve existing tests with uncertain or unique coverage.

## Audit and apply cleanup

- An audit is read-only. During feature work, remove your own proven throwaway files or superseded implementation only within the requested scope. For explicit cleanup, handle one coherent group at a time and avoid unrelated edits.
- For each candidate, record the exact path or symbol, its purpose, evidence about users and references, what replaces it or how it regenerates, its recovery path, and the check that would catch a mistake. Keep anything without sufficiently strong evidence as a review item.
- For confirmed safe cleanup, name exact paths. Update callers and references before removing superseded code. Remove pre-existing files only when the request covers the removal, the file is established as obsolete and non-protected, and recovery is available. A file you created is removable under this rule only after confirming it contains no user work or persistent data.
- Check the complete diff, including additions, deletions, and new untracked files. Verify the affected entry point, relevant existing tests, and at least one representative behavior or integration where feasible. If a check fails, repair or undo only your own change. Report what changed, evidence gathered, preserved uncertain candidates, and checks that remain pending.

## Cleanup verification examples

## Before approving a candidate

| Candidate | Evidence to seek | Verification |
| --- | --- | --- |
| Duplicate code or component | Compare callers, state ownership, inputs, side effects, public interface, fallback behavior and supported versions. | Redirect known callers in a small patch and exercise their supported paths. Keep intentional variants. |
| Extra test or mock | Identify the precise behavior asserted and whether another retained test exercises it at the appropriate layer. Check fixture ownership and CI discovery. | Run the relevant existing suite when isolated. Keep coverage for edge cases, integration boundaries and compatibility. |
| Obsolete web file | Check framework-discovered routes, globs, dynamic imports, public URL paths, CLI/package exports, CI, service workers and deployment manifests as applicable. | Build and exercise affected supported routes or run a targeted check. A URL file can be live without a source import. |
| Obsolete Godot asset, node, script or scene | Read `project.godot`, relevant `.tscn` and `.tres` files, `res://` and `uid://` references, runtime loads, autoloads, groups, signals, and export settings. Preserve required `.uid` metadata. | Use the project's Godot version and open/import or exercise the affected scene or exported path in an isolated project when safe. Keep save data and user-authored assets out of cleanup. |
| Generated or temporary file | Identify the producer and exact regeneration command, whether the resulting file is normally tracked, and whether the file contains user or production state. | Verify the command in isolation when useful. Ignore status by itself is insufficient. A SQLite WAL can contain committed changes. |
| Persistence, important or unknown data | Determine ownership from documentation and safe metadata. Common signals include data directories, backups, local state, databases, save games, user uploads and storage volumes. | Preserve the item and skip destructive operations. If uncertain, report the exact candidate and reason. |

Safe evidence can include `git status --short`, `git diff --stat`, `git diff --name-status`, `git diff --cached --name-status`, and targeted searches. Use independently verified build, lint, and test commands when appropriate. Git history only provides a recovery path for recorded content.

## Research behind the workflow

- In a preprint benchmark of repository cleanup, agents had difficulty removing obsolete code while retaining working behavior across files. The authors evaluated a specific set of benchmark tasks. [RepoClean](https://arxiv.org/abs/2611.30350)
- A study of agent patches found extra edits varied by benchmark and investigated whether changes still mattered when individual edits were reverted and retested. Its pruning experiment also removed some needed code. [How Much Do Coding Agents Over-Edit?](https://arxiv.org/abs/2611.34875)
- A study using SWE-bench Verified found that changing prompts to encourage or discourage agent-written test files changed test-writing behavior without a statistically significant difference in resolved-task totals for the tested setups. Preserve coverage and use a specific regression to justify new tests. [Rethinking the Value of Agent-Generated Tests](https://arxiv.org/abs/2602.07900)
- Durable project instructions, an explore-first workflow, and useful test assertions support the skill's review approach. [OpenAI Codex best practices](https://learn.chatgpt.com/guides/best-practices) · [Anthropic Claude Code best practices](https://www.anthropic.com/research/claude-code-best-practices) · [Google code review guidance](https://google.github.io/eng-practices/review/reviewer/looking-for.html)
- Project metadata and persistence require tooling-specific checks. [Godot UID guidance](https://godotengine.org/article/uid-changes-coming-to-godot-4-4/) · [SQLite WAL](https://sqlite.org/wal.html) · [Git clean](https://git-scm.com/docs/git-clean)

## Execution boundaries

This skill supplies agent instructions. For an enforceable boundary, use an isolated worktree or sandbox without writable access to important project paths, production credentials, or persistent data. Control non-filesystem access with the service's own permissions. A separate worktree alone does not isolate external services or shared volumes. [Codex approvals and security](https://learn.chatgpt.com/docs/agent-approvals-security) · [Claude Code permissions](https://code.claude.com/docs/en/permissions)
