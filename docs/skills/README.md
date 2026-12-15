# Baton skills

A skill is a Markdown guide for a coding agent. Each name below opens the `SKILL.md` that Baton offers for installation.

[Browse all 30](#choose-a-skill) · [Install a skill](#install-a-skill) · [Architecture](../architecture.md)

## How skills fit into a task

1. **Define the outcome.** `flow-advisor` helps identify the next milestone. `lean-planning` breaks it into tasks and acceptance checks.
2. **Carry out the work.** `flow-execute` guides the owner through the task selected by `next`. The owner can use a specialist guide when the task calls for one.
3. **Check the result.** `flow-review` helps a reviewer compare the evidence with the acceptance criteria. `flow-delivery` covers the final handoff.

The agent reads the instructions and performs the work. Baton records task ownership, checks and decisions through explicit CLI commands.

## Choose a skill

[Plan and deliver](#plan-and-deliver) · [Explore ideas](#explore-ideas) · [Build and design](#build-and-design) · [Write and review](#write-and-review) · [Document software](#document-software) · [Work in Persian](#work-in-persian)

### Plan and deliver

| Skill | When to use it |
| --- | --- |
| [flow-advisor](../../templates/skills/flow-advisor/SKILL.md) | Inspect an existing project and propose the next milestone with acceptance criteria. |
| [flow-models](../../templates/skills/flow-models/SKILL.md) | Check current model options against the project, host and available evidence. |
| [flow-execute](../../templates/skills/flow-execute/SKILL.md) | Resume an authorized task, implement it and record what passed or remains blocked. |
| [flow-review](../../templates/skills/flow-review/SKILL.md) | Compare a completed milestone with its criteria, current checks and risks before a review decision. |
| [flow-delivery](../../templates/skills/flow-delivery/SKILL.md) | Check that a recipient can run the deliverable and knows how to operate or roll it back. |
| [update-agent-workflows](../../templates/skills/update-agent-workflows/SKILL.md) | Trial a change to shared agent instructions, compare results and plan a rollback. |

### Explore ideas

| Skill | When to use it |
| --- | --- |
| [in-your-own-words](../../templates/skills/in-your-own-words/SKILL.md) | Check the agent's interpretation of a request before committing to a solution. |
| [idea-distillation](../../templates/skills/idea-distillation/SKILL.md) | Turn scattered notes into a brief that names the user, problem and intended outcome. |
| [lean-planning](../../templates/skills/lean-planning/SKILL.md) | Turn agreed scope into a short plan with concrete acceptance checks. |
| [creative-thinker](../../templates/skills/creative-thinker/SKILL.md) | Compare a familiar approach with an independently developed alternative using the same criteria. |
| [compare-prototypes](../../templates/skills/compare-prototypes/SKILL.md) | Let someone try both proposals at the same level of detail in a local interactive comparison. |

### Build and design

| Skill | When to use it |
| --- | --- |
| [design-project-systems](../../templates/skills/design-project-systems/SKILL.md) | Map screens and components, or trace an architectural decision through data ownership and failure handling. |
| [design-color-palettes](../../templates/skills/design-color-palettes/SKILL.md) | Assign colors to roles and check the foreground and background pairs people will see. |
| [flow-ui-resources](../../templates/skills/flow-ui-resources/SKILL.md) | Find UI references and evaluate components across interaction states, typography and right-to-left layouts. |
| [threejs-web-3d](../../templates/skills/threejs-web-3d/SKILL.md) | Build and test a browser scene, model viewer or camera movement that needs real depth. |
| [telegram-bot-delivery](../../templates/skills/telegram-bot-delivery/SKILL.md) | Plan a Telegram bot, check hosting and connectivity, and hand over content management. |
| [keep-projects-lean](../../templates/skills/keep-projects-lean/SKILL.md) | Trace references before removing duplicates or unused files and protect user data during cleanup. |

### Write and review

| Skill | When to use it |
| --- | --- |
| [clear-writing](../../templates/skills/clear-writing/SKILL.md) | Make a message or explanation direct and appropriate for its reader. |
| [conversation-synthesis](../../templates/skills/conversation-synthesis/SKILL.md) | Summarize a discussion so the next person knows where the work stands. |
| [decision-extraction](../../templates/skills/decision-extraction/SKILL.md) | Identify decisions, their reasons, unresolved choices and commitments in a discussion. |
| [research-synthesis](../../templates/skills/research-synthesis/SKILL.md) | Combine several sources and explain where the evidence agrees or remains uncertain. |
| [editorial-review](../../templates/skills/editorial-review/SKILL.md) | Check a draft against its sources, test the instructions and remove distractions. |

### Document software

| Skill | When to use it |
| --- | --- |
| [software-discovery](../../templates/skills/software-discovery/SKILL.md) | Trace what a particular user can actually reach in the running product and code. |
| [user-documentation](../../templates/skills/user-documentation/SKILL.md) | Teach a specific task with steps, expected results and recovery instructions. |
| [product-documentation](../../templates/skills/product-documentation/SKILL.md) | Explain an existing product's workflows, limits and documented decisions in a handbook. |
| [design-system-documentation](../../templates/skills/design-system-documentation/SKILL.md) | Describe the components, styles, assets and states needed to recreate the implemented UI. |

### Work in Persian

| Skill | When to use it |
| --- | --- |
| [plain-persian-writing](../../templates/skills/plain-persian-writing/SKILL.md) | Draft original Persian prose or simplify wording that sounds overly formal. |
| [persian-translation](../../templates/skills/persian-translation/SKILL.md) | Translate an English document or message into natural Iranian Persian. |
| [persian-ui-localization](../../templates/skills/persian-ui-localization/SKILL.md) | Choose Persian button labels, error messages and other interface strings in context. |
| [persian-language-review](../../templates/skills/persian-language-review/SKILL.md) | Check meaning, tone, terminology, typography and placeholders in existing Persian copy. |

## Install a skill

Run these commands from the toolkit root with Node.js 22 or newer. Set `$project` to a directory initialized with `new` or `import`. Choose a skill that is not already installed there.

```powershell
node bin/flow.js skill list
node bin/flow.js skill add --project "$project" --name flow-execute
```

`skill list` shows the bundled catalog. `skill add` writes `.agents/skills/flow-execute/SKILL.md` and registers that file in the selected directory. For Claude Code, export the registered copy too.

```powershell
node bin/flow.js skill sync --project "$project" --host claude --name flow-execute
```

### Check installed copies

The registry determines which guides Baton can sync. To compare it with the files on disk, run these PowerShell commands.

```powershell
(node bin/flow.js status --project "$project" | ConvertFrom-Json).skills
Get-ChildItem "$project/.agents/skills/*/SKILL.md"
Get-ChildItem "$project/.claude/skills/*/SKILL.md"
```

### Install or update safely

- **Existing skill directory.** `skill add` preserves it. Compare the project copy with the linked template and merge any changes you want to keep. Updating the template leaves installed copies alone.
- **Different Claude copy.** Sync stops before replacing it. Compare the files, preserve your custom instructions and reconcile the difference before retrying. Omit `--name` to sync every registered skill.
- **Custom skill.** Supply `--source` with the path to one self-contained Markdown file. Its YAML header needs a matching `name` and a one-line `description`. Use 1–63 lowercase letters, digits or hyphens, starting with a letter or digit. The installer copies only that file.

See [how the CLI installs a skill](../architecture.md#how-a-skill-reaches-an-agent) or return to [Baton setup](../../README.md#start-here).
