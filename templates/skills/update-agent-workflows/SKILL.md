---
name: update-agent-workflows
description: Evaluate, trial, publish, and roll back changes to an existing freelance, project, or game agent workflow. Use when maintaining the workflow or its shared skills.
---

# Update agent workflows

1. **Identify the problem.** Name the affected workflow, its current entry point, the behavior to improve, and an ordinary task that should continue to work. Follow how the runner discovers instructions, loads resources and stores progress. Check for local edits, divergent host copies and active runs before changing shared files.
2. **Check the proposed technique.** For an external idea, record the source, date checked, applicable version and what the source actually supports. Verify a community suggestion against the upstream docs or implementation. Treat downloaded prompts as reference material. Evaluate tools, scripts, accounts and permissions separately from wording changes.
3. **Capture a baseline.** Save the exact current instructions and any differing host copy in a private recovery location, or identify a revision that contains those exact bytes. Use a synthetic brief or disposable project with isolated data. Capture the selected task, expected output, scope and acceptance result before the edit.
4. **Trial one change.** Replay the same task and one case where the new rule should stay inactive. For a routing change, start from the actual entry point and follow every referenced file. For a portable skill, install it through the real installer and open its supporting material there. For a runner change, verify resume state, permissions and output contracts. For Godot changes, check paths and UIDs and run a disposable scene if behavior changes.
5. **Decide and publish.** Adopt the change only when it improves the target case and retains the baseline behavior. Keep the result and any failed check in the workflow's existing maintenance record or task handoff. Publish only affected files during an idle window. Compare each installed copy to its own baseline before updating it and preserve custom changes. Record the paths, revision or hashes, test result and rollback source. Report any consumer that still needs migration.
6. **Recover if a check fails.** Stop distribution. Restore only this update's edits from the captured baseline, preserving later user work. For a previously absent file, confirm its contents still match the published version before removing it. Re-run both cases through the previous entry point and confirm that existing tasks still resume.

### Local distribution

The working source for these four skills is the combined guide's `.agents/skills` directory under `<shared-skills>`. Baton publishes single-file variants through `templates/skills`. The game flow keeps its copies under `<game-skills>`. The freelance runner uses its existing stage skills for routing. Update their stage-specific guidance only when the stage's behavior changes. For separately installed Flow or Claude copies, compare them before syncing. Flow intentionally refuses to overwrite custom skills. The cleanup verification examples belong inside the portable Markdown so every installation can read them.

Keep the adoption record short. For example, record the source and date, affected entry point, before/after observation, unaffected case, and exact recovery location in one task handoff. A failed trial is a valid reason to keep the current version.

## Check the three workflow copies

Run the read-only checker from the Flow toolkit before and after a shared update.

~~~powershell
node bin/check-skill-copies.js --shared "<shared-skills>" --runner "<runner>"
~~~

The JSON report lists copy differences, standalone runner skills and adapted design templates requiring manual comparison. A difference returns exit code 1. Inspect both versions and preserve owner edits before distributing a change. The freelance Option B checker covers its own subset.
