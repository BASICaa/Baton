import fs from 'node:fs';
import crypto from 'node:crypto';
import { event, now, safePath } from './store.js';
import { researchBlockers } from './research.js';

// User preferences, not a live model ranking or availability claim.
export const defaultRouting = {
  planner: { host: 'codex', model: 'gpt-6-astra', effort: 'high', allowedEfforts: ['medium', 'high'] },
  executor: { host: 'codex', model: 'gpt-6-luna', effort: 'medium', allowedEfforts: ['low', 'medium'] },
  strongExecutor: { host: 'codex', model: 'gpt-6-sol', effort: 'medium', allowedEfforts: ['medium', 'high'] },
  reviewer: { host: 'codex', model: 'gpt-6-astra', effort: 'medium', allowedEfforts: ['medium', 'high'] }
};
function text(value, label) {
  if (typeof value !== 'string' || !value.trim()) throw new Error(`${label} must be nonempty text.`);
  return value.trim();
}
function strings(value, label, empty = false) {
  if (!Array.isArray(value) || (!empty && !value.length)) throw new Error(`${label} must be ${empty ? 'an' : 'a nonempty'} array.`);
  return value.map(v => text(v, label));
}
export const detailed = milestone => milestone.planningMode === 'detailed';
export const routing = state => state.routing ? { ...state.routing, strongExecutor: state.routing.strongExecutor || state.routing.executor } : structuredClone(defaultRouting);
export const executionTier = task => task.executionTierOverride || task.spec?.executionTier || 'budget';
export const executionPhase = task => executionTier(task) === 'strong' ? 'strongExecutor' : 'executor';
export function executionModel(state, task) {
  const model = routing(state)[executionPhase(task)];
  const effort = task.spec?.executionEffort;
  if (!effort) return model;
  if (!model.allowedEfforts.includes(effort)) {
    throw new Error(`Task ${task.id}: ${model.host}/${model.model} does not allow effort ${effort}.`);
  }
  return { ...model, effort, allowedEfforts: [effort] };
}
export function validateRouting(value) {
  const result = {};
  for (const phase of ['planner', 'executor', 'strongExecutor', 'reviewer']) {
    const p = value?.[phase] || (phase === 'strongExecutor' ? value?.executor : null);
    if (!p) throw new Error(`Missing ${phase} routing.`);
    result[phase] = { host: text(p.host, 'host'), model: text(p.model, 'model'), effort: text(p.effort, 'effort'), allowedEfforts: strings(p.allowedEfforts, 'allowedEfforts') };
    if (!p.allowedEfforts.includes(p.effort)) throw new Error(`${phase} preferred effort must be allowed.`);
  }
  return result;
}
export function attribution(state, phase, options, expected = routing(state)[phase]) {
  const actual = { actor: text(options.actor || options.reviewer, 'actor/reviewer'), host: text(options.host, '--host'), model: text(options.model, '--model'), effort: text(options.effort, '--effort'), at: now(), selfReported: true };
  const matches = actual.host === expected.host && actual.model === expected.model && expected.allowedEfforts.includes(actual.effort);
  if (!matches && !options['override-reason']) throw new Error(`Expected ${phase}: ${expected.host}/${expected.model} (${expected.allowedEfforts.join('|')}). Switch the host model or supply --override-reason for an intentional exception.`);
  return { ...actual, phase, expected: structuredClone(expected), overrideReason: matches ? null : text(options['override-reason'], '--override-reason') };
}
export function roadmapTemplate() { return { goals: [], architecture: '', constraints: [], milestones: [], risks: [] }; }
export function publishRoadmap(state, data, options) {
  const content = { goals: strings(data.goals, 'goals'), architecture: text(data.architecture, 'architecture'), constraints: strings(data.constraints, 'constraints'), milestones: strings(data.milestones, 'milestones'), risks: strings(data.risks, 'risks', true) };
  if (state.milestones.some(m => detailed(m) && m.tasks.some(t => t.status === 'in-progress'))) throw new Error('Pause detailed execution before changing the roadmap.');
  const record = { revision: (state.roadmap?.revision || 0) + 1, ...content, author: attribution(state, 'planner', options) };
  state.roadmap = record;
  event(state, record.author.actor, 'roadmap.published', record);
  return record;
}
export function planTemplate(milestone) {
  const existing = milestone.plan;
  return { objective: existing?.objective || '', approach: existing?.approach || '', inspectedFiles: existing?.inspectedFiles.map(f => f.path) || [], inspectionNotes: existing?.inspectionNotes || '', resolutions: {}, tasks: milestone.tasks.map(t => t.spec ? structuredClone(t.spec) : ({ taskId: t.id, executionTier: 'budget', modelReason: '', outcome: '', context: '', files: [], scope: [], nonGoals: [], decisions: [], acceptanceCriteria: [], edgeCases: [], validation: [{ checkId: '', expected: '' }], escalationConditions: [], dependsOn: [], executionEffort: null })) };
}
function specFor(state, root, data) {
  const spec = { taskId: text(data.taskId, 'taskId'), outcome: text(data.outcome, 'outcome'), context: text(data.context, 'context') };
  for (const field of ['files', 'scope', 'nonGoals', 'decisions', 'acceptanceCriteria', 'edgeCases', 'escalationConditions']) spec[field] = strings(data[field], field);
  for (const file of spec.files) safePath(root, file);
  spec.dependsOn = [...new Set(strings(data.dependsOn, 'dependsOn', true))];
  if (data.executionTier !== undefined || state.researchRequired) {
    if (!['budget', 'strong'].includes(data.executionTier)) throw new Error('executionTier must be budget or strong.');
    spec.executionTier = data.executionTier;
    spec.modelReason = text(data.modelReason, 'modelReason');
  }
  if (!Array.isArray(data.validation) || !data.validation.length) throw new Error('validation must contain a registered check or manual inspection with expected results.');
  spec.validation = data.validation.map(v => {
    const expected = text(v.expected, 'validation.expected');
    if (Boolean(v.checkId) === Boolean(v.manual)) throw new Error('Each validation entry needs exactly one checkId or manual instruction.');
    if (v.checkId) {
      if (!state.checks.some(c => c.id === v.checkId)) throw new Error(`Unknown validation check: ${v.checkId}`);
      return { checkId: v.checkId, expected };
    }
    return { manual: text(v.manual, 'validation.manual'), expected };
  });
  if (data.executionEffort != null) spec.executionEffort = text(data.executionEffort, 'executionEffort');
  return spec;
}
export function publishPlan(state, root, milestone, data, options) {
  if (!detailed(milestone)) throw new Error('Set milestone mode to detailed before publishing a plan.');
  if (milestone.status === 'completed') throw new Error('Completed milestones are immutable.');
  if (!state.roadmap) throw new Error('Publish the project roadmap first.');
  const researchIssues = researchBlockers(state);
  if (researchIssues.length) throw new Error(researchIssues.join('\n'));
  if (milestone.tasks.some(t => t.status === 'in-progress')) throw new Error('Pause or escalate in-progress tasks before replanning.');
  const author = attribution(state, 'planner', options);
  const objective = text(data.objective, 'objective'), approach = text(data.approach, 'approach');
  const inspectedFiles = strings(data.inspectedFiles, 'inspectedFiles', true).map(file => {
    const target = safePath(root, file);
    if (!fs.statSync(target).isFile()) throw new Error(`Inspection path is not a file: ${file}`);
    return { path: file, sha256: crypto.createHash('sha256').update(fs.readFileSync(target)).digest('hex') };
  });
  const inspectionNotes = text(data.inspectionNotes, 'inspectionNotes');
  if (!Array.isArray(data.tasks) || !data.tasks.length || data.tasks.length !== milestone.tasks.length) throw new Error('Plan must cover every milestone task exactly once.');
  const specs = data.tasks.map(t => specFor(state, root, t));
  const byId = new Map(specs.map(t => [t.taskId, t]));
  if (byId.size !== specs.length || milestone.tasks.some(t => !byId.has(t.id))) throw new Error('Plan task IDs must match the milestone without duplicates.');
  const visiting = new Set(), visited = new Set();
  function visit(key) {
    if (visiting.has(key)) throw new Error('Task dependency cycle detected.');
    if (visited.has(key)) return;
    const spec = byId.get(key);
    if (!spec) throw new Error(`Unknown task dependency: ${key}`);
    visiting.add(key); spec.dependsOn.forEach(visit); visiting.delete(key); visited.add(key);
  }
  specs.forEach(s => visit(s.taskId));
  const resolutions = {};
  for (const task of milestone.tasks) {
    if (task.status === 'done' && JSON.stringify(task.spec) !== JSON.stringify(byId.get(task.id))) throw new Error(`Reopen ${task.id} before changing its completed contract.`);
    if (task.status !== 'done') executionModel(state, { id: task.id, spec: byId.get(task.id) });
    if (task.escalation?.status === 'open') resolutions[task.id] = text(data.resolutions?.[task.id], `Resolution for ${task.id}`);
  }
  const record = { revision: (milestone.plan?.revision || 0) + 1, researchRevision: state.researchAppliedRevision || null, roadmapRevision: state.roadmap.revision, objective, approach, inspectedFiles, inspectionNotes, author, resolutions, tasks: specs };
  milestone.plan = record;
  for (const task of milestone.tasks) {
    task.spec = byId.get(task.id);
    if (task.status !== 'done') task.executionTierOverride = null;
    if (task.escalation?.status === 'open') {
      task.escalation = { ...task.escalation, status: 'resolved', resolution: resolutions[task.id], resolvedBy: author, resolvedInRevision: record.revision };
      task.status = 'todo'; task.blockedReason = null; task.owner = null; task.execution = null;
    }
  }
  event(state, author.actor, 'plan.published', record);
  return record;
}
export function planBlockers(state, milestone) {
  if (!detailed(milestone)) return [];
  const blockers = researchBlockers(state);
  if (!state.roadmap) blockers.push('Project roadmap is missing.');
  if (!milestone.plan) blockers.push('Detailed milestone plan is missing.');
  else {
    if (milestone.plan.roadmapRevision !== state.roadmap?.revision) blockers.push('Roadmap changed; revise the milestone plan.');
    if (state.researchRequired && milestone.plan.researchRevision !== state.researchAppliedRevision) blockers.push('Model research changed; revise task model assignments.');
    if (milestone.tasks.some(t => !t.spec || !milestone.plan.tasks.some(p => p.taskId === t.id))) blockers.push('Plan does not cover all tasks.');
  }
  for (const task of milestone.tasks) {
    if (state.researchRequired && task.spec && (!task.spec.executionTier || !task.spec.modelReason)) blockers.push(`Task needs a researched execution-tier assignment: ${task.id}`);
    if (task.escalation?.status === 'open') blockers.push(`Planner escalation: ${task.id}: ${task.escalation.reason}`);
    for (const v of task.spec?.validation || []) if (v.checkId && !state.checks.some(c => c.id === v.checkId)) blockers.push(`Plan references removed check: ${v.checkId}`);
    if (task.status !== 'done' && task.spec?.executionEffort) {
      try { executionModel(state, task); }
      catch (error) { blockers.push(error.message); }
    }
  }
  return [...new Set(blockers)];
}
export function dependenciesDone(milestone, task) { return (task.spec?.dependsOn || []).every(id => milestone.tasks.find(t => t.id === id)?.status === 'done'); }
export function startExecution(state, milestone, task, options) {
  if (!detailed(milestone)) return;
  const blockers = planBlockers(state, milestone);
  if (blockers.length) throw new Error(blockers.join('\n'));
  if (!dependenciesDone(milestone, task)) throw new Error('Task dependencies are incomplete.');
  task.execution = { ...attribution(state, executionPhase(task), options, executionModel(state, task)), tier: executionTier(task), planRevision: milestone.plan.revision };
}
export function escalate(state, milestone, task, options) {
  if (!detailed(milestone)) throw new Error('Planner escalation requires a detailed milestone.');
  if (!['todo', 'in-progress', 'blocked'].includes(task.status)) throw new Error('Only unfinished work can be escalated.');
  if (task.escalation?.status === 'open') throw new Error('Task already has an open escalation.');
  const actor = text(options.actor, '--actor');
  if (task.owner && task.owner !== actor) throw new Error('Only the task owner may escalate owned work.');
  const target = options.to || 'planner';
  if (!['planner', 'strong'].includes(target)) throw new Error('--to must be planner or strong.');
  if (target === 'strong') {
    if (task.status !== 'in-progress' || executionTier(task) === 'strong') throw new Error('Only an in-progress budget task can escalate to the stronger executor; use planner for further escalation.');
    const blockers = planBlockers(state, milestone);
    if (blockers.length) throw new Error(blockers.join('\n'));
    if (routing(state).strongExecutor.model === routing(state).executor.model && routing(state).strongExecutor.host === routing(state).executor.host) throw new Error('Configure a distinct stronger executor first.');
    executionModel(state, { ...task, executionTierOverride: 'strong' });
    const handoff = { reason: text(options.reason, '--reason'), evidence: text(options.evidence, '--evidence'), actor, at: now(), previousExecution: task.execution, planRevision: milestone.plan.revision };
    task.executionTierOverride = 'strong'; task.status = 'todo'; task.owner = null; task.execution = null;
    task.implementationHandoff = handoff;
    event(state, actor, 'task.strong-executor-requested', { taskId: task.id, ...handoff });
    return task;
  }
  const record = { status: 'open', reason: text(options.reason, '--reason'), evidence: text(options.evidence, '--evidence'), actor, at: now(), planRevision: milestone.plan?.revision || null };
  task.escalation = record; task.status = 'blocked'; task.blockedReason = record.reason;
  event(state, actor, 'task.escalated', { taskId: task.id, ...record });
  return task;
}
