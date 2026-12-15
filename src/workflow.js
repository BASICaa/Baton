import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { analyze, report } from './analyze.js';
import { atomicWrite, event, id, now, readState, safePath } from './store.js';
import { defaultRouting, dependenciesDone, detailed, executionModel, planBlockers, routing } from './planning.js';
import { researchStatus } from './research.js';
import { activeChecks, checkResults, sourceFingerprint } from './verification.js';
import { checkRuntimeOutput, runtimeResults } from './runtime.js';
import { stoppingDecision } from './stopping.js';
import { requestGuide } from './requests.js';
import { taskSystems } from './systems.js';

export const roles = ['advisor', 'planner', 'architecture', 'code', 'ux', 'motion', 'testing', 'documentation', 'research', 'risk', 'release'];
export function required(value, label) {
  if (typeof value !== 'string' || !value.trim()) throw new Error(`${label} is required.`);
  return value.trim();
}
export function get(items, key) {
  const item = items.find(i => i.id === key);
  if (!item) throw new Error(`Unknown ID: ${key}`);
  return item;
}
export function active(state) { return state.milestones.find(m => m.status === 'active'); }
export function invalidate(state) {
  state.workRevision += 1;
  const milestone = active(state);
  if (milestone) milestone.review = null;
}
export function initialize(root, { name, goal, mode, cliPath }) {
  const stateFile = safePath(root, '.flow/state.json');
  if (fs.existsSync(stateFile)) throw new Error('This project already has a harness. Use analyze or next.');
  if (fs.existsSync(safePath(root, '.flow'))) throw new Error('An existing .flow directory was found; preserve it and choose a clean harness location.');
  const assessment = analyze(root);
  const state = { schemaVersion: 1, name: required(name, 'Name'), goal: required(goal, 'Goal'), mode, createdAt: now(), updatedAt: now(), workRevision: 0, assessment, requirements: [], milestones: [], checks: [], runs: [], decisions: [], risks: [], skills: [], activity: [] };
  const req = { id: id('R'), title: 'Establish the project baseline', acceptance: mode === 'existing' ? 'Document what works, inspect relevant existing validation, and identify the next requested change without replacing working code.' : 'Clarify the first usable outcome, stack constraints, and an observable acceptance criterion.' };
  state.routing = structuredClone(defaultRouting);
  state.researchRequired = true;
  state.requirements.push(req);
  const mid = id('M');
  state.milestones.push({ id: mid, title: mode === 'existing' ? 'Verify current state and plan the next increment' : 'Define the first usable increment', status: 'active', dependsOn: [], review: null, waiver: null, tasks: [
    { id: id('T'), title: mode === 'existing' ? 'Inspect current behavior and record baseline evidence' : 'Translate the goal into product requirements and constraints', role: 'advisor', requirement: req.id, status: 'todo', owner: null, evidence: null, blockedReason: null },
    { id: id('T'), title: 'Plan the next implementation milestone and relevant validation', role: 'planner', requirement: req.id, status: 'todo', owner: null, evidence: null, blockedReason: null }
  ] });
  event(state, 'advisor', 'project.onboarded', { mode, stage: assessment.stage });
  state.milestones[0].planningMode = 'lightweight';
  // Reserve the harness directory exclusively so simultaneous imports cannot overwrite each other.
  fs.mkdirSync(safePath(root, '.flow'));
  atomicWrite(root, '.flow/assessment.md', report(assessment));
  atomicWrite(root, '.flow/AGENTS.md', `# Flow project harness

Project: ${state.name}

Goal: ${state.goal}

${requestGuide}

Read existing repository instructions first. Durable state is in .flow/state.json. The assessment is heuristic, not certification.

CLI (Node.js 22+):

    node "${cliPath}" next --project "${root}"

Use --help for commands. For mixed or consequential changes, preview handling with route GOAL and the relevant flags before calling next. Interpret the request in the host and pass only task facts. Use next for matching project work and at handoff. Follow the saved contract, ownership and gates. Use the CLI for state changes. Flow does not call an AI provider or execute tasks autonomously.

Use plan template for each detailed milestone. Write one observable outcome per task, verified entry points, edit paths, concrete acceptance cases, and exact validation with expected results. Record dependencies and the reason for the executor choice. Set executionEffort when the task needs a specific effort supported by its route. For authorized work, execute only the matching task selected by next. At handoff record the changed files and actual check results. See docs/planning-handoff.md in the Flow repository.

Project skills are in .agents/skills when installed. Do not automatically overwrite existing instructions or install skills without a task reason. Root AGENTS.md is intentionally preserved; reference this file from it if useful.

## Design, cleanup and workflow maintenance

Use the matching project skill for the current task. Use \`design-color-palettes\` for theme colors and actual foreground/background pairs, \`design-project-systems\` for UI or software architecture, \`keep-projects-lean\` for cleanup decisions, and \`update-agent-workflows\` for changes to the workflow itself. Read the local \`.agents/skills/<name>/SKILL.md\` when installed. Otherwise read \`templates/skills/<name>/SKILL.md\` in the Flow toolkit that owns the CLI above. Record evidence in the active task. Install a portable copy through Flow's existing skill command when the project needs one.
`);
  atomicWrite(root, '.flow/state.json', JSON.stringify(state, null, 2) + '\n');
  return state;
}
export function next(state, root) {
  if (state.milestones.length && state.milestones.every(m => m.status === 'completed')) {
    return { action: 'idle', message: 'All planned work is complete. Wait for a new request.' };
  }
  const research = researchStatus(state);
  if (research.required && research.status !== 'current') return { action: 'research-models', research, message: 'Inspect project constraints, research current model evidence, then record and apply the project recommendation. No host model is switched automatically.' };
  const milestone = active(state);
  if (!milestone) {
    const ready = state.milestones.filter(m => m.status === 'planned' && m.dependsOn.every(dep => get(state.milestones, dep).status === 'completed'));
    const deferred = state.milestones.filter(m => m.status === 'deferred').map(m => ({ id: m.id, title: m.title, reason: m.deferrals?.at(-1)?.reason }));
    return { action: ready.length ? 'start-milestone' : deferred.length ? 'resume-milestone' : 'plan-milestone', model: routing(state).planner, ready: ready.map(m => ({ id: m.id, title: m.title })), deferred, message: ready.length ? 'Start a ready milestone explicitly; deferred work remains preserved.' : deferred.length ? 'Resume deferred work explicitly with milestone resume, or plan another requested outcome.' : 'No active or ready milestone. Plan the next requested outcome.' };
  }
  const blockers = planBlockers(state, milestone);
  if (blockers.length) return { action: state.roadmap ? 'plan-milestone' : 'plan-project', milestone: milestone.id, blockers, model: routing(state).planner, escalations: milestone.tasks.filter(t => t.escalation?.status === 'open').map(t => ({ taskId: t.id, ...t.escalation })) };
  if (milestone.review?.verdict === 'changes-requested') return { action: 'address-review', milestone: milestone.id, model: routing(state).planner, notes: milestone.review.notes, message: 'Reopen affected tasks and revise the plan where needed before resuming execution.' };
  const task = milestone.tasks.find(t => t.status === 'in-progress') || milestone.tasks.find(t => t.status === 'todo' && dependenciesDone(milestone, t));
  if (task) return {
    action: task.status === 'in-progress' ? 'resume-task' : 'start-task',
    milestone: { id: milestone.id, title: milestone.title }, task, requirement: get(state.requirements, task.requirement),
    reuse: taskSystems(state, task),
    ...(milestone.runtime ? { scenarios: milestone.runtime.scenarios, quality: milestone.runtime.quality } : {}),
    ...(detailed(milestone) ? { model: executionModel(state, task), planRevision: milestone.plan.revision,
      handoff: { objective: milestone.plan.objective, approach: milestone.plan.approach, contract: task.spec, implementationHandoff: task.implementationHandoff || null } } : {})
  };
  const blocked = milestone.tasks.filter(t => t.status === 'blocked');
  if (blocked.length) return { action: 'resolve-blockers', milestone: milestone.id, blocked, model: routing(state).reviewer, message: 'Resolve recorded blockers before review.' };
  const { stopping } = gate(state, root, milestone);
  const action = stopping.action === 'review' ? 'review-milestone' : stopping.action === 'move-on' ? 'complete-milestone' : stopping.action;
  return { action, milestone: milestone.id, stopping, message: stopping.reason, ...(action === 'review-milestone' ? { model: routing(state).reviewer } : {}) };
}
export function gate(state, root, milestone, includeReview = true) {
  const blockers = planBlockers(state, milestone);
  if (milestone.status !== 'active') blockers.push('Milestone is not active.');
  if (state.risks.some(r => r.status === 'open' && r.severity === 'high')) blockers.push('Resolve or explicitly accept open high risks.');
  const fingerprint = sourceFingerprint(state, root);
  if (!activeChecks(state).length && !milestone.waiver) blockers.push('Register executable checks or explain a no-check waiver for this milestone.');
  const pending = !blockers.length && milestone.tasks.some(t => ['todo', 'in-progress'].includes(t.status));
  if (!milestone.tasks.length || milestone.tasks.some(t => t.status !== 'done')) blockers.push('Every task must be done with evidence.');
  const prerequisites = [...blockers];
  const checks = checkResults(state, root, milestone, fingerprint);
  const runtime = runtimeResults(state, root, milestone, fingerprint, checks);
  const approved = milestone.review?.verdict === 'approve' && milestone.review.fingerprint === fingerprint && milestone.review.revision === state.workRevision;
  const stopping = stoppingDecision({ blockers, checks, ...runtime, approved, pending,
    changesRequested: milestone.review?.verdict === 'changes-requested' });
  for (const check of checks) if (check.status !== 'passed') blockers.push(`Missing, failed, or stale check: ${check.name}`);
  for (const s of runtime.scenarios) if (s.status !== 'passed') blockers.push(`Runtime scenario ${s.id}: ${s.status}`);
  if (runtime.quality && runtime.quality.status !== 'met') blockers.push(`Quality target ${runtime.quality.target}: ${runtime.quality.status}`);
  if (includeReview && !approved) blockers.push('An approving review of the current work is required.');
  const suggestion = milestone.suggestion;
  if (['review', 'move-on'].includes(stopping.action) && suggestion?.fingerprint === fingerprint &&
      suggestion.revision === state.workRevision && suggestion.round === runtime.round &&
      checks.every((c, i) => c.runId === suggestion.runs[i])) stopping.optional = suggestion;
  return { ready: blockers.length === 0, blockers, prerequisites, fingerprint, revision: state.workRevision, checks, runtime, stopping };
}

export function suggest(state, root, milestone, options) {
  const { stopping, fingerprint, revision, checks, runtime } = gate(state, root, milestone);
  if (!['review', 'move-on'].includes(stopping.action)) throw new Error('Resolve required work before suggesting optional improvements.');
  const suggestion = {
    title: required(options.title, '--title'), reason: required(options.reason, '--reason'),
    effort: required(options.effort, '--effort'), actor: required(options.actor, '--actor'),
    at: now(), fingerprint, revision, round: runtime.round, runs: checks.map(c => c.runId)
  };
  if (options.estimate !== undefined) {
    const from = runtime.quality?.assessment?.score;
    const to = Number(options.estimate);
    if (from === undefined || !Number.isFinite(to) || to <= from || to > 100) throw new Error('An estimated improvement must exceed the measured score and be at most 100.');
    suggestion.estimate = { from, to, metric: runtime.quality.metric, projected: true };
  }
  milestone.suggestion = suggestion;
  event(state, suggestion.actor, 'improvement.suggested', { milestone: milestone.id, suggestion });
  return suggestion;
}
export async function verify(state, root) {
  const milestone = active(state);
  if (!milestone) throw new Error('Start a milestone before verification.');
  if (!activeChecks(state).length) throw new Error('No active registered checks. Inspect candidate commands and add a check.');
  const fingerprint = sourceFingerprint(state, root);
  const results = [];
  for (const check of activeChecks(state)) {
    const runId = id('RUN');
    const logPath = `.flow/runs/${runId}.log`;
    const target = safePath(root, logPath);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    const logFd = fs.openSync(target, 'wx');
    const startedAt = now();
    let result;
    try {
      result = await new Promise(resolve => {
        let child, timer, timedOut = false;
        const launchError = error => {
          clearTimeout(timer);
          resolve({ status: ['ENOENT', 'EACCES', 'EPERM'].includes(error.code) ? 'blocked' : 'failed', error: error.message });
        };
        try { child = spawn(check.command[0], check.command.slice(1), { cwd: check.cwd === '.' ? root : safePath(root, check.cwd), shell: false, windowsHide: true, stdio: ['ignore', logFd, logFd] }); }
        catch (error) { launchError(error); return; }
        // On a failed spawn there may be no exit event to clear a built-in timeout.
        child.once('spawn', () => {
          timer = setTimeout(() => { timedOut = true; child.kill(); }, check.timeoutMs);
        });
        child.once('error', launchError);
        child.once('close', (code, signal) => {
          clearTimeout(timer);
          resolve({ status: code === 0 && !timedOut ? 'passed' : 'failed', exitCode: code, signal, ...(timedOut ? { error: 'Check timed out.' } : {}) });
        });
      });
    } finally { fs.closeSync(logFd); }
    const run = { id: runId, checkId: check.id, milestone: milestone.id, revision: state.workRevision, startedAt, endedAt: now(), fingerprint, logPath, ...result };
    checkRuntimeOutput(root, milestone, run);
    state.runs.push(run);
    results.push(run);
  }
  const changed = sourceFingerprint(state, root) !== fingerprint;
  if (changed) for (const run of results) { run.status = 'stale'; run.error = 'Project files changed during verification; inspect generated files and rerun.'; }
  if (milestone.review?.verdict === 'approve') milestone.review = null;
  event(state, 'testing', 'checks.executed', results.map(r => ({ id: r.id, status: r.status })));
  return results;
}
export function refreshAssessment(state, root) {
  state.assessment = analyze(root);
  atomicWrite(root, '.flow/assessment.md', report(state.assessment));
  event(state, 'advisor', 'project.analyzed', { stage: state.assessment.stage });
  return state.assessment;
}
