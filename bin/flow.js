#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { analyze } from '../src/analyze.js';
import { atomicWrite, event, id, now, readState, rootPath, transaction } from '../src/store.js';
import { active, gate, get, initialize, invalidate, next, required, roles, refreshAssessment, suggest, verify } from '../src/workflow.js';
import { catalog, installSkill } from '../src/skills.js';
import { connect, syncClaudeSkills } from '../src/adapters.js';
import { readCatalog, recommend } from '../src/models.js';
import { applyResearch, researchStatus, researchTemplate, saveResearch } from '../src/research.js';
import { attribution, dependenciesDone, detailed, escalate, planBlockers, planTemplate, publishPlan, publishRoadmap, roadmapTemplate, routing, startExecution, validateRouting } from '../src/planning.js';
import { activeChecks, sourceFingerprint, verificationExclusions } from '../src/verification.js';
import { recordRuntime, runtimeTemplate, setRuntime } from '../src/runtime.js';
import { relocateProject } from '../src/relocate.js';
import { routeHelp, routeRequest } from '../src/requests.js';
import { categories, discoverSystems, draftSystem, recordReuse, saveSystem, searchSystems } from '../src/systems.js';
import { ideaBrief, evaluateIdeas } from '../src/ideas.js';
import { buildPrototype } from '../src/prototypes.js';

const help = `Baton — project memory and handoffs for coding agents

node bin/flow.js <command> [action] [--project PATH] [options]
All output is JSON. Existing project files are preserved.

new --path PATH --name NAME --goal GOAL      Create an empty project + harness
import --path PATH --goal GOAL              Add a harness to an existing directory
analyze [--path PATH]                       Scan; persist only if harness exists
status | next                              Inspect saved state / resume work
${routeHelp}
project relocate --from PATH --name NAME --reason TEXT
                                           Rebind active checks after a move/copy; preserve history
requirement add --title TEXT --acceptance TEXT
milestone add --title TEXT [--depends M-ID,M-ID] [--before M-ID] [--mode detailed|lightweight]
milestone mode --id M-ID --mode detailed|lightweight --reason TEXT
milestone start --id M-ID
milestone defer --id M-ID --reason TEXT      Preserve unfinished work and release active slot
milestone resume --id M-ID --reason TEXT     Resume explicitly deferred work
milestone complete --id M-ID
systems categories                         List the compact lookup index
systems search [--category ID] [--query TEXT]
systems discover --category ID             Find completed work in one project's history
systems draft --file RELATIVE --category ID [--task T-ID]   Prepare a source-linked record
systems save --source FILE --actor NAME     Publish a reviewed document to this toolkit
ideas brief [--query TEXT] [--category ID] [--lenses cognition,ui,ux,architecture,games,gamification]
ideas evaluate --source FILE                Compare independent proposals without changing state
prototype build --source FILE --out FILE.html   Create a standalone interactive pair
task add --milestone M-ID --title TEXT --role ROLE --requirement R-ID [--category ID]
task start --id T-ID --actor NAME [--category ID]
  [--reuse pattern:CATEGORY/ID|adapt:CATEGORY/ID|use:CATEGORY/ID|skip --reason TEXT]
  [--source-project PATH]                   Recheck an external source when adapting code
task done --id T-ID --actor NAME --evidence TEXT
task block --id T-ID --reason TEXT
task unblock --id T-ID
task reopen --id T-ID --reason TEXT         Rework a completed task in the active milestone
task escalate --id T-ID --actor NAME --reason TEXT --evidence TEXT
  [--to planner|strong]                    Planning problem or implementation difficulty
research template|show|status
research set --source FILE --actor NAME   Record sourced project model research
research apply --reason TEXT             Adopt recommendations as phase routing
research require --reason TEXT           Enable research gate for an existing project
roadmap template|show
roadmap set --source FILE --actor NAME --host HOST --model MODEL --effort EFFORT
plan template|show --milestone M-ID
plan set --milestone M-ID --source FILE --actor NAME --host HOST --model MODEL --effort EFFORT
routing show
routing set --source FILE --reason TEXT
check add --name NAME --command JSON_ARRAY [--cwd RELATIVE] [--timeout SECONDS]
check timeout --id C-ID --timeout SECONDS --reason TEXT
check remove --id C-ID
check retire --id C-ID --replacement C-ID --reason TEXT
verification configure --exclude JSON_ARRAY --reason TEXT
runtime template | capabilities | show      Inspect scenario format, available checks or current evidence
runtime set --source FILE --actor NAME      Agree scenarios and/or a quality target before task start
runtime transfer --id SCENARIO --to M-ID --source FILE --actor NAME --reason TEXT
                                           Move a pending manual test into a dependent stage's new runtime plan
runtime record --source FILE --actor NAME   Record observations after task completion and checks
verify                                     Execute all explicitly registered checks
stop                                       Read the decision, blockers and optional improvement
stop suggest --actor NAME --title TEXT --reason TEXT --effort TEXT [--estimate SCORE]
gate show [--id M-ID]
gate waive --reason TEXT                   Explain why no executable checks apply
gate review --reviewer NAME --verdict approve|changes-requested --notes TEXT
decision add --title TEXT --reason TEXT --alternatives TEXT --impact TEXT
risk add --title TEXT --severity low|medium|high --mitigation TEXT
risk resolve|accept --id RISK-ID --reason TEXT
skill list
skill add --name NAME [--source /path/to/SKILL.md]
skill sync --host claude [--name NAME]      Copy installed skills into Claude discovery
connect --host codex|claude|local|all        Add shared instructions; retain existing text
models list
models recommend --host codex|claude|local --complexity small|standard|complex
models update --source FILE                Import an independently reviewed catalog

Built-in skills: ${catalog().join(', ')}
Roles: ${roles.join(', ')}
Run commands only after inspecting them; verification executes local programs.
Detailed task start and gate review require --host, --model, and --effort.
Intentional model exceptions require --override-reason TEXT. Model reports are
self-reported; Flow validates policy but does not launch or switch host models.
On Windows use node with an absolute JS entry point for npm commands, or explicitly
register cmd.exe /d /s /c if a reviewed command requires shell syntax.
`;

function parse(args) {
  const positionals = [], options = {};
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--help' || args[i] === '-h') { options.help = true; continue; }
    if (args[i].startsWith('--')) {
      const key = args[i].slice(2);
      if (!args[i + 1] || args[i + 1].startsWith('--')) throw new Error(`Missing value for --${key}`);
      if (key in options) throw new Error(`Repeated option --${key}`);
      options[key] = args[++i];
    } else positionals.push(args[i]);
  }
  return { positionals, options };
}
const output = value => process.stdout.write(JSON.stringify(value, null, 2) + '\n');

async function main() {
  const { positionals: [command, action, ...extra], options: o } = parse(process.argv.slice(2));
  if (!command || o.help) { process.stdout.write(help); return; }
  if (extra.length) throw new Error('Unexpected positional arguments. See --help.');
  if (command === 'route') {
    const { project, ...facts } = o;
    const result = routeRequest(action, facts);
    // A queue hint provides context, never authorization. Advice and learning
    // must work even when a project has no harness or needs model research.
    if (['project', 'handoff', 'checks'].includes(result.access) || result.action === 'status') {
      const root = rootPath(project || '.');
      if (fs.existsSync(path.join(root, '.flow/state.json'))) {
        const pending = next(readState(root), root);
        result.queue = {
          action: pending.action,
          milestone: pending.milestone?.id ?? pending.milestone,
          task: pending.task?.id,
          guidance: 'Match scope and owner before following next. Preserve all existing gates. Do not resume unrelated work.'
        };
      }
    }
    output(result); return;
  }
  if (command === 'skill' && action === 'list') { output(catalog()); return; }
  if (command === 'roadmap' && action === 'template') { output(roadmapTemplate()); return; }
  if (command === 'research' && action === 'template') { output(researchTemplate()); return; }
  if (command === 'runtime' && action === 'template') { output(runtimeTemplate); return; }
  if (command === 'new' || command === 'import') {
    const target = path.resolve(required(o.path, '--path'));
    required(o.goal, '--goal');
    if (command === 'new') {
      required(o.name, '--name');
      if (fs.existsSync(target)) throw new Error('New project path already exists. Use import to preserve and adopt an existing project.');
      fs.mkdirSync(target, { recursive: true });
    } else if (!fs.statSync(target).isDirectory()) throw new Error('Import path must be an existing directory.');
    output(initialize(rootPath(target), { name: o.name || path.basename(target), goal: o.goal, mode: command === 'new' ? 'new' : 'existing', cliPath: fileURLToPath(import.meta.url) }));
    return;
  }
  const root = rootPath(o.project || o.path || '.');
  const source = () => JSON.parse(fs.readFileSync(o.source === '-' ? 0 : path.resolve(required(o.source, '--source')), 'utf8').replace(/^\uFEFF/, ''));
  if (command === 'ideas' && action === 'brief') { output(ideaBrief(o.query, o.category, o.lenses)); return; }
  if (command === 'ideas' && action === 'evaluate') { output(evaluateIdeas(source())); return; }
  if (command === 'prototype' && action === 'build') { output(buildPrototype(root, source(), required(o.out, '--out'))); return; }
  if (command === 'systems') {
    if (action === 'categories') output(categories());
    else if (action === 'search') {
      if (!o.query && !o.category) throw new Error('Provide --query or --category.');
      output(searchSystems(o.query, o.category));
    } else if (action === 'discover') output(discoverSystems(readState(root), required(o.category, '--category')));
    else if (action === 'draft') output(draftSystem(root, required(o.file, '--file'), required(o.category, '--category'), o.task));
    else if (action === 'save') output(saveSystem(root, source(), required(o.actor, '--actor')));
    else throw new Error('Unknown systems action.');
    return;
  }
  if (command === 'models' && ['list', 'recommend'].includes(action)) {
    const filename = path.join(root, '.flow/models.json');
    const modelCatalog = readCatalog(fs.existsSync(filename) ? filename : undefined);
    output(action === 'list' ? modelCatalog : recommend(modelCatalog, o.host || 'codex', o.complexity || 'standard')); return;
  }
  if (command === 'analyze' && !fs.existsSync(path.join(root, '.flow/state.json'))) { output(analyze(root)); return; }
  if (command === 'status') { output(readState(root)); return; }
  if (command === 'next') { output(next(readState(root), root)); return; }
  if (command === 'runtime' && action === 'capabilities') {
    const state = readState(root);
    const { stacks, testFiles, checks, at } = state.assessment;
    output({ registered: activeChecks(state), inventory: { at, stacks, testFiles, candidates: checks }, guidance: 'Review candidates before registering them. Confirm device, service and browser access in the host.' }); return;
  }
  if ((command === 'stop' && !action) || (command === 'runtime' && action === 'show')) {
    const state = readState(root), milestone = active(state);
    if (!milestone && command === 'stop') { output({ action: 'idle', reason: 'No active milestone. Wait for explicitly requested work.' }); return; }
    if (!milestone) throw new Error('No active milestone.');
    const { stopping, blockers, runtime, checks, revision, fingerprint } = gate(state, root, milestone);
    output(command === 'stop'
      ? { ...stopping, milestone: milestone.id, blockers, quality: runtime.quality }
      : { ...runtime, milestone: milestone.id, revision, fingerprint, checks, stopping });
    return;
  }
  if (command === 'research' && ['show', 'status'].includes(action)) {
    const state = readState(root); output(action === 'show' ? state.modelResearch || null : researchStatus(state)); return;
  }
  if (command === 'routing' && action === 'show') { output(routing(readState(root))); return; }
  if (command === 'roadmap' && action === 'show') { output(readState(root).roadmap || null); return; }
  if (command === 'plan' && ['show', 'template'].includes(action)) {
    const milestone = get(readState(root).milestones, required(o.milestone, '--milestone'));
    output(action === 'show' ? milestone.plan || null : planTemplate(milestone)); return;
  }
  if (command === 'gate' && action === 'show') {
    const state = readState(root), milestone = o.id ? get(state.milestones, o.id) : active(state);
    if (!milestone) throw new Error('No active milestone.');
    output(gate(state, root, milestone)); return;
  }
  const result = await transaction(root, async state => {
    const need = key => required(o[key], `--${key}`);
    if (command === 'project' && action === 'relocate') return relocateProject(state, root, o);
    if (command === 'research') {
      if (!['set', 'apply', 'require'].includes(action)) throw new Error('Unknown research action.');
      if (state.milestones.some(m => detailed(m) && m.tasks.some(t => t.status === 'in-progress'))) throw new Error('Pause detailed execution before changing model research.');
      let result;
      if (action === 'set') result = saveResearch(state, source(), need('actor'));
      if (action === 'apply') result = applyResearch(state, need('reason'));
      if (action === 'require') {
        const reason = need('reason'); state.researchRequired = true; event(state, 'advisor', 'research.required', { reason }); result = researchStatus(state);
      }
      invalidate(state); return result;
    }
    if (command === 'routing' && action === 'set') {
      const reason = need('reason');
      if (state.milestones.some(m => detailed(m) && m.tasks.some(t => t.status === 'in-progress'))) throw new Error('Pause detailed execution before changing routing.');
      state.routing = validateRouting(source()); state.researchAppliedRevision = null; invalidate(state); event(state, 'advisor', 'routing.updated', { reason, routing: state.routing }); return state.routing;
    }
    if (command === 'roadmap' && action === 'set') {
      const record = publishRoadmap(state, source(), o); invalidate(state); return record;
    }
    if (command === 'plan' && action === 'set') {
      const record = publishPlan(state, root, get(state.milestones, need('milestone')), source(), o); invalidate(state); return record;
    }
    if (command === 'connect') {
      const files = connect(root, need('host')); invalidate(state); event(state, 'advisor', 'host.connected', { host: o.host, files }); return { files };
    }
    if (command === 'models' && action === 'update') {
      const modelCatalog = readCatalog(path.resolve(need('source')));
      atomicWrite(root, '.flow/models.json', JSON.stringify(modelCatalog, null, 2) + '\n');
      event(state, 'advisor', 'models.updated', { verifiedAt: modelCatalog.verifiedAt }); return modelCatalog;
    }
    if (command === 'analyze') return refreshAssessment(state, root);
    if (command === 'verify') return verify(state, root);
    if (command === 'runtime' || command === 'stop') {
      const milestone = active(state);
      if (!milestone) throw new Error('No active milestone.');
      if (command === 'stop' && action === 'suggest') return suggest(state, root, milestone, o);
      if (command === 'runtime' && action === 'transfer') {
        const target = get(state.milestones, need('to')), actor = need('actor'), reason = need('reason');
        const plan = milestone.runtime, key = need('id');
        const scenario = plan?.scenarios.find(s => s.id === key);
        if (!scenario || scenario.checkId || plan.rounds.length || milestone.review ||
            milestone.tasks.some(t => t.status === 'in-progress')) {
          throw new Error('Only unobserved manual cases can transfer before review and between tasks.');
        }
        const parents = new Set(target.dependsOn);
        for (const id of parents) get(state.milestones, id).dependsOn.forEach(p => parents.add(p));
        if (target.status !== 'planned' || !parents.has(milestone.id)) throw new Error('Choose a planned dependent milestone.');
        const remaining = plan.scenarios.filter(s => s !== scenario);
        const required = ['primary', 'edge', 'recovery'].slice(0, Math.max(1, plan.level - 1));
        if (required.some(kind => !remaining.some(s => s.case === kind))) throw new Error('Keep all required case types in the original plan.');
        const input = source();
        if (!Array.isArray(input.scenarios)) throw new Error('Supply the destination scenarios.');
        input.scenarios.push(scenario);
        const contract = setRuntime(state, target, input, actor, sourceFingerprint(state, root));
        plan.scenarios = remaining;
        invalidate(state);
        event(state, actor, 'runtime.transferred', { from: milestone.id, to: target.id, scenario, reason });
        return contract;
      }
      if (command === 'runtime' && action === 'set') {
        const contract = setRuntime(state, milestone, source(), need('actor'), sourceFingerprint(state, root));
        invalidate(state);
        return contract;
      }
      if (command === 'runtime' && action === 'record') return recordRuntime(state, root, milestone, source(), need('actor'), gate(state, root, milestone, false));
      throw new Error('Unknown runtime or stopping action. See --help.');
    }
    if (command === 'requirement' && action === 'add') {
      const item = { id: id('R'), title: need('title'), acceptance: need('acceptance') };
      state.requirements.push(item); invalidate(state); event(state, 'advisor', 'requirement.added', item); return item;
    }
    if (command === 'milestone') {
      if (action === 'add') {
        const deps = o.depends ? [...new Set(o.depends.split(','))] : [];
        const planningMode = o.mode || 'detailed';
        if (!['detailed', 'lightweight'].includes(planningMode)) throw new Error('Mode must be detailed or lightweight.');
        deps.forEach(dep => get(state.milestones, dep));
        const item = { id: id('M'), title: need('title'), dependsOn: deps, status: 'planned', tasks: [], review: null, waiver: null };
        item.planningMode = planningMode;
        if (o.before !== undefined) {
          const target = get(state.milestones, need('before'));
          if (target.status !== 'planned') throw new Error('Can only insert before a planned milestone.');
          const pending = new Set(deps);
          for (const dep of pending) {
            if (dep === target.id) throw new Error('Milestone dependency cycle.');
            get(state.milestones, dep).dependsOn.forEach(parent => pending.add(parent));
          }
          target.dependsOn.push(item.id);
          state.milestones.splice(state.milestones.indexOf(target), 0, item);
          event(state, 'planner', 'milestone.prerequisite-added', { id: target.id, prerequisite: item.id });
        } else state.milestones.push(item);
        event(state, 'planner', 'milestone.added', item); return item;
      }
      const item = get(state.milestones, need('id'));
      if (action === 'mode') {
        const mode = need('mode'), reason = need('reason');
        if (!['detailed', 'lightweight'].includes(mode)) throw new Error('Mode must be detailed or lightweight.');
        if (item.status === 'completed' || item.tasks.some(t => t.status !== 'todo')) throw new Error('Mode can only change before task execution.');
        item.planningMode = mode; invalidate(state); event(state, 'planner', 'milestone.mode-set', { id: item.id, mode, reason });
      } else if (action === 'defer') {
        const reason = need('reason');
        if (item.status !== 'active') throw new Error('Only the active milestone can be deferred.');
        if (item.tasks.some(t => t.status === 'in-progress')) throw new Error('Block or hand off in-progress tasks before deferring.');
        item.status = 'deferred';
        item.deferrals ||= [];
        item.deferrals.push({ reason, at: now() });
        invalidate(state); item.review = null;
        event(state, 'planner', 'milestone.deferred', { id: item.id, reason });
        return item;
      } else if (action === 'resume') {
        const reason = need('reason');
        if (active(state)) throw new Error('Defer or complete the active milestone first.');
        if (item.status !== 'deferred') throw new Error('Only a deferred milestone can resume.');
        if (item.dependsOn.some(dep => get(state.milestones, dep).status !== 'completed')) throw new Error('Milestone dependencies are incomplete.');
        item.status = 'active'; invalidate(state); item.review = null;
        item.deferrals.at(-1).resumedAt = now();
        item.deferrals.at(-1).resumeReason = reason;
        event(state, 'planner', 'milestone.resumed', { id: item.id, reason });
        return item;
      } else if (action === 'start') {
        if (active(state)) throw new Error('Complete the active milestone first.');
        if (item.status !== 'planned') throw new Error('Only a planned milestone can be started.');
        if (item.dependsOn.some(dep => get(state.milestones, dep).status !== 'completed')) throw new Error('Milestone dependencies are incomplete.');
        item.status = 'active'; invalidate(state);
      } else if (action === 'complete') {
        const result = gate(state, root, item);
        if (!result.ready) throw new Error(result.blockers.join('\n'));
        item.status = 'completed'; item.completedAt = now();
      } else throw new Error('Unknown milestone action.');
      event(state, 'planner', `milestone.${action}`, { id: item.id }); return item;
    }
    if (command === 'task') {
      if (action === 'add') {
        const milestone = get(state.milestones, need('milestone'));
        if (milestone.status === 'completed') throw new Error('Completed milestones are immutable. Add a new milestone.');
        if (milestone.runtime) throw new Error('Runtime scope is fixed. Reopen affected tasks for required repairs. Use stop suggest for optional work.');
        get(state.requirements, need('requirement'));
        if (!roles.includes(o.role)) throw new Error(`Choose a role: ${roles.join(', ')}`);
        const item = { id: id('T'), title: need('title'), role: o.role, requirement: o.requirement, status: 'todo', owner: null, evidence: null, blockedReason: null };
        if (o.category) {
          if (!o.category.split(',').every(name => Object.hasOwn(categories(), name.trim()))) throw new Error('Unknown system category.');
          item.category = o.category;
        }
        milestone.tasks.push(item); invalidate(state); event(state, 'planner', 'task.added', item); return item;
      }
      const milestone = active(state);
      if (!milestone) throw new Error('No active milestone.');
      const task = get(milestone.tasks, need('id'));
      if (action === 'start') {
        if (!['todo', 'in-progress'].includes(task.status)) throw new Error('Only an unblocked unfinished task can start.');
        startExecution(state, milestone, task, o);
        task.reuse = recordReuse(state, task, o);
        if (o.category) task.category = o.category;
        event(state, need('actor'), 'task.reuse-checked', { id: task.id, ...task.reuse });
        task.owner = need('actor'); task.status = 'in-progress';
      } else if (action === 'done') {
        if (task.status !== 'in-progress') throw new Error('Start the task before completing it.');
        if (task.owner !== need('actor')) throw new Error('Completion actor must match task owner.');
        if (detailed(milestone)) {
          const blockers = planBlockers(state, milestone);
          if (blockers.length || !dependenciesDone(milestone, task) || task.execution?.planRevision !== milestone.plan?.revision) throw new Error('Plan, dependencies, or execution attribution changed. Resolve planning blockers before completion.');
        }
        task.evidence = need('evidence'); task.status = 'done';
      } else if (action === 'block') {
        if (!['todo', 'in-progress'].includes(task.status)) throw new Error('Only unfinished tasks can be blocked.');
        task.blockedReason = need('reason'); task.status = 'blocked';
      } else if (action === 'unblock') {
        if (task.status !== 'blocked') throw new Error('Task is not blocked.');
        if (task.escalation?.status === 'open') throw new Error('A planner must resolve this escalation by publishing a revised plan.');
        task.blockedReason = null; task.status = 'todo';
      } else if (action === 'reopen') {
        if (task.status !== 'done') throw new Error('Only a done task in the active milestone can be reopened.');
        const reason = need('reason');
        event(state, 'planner', 'task.rework-requested', { id: task.id, reason, previousEvidence: task.evidence });
        task.status = 'todo'; task.evidence = null; task.owner = null;
        task.execution = null;
        delete task.reuse;
        const affected = new Set([task.id]);
        let changed = true;
        while (changed) {
          changed = false;
          for (const dependent of milestone.tasks) if (!affected.has(dependent.id) && dependent.spec?.dependsOn.some(id => affected.has(id))) { affected.add(dependent.id); changed = true; }
        }
        for (const dependent of milestone.tasks.filter(t => t.id !== task.id && affected.has(t.id))) {
          event(state, 'planner', 'task.dependency-reopened', { id: dependent.id, previousEvidence: dependent.evidence, reason });
          dependent.evidence = null; dependent.execution = null; dependent.owner = null;
          delete dependent.reuse;
          dependent.status = dependent.escalation?.status === 'open' ? 'blocked' : 'todo';
          if (dependent.status === 'todo') dependent.blockedReason = null;
        }
      } else if (action === 'escalate') {
        escalate(state, milestone, task, o);
      } else throw new Error('Unknown task action.');
      invalidate(state); event(state, o.actor || 'planner', `task.${action}`, { id: task.id, evidence: task.evidence, reason: task.blockedReason, execution: task.execution || null }); return task;
    }
    if (command === 'verification' && action === 'configure') {
      const excludePaths = verificationExclusions(root, JSON.parse(need('exclude')), activeChecks(state));
      state.verification = { excludePaths, reason: need('reason'), at: now() };
      invalidate(state); event(state, 'testing', 'verification.configured', state.verification); return state.verification;
    }
    if (command === 'check') {
      if (action === 'timeout') {
        const check = get(state.checks, need('id'));
        const seconds = Number(need('timeout'));
        if (check.status === 'retired' || !Number.isSafeInteger(seconds) || seconds < 1 || seconds > 1800) throw new Error('Choose an active check and an integer timeout between 1 and 1800 seconds.');
        const previousMs = check.timeoutMs;
        const reason = need('reason');
        check.timeoutMs = seconds * 1000;
        invalidate(state);
        event(state, 'testing', 'check.timeout-changed', { id: check.id, previousMs, timeoutMs: check.timeoutMs, reason });
        return check;
      }
      if (['remove', 'retire'].includes(action) && state.milestones.some(m => m.status !== 'completed' && m.runtime?.scenarios.some(s => s.checkId === o.id))) {
        throw new Error('A pending runtime scenario requires this check.');
      }
      if (action === 'retire') {
        const check = get(state.checks, need('id')), replacement = get(state.checks, need('replacement'));
        if (check.status === 'retired' || check.id === replacement.id || replacement.status === 'retired') throw new Error('Retirement requires a distinct active replacement.');
        if (state.checks.some(c => c.replacement === check.id)) throw new Error('A historical replacement cannot itself be retired.');
        check.status = 'retired'; check.replacement = replacement.id; check.retiredReason = need('reason'); check.retiredAt = now();
        invalidate(state); event(state, 'testing', 'check.retired', check); return check;
      }
      if (action === 'remove') {
        const check = get(state.checks, need('id'));
        if (check.status === 'retired' || state.checks.some(c => c.replacement === check.id)) throw new Error('Preserve retired checks and their replacement history.');
        state.checks = state.checks.filter(c => c.id !== check.id); invalidate(state); event(state, 'testing', 'check.removed', check); return check;
      }
      if (action !== 'add') throw new Error('Unknown check action.');
      const cmd = JSON.parse(need('command'));
      if (!Array.isArray(cmd) || !cmd.length || cmd.some(c => typeof c !== 'string') || !cmd[0].trim()) throw new Error('--command must be a JSON array of program and arguments.');
      const cwd = o.cwd || '.';
      if (path.isAbsolute(cwd) || cwd.split(/[\\/]/).includes('..')) throw new Error('--cwd must be a project-relative directory without ..');
      const resolved = fs.realpathSync(path.resolve(root, cwd));
      const relative = path.relative(root, resolved);
      if (relative.startsWith('..') || path.isAbsolute(relative) || !fs.statSync(resolved).isDirectory()) throw new Error('--cwd must remain inside the project.');
      const timeoutMs = Number(o.timeout || 60) * 1000;
      if (!Number.isFinite(timeoutMs) || timeoutMs < 1000 || timeoutMs > 600000) throw new Error('Timeout must be between 1 and 600 seconds.');
      const item = { id: id('C'), name: need('name'), command: cmd, cwd, timeoutMs };
      verificationExclusions(root, state.verification?.excludePaths || [], [item]);
      state.checks.push(item); invalidate(state); event(state, 'testing', 'check.added', item); return item;
    }
    if (command === 'gate') {
      const milestone = active(state);
      if (!milestone) throw new Error('No active milestone.');
      if (action === 'waive') {
        if (state.checks.length) throw new Error('A no-check waiver cannot bypass registered checks.');
        milestone.waiver = need('reason'); invalidate(state); event(state, 'supervisor', 'gate.waived', milestone.waiver); return milestone;
      }
      if (action !== 'review') throw new Error('Unknown gate action.');
      const reviewer = need('reviewer'), verdict = need('verdict'), notes = need('notes');
      if (!['approve', 'changes-requested'].includes(verdict)) throw new Error('Verdict must be approve or changes-requested.');
      if (milestone.tasks.some(t => t.owner?.toLowerCase() === reviewer.toLowerCase())) throw new Error('Reviewer identity must differ from task owners.');
      const result = gate(state, root, milestone, false);
      if (verdict === 'approve' && !result.ready) throw new Error(result.blockers.join('\n'));
      milestone.review = { reviewer, verdict, notes, at: now(), fingerprint: result.fingerprint, revision: state.workRevision };
      if (detailed(milestone)) milestone.review.model = attribution(state, 'reviewer', o);
      event(state, reviewer, 'gate.reviewed', milestone.review); return milestone.review;
    }
    if (command === 'decision' && action === 'add') {
      const item = { id: id('D'), title: need('title'), reason: need('reason'), alternatives: need('alternatives'), impact: need('impact'), at: now() };
      state.decisions.push(item); invalidate(state); event(state, 'advisor', 'decision.added', item); return item;
    }
    if (command === 'risk') {
      if (action === 'add') {
        if (!['low', 'medium', 'high'].includes(o.severity)) throw new Error('Severity must be low, medium, or high.');
        const item = { id: id('RISK'), title: need('title'), severity: o.severity, mitigation: need('mitigation'), status: 'open' };
        state.risks.push(item); invalidate(state); event(state, 'risk', 'risk.added', item); return item;
      }
      if (!['resolve', 'accept'].includes(action)) throw new Error('Unknown risk action.');
      const item = get(state.risks, need('id')); item.resolution = need('reason'); item.status = action === 'resolve' ? 'resolved' : 'accepted';
      invalidate(state); event(state, 'risk', `risk.${action}`, item); return item;
    }
    if (command === 'skill' && action === 'add') {
      const name = need('name');
      const skillPath = installSkill(root, name, o.source);
      const item = { name, path: skillPath, installedAt: now() };
      state.skills.push(item); invalidate(state); event(state, 'advisor', 'skill.added', item); return item;
    }
    if (command === 'skill' && action === 'sync') {
      if (o.host !== 'claude') throw new Error('Skill sync supports --host claude; Codex and local agents use .agents/skills.');
      const selected = o.name ? state.skills.filter(s => s.name === o.name) : state.skills;
      if (o.name && !selected.length) throw new Error('That skill is not installed.');
      const files = syncClaudeSkills(root, selected); invalidate(state); event(state, 'advisor', 'skills.synced', { host: o.host, files }); return { files };
    }
    throw new Error('Unknown command. See --help.');
  });
  output(result);
  if (command === 'verify' && result.some(r => r.status !== 'passed')) process.exitCode = 1;
}

main().catch(error => { process.stderr.write(`Flow: ${error.message}\n`); process.exitCode = 1; });
