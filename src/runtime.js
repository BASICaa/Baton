import { event, id, now } from './store.js';
import { activeChecks, consecutiveFailures, evidenceMatches, inspectEvidence } from './verification.js';
import { assessQuality, targets } from './stopping.js';

export const runtimeTemplate = {
  goal: 'feature', level: 2,
  scenarios: [{ id: 'save', surface: 'web', action: 'Save a draft and reload the page', expected: 'The saved text survives the reload' }]
};

function fields(value, allowed, label) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error(`${label} must be an object.`);
  for (const key of Object.keys(value)) if (!allowed.includes(key)) throw new Error(`Unknown ${label} field: ${key}`);
}
function text(value, label) {
  if (typeof value !== 'string' || !value.trim()) throw new Error(`${label} is required.`);
  return value.trim();
}
function positive(value, label, max = 100) {
  if (!Number.isFinite(value) || value <= 0 || value > max) throw new Error(`${label} must be positive and at most ${max}.`);
  return value;
}

function qualityPolicy(input) {
  fields(input, ['metric', 'method', 'profile', 'target', 'maxAttempts', 'minGain'], 'quality');
  const { profile, method, maxAttempts = 3, minGain = 2 } = input;
  if (profile !== undefined && (typeof profile !== 'string' || !Object.hasOwn(targets, profile))) throw new Error('Unknown quality profile.');
  if (!['measured', 'rubric'].includes(method)) throw new Error('Choose a measured or rubric method.');
  if (!Number.isSafeInteger(maxAttempts) || maxAttempts < 1) throw new Error('maxAttempts must be a positive integer.');
  const target = positive(input.target === undefined ? targets[profile] : input.target, 'target');
  return { metric: text(input.metric, 'metric'), method, profile, target, maxAttempts, minGain: positive(minGain, 'minGain') };
}

export function setRuntime(state, milestone, input, actor, fingerprint) {
  if (milestone.runtime || !milestone.tasks.length || milestone.tasks.some(t => t.status !== 'todo')) {
    throw new Error('Set runtime criteria once, after defining tasks and before starting work.');
  }
  fields(input, ['goal', 'level', 'scenarios', 'quality'], 'runtime');
  const { goal = 'feature', level = 2, scenarios = [] } = input;
  if (!['edit', 'feature', 'fix', 'refactor', 'optimize'].includes(goal)) throw new Error('Unknown runtime goal.');
  if (![1, 2, 3, 4].includes(level)) throw new Error('Choose a runtime level from 1 to 4.');
  const quality = input.quality === undefined ? null : qualityPolicy(input.quality);
  if (!Array.isArray(scenarios) || (!scenarios.length && !quality)) throw new Error('Define runtime scenarios or an agreed quality target.');
  const ids = new Set();
  const cases = scenarios.map(s => {
    fields(s, ['id', 'case', 'surface', 'action', 'expected', 'before', 'checkId', 'outputIncludes'], 'scenario');
    const key = text(s.id, 'scenario id');
    if (ids.has(key)) throw new Error(`Duplicate scenario: ${key}`);
    ids.add(key);
    const kind = s.case ?? 'primary';
    if (!['primary', 'edge', 'recovery'].includes(kind)) throw new Error('Choose primary, edge or recovery.');
    const result = { id: key, case: kind, surface: text(s.surface, 'surface'), action: text(s.action, 'action'), expected: text(s.expected, 'expected') };
    if (s.before !== undefined || (kind === 'primary' && ['fix', 'refactor', 'optimize'].includes(goal))) {
      result.before = text(s.before, 'Baseline before changing behavior');
    }
    if (s.checkId !== undefined) {
      if (!activeChecks(state).some(c => c.id === s.checkId)) throw new Error(`Unknown active runtime check: ${s.checkId}`);
      result.checkId = s.checkId;
    }
    if (s.outputIncludes !== undefined) {
      if (!result.checkId) throw new Error('outputIncludes requires a registered checkId.');
      text(s.outputIncludes, 'outputIncludes');
      result.outputIncludes = s.outputIncludes;
    }
    return result;
  });
  const required = cases.length || level >= 3 ? ['primary'] : [];
  if (level >= 3) required.push('edge');
  if (level === 4) required.push('recovery');
  for (const kind of required) if (!cases.some(s => s.case === kind)) throw new Error(`Missing ${kind} scenario at level ${level}.`);
  milestone.runtime = { goal, level, scenarios: cases, quality, actor, at: now(), fingerprint, rounds: [] };
  event(state, actor, 'runtime.set', { milestone: milestone.id, scenarios: [...ids], quality });
  return milestone.runtime;
}

// Called inside verify, after the registered child process closed its log.
export function checkRuntimeOutput(root, milestone, run) {
  const cases = milestone.runtime?.scenarios.filter(s => s.checkId === run.checkId);
  if (!cases?.length) return;
  const { sha256, missing } = inspectEvidence(root, run.logPath, cases.map(s => s.outputIncludes).filter(Boolean));
  run.logSha256 = sha256;
  run.scenarios = cases.map(s => ({ id: s.id, status: run.status === 'passed' && missing.includes(s.outputIncludes) ? 'failed' : run.status }));
  if (missing.length && run.status === 'passed') {
    run.status = 'failed';
    run.error = 'Required runtime output was missing. Inspect the scenario results and log.';
  }
}

function observation(root, input) {
  fields(input, ['id', 'status', 'method', 'observed', 'artifact'], 'observation');
  if (!['passed', 'failed', 'blocked', 'inconclusive'].includes(input.status)) throw new Error('Invalid observation status.');
  const result = { id: text(input.id, 'scenario id'), status: input.status, method: text(input.method, 'method'), observed: text(input.observed, 'observed') };
  if (input.artifact !== undefined) {
    const file = text(input.artifact, 'artifact');
    if (!/^\.flow\/evidence\//.test(file) || file.includes('\\') || file.split('/').includes('..')) throw new Error('Use a project file under .flow/evidence/.');
    result.artifact = file;
    result.sha256 = inspectEvidence(root, file).sha256;
  }
  return result;
}

function assessment(input) {
  fields(input, ['earned', 'possible', 'basis'], 'assessment');
  const { earned, possible } = input;
  if (!Number.isSafeInteger(possible) || possible <= 0 || !Number.isSafeInteger(earned) || earned < 0 || earned > possible) throw new Error('Use integer points with 0 <= earned <= possible and possible > 0.');
  return { earned, possible, basis: text(input.basis, 'Assessment basis'), score: earned * 100 / possible };
}

export function recordRuntime(state, root, milestone, input, actor, gate) {
  const plan = milestone.runtime;
  if (!plan) throw new Error('Define runtime criteria first.');
  if (gate.prerequisites.length || gate.checks.some(c => c.status !== 'passed')) throw new Error('Finish required tasks and verify current checks before recording runtime observations.');
  fields(input, ['observations', 'quality'], 'runtime record');
  const manual = plan.scenarios.filter(s => !s.checkId);
  const items = input.observations === undefined ? [] : input.observations;
  if (!Array.isArray(items) || items.length !== manual.length || manual.some(s => !items.some(i => i?.id === s.id))) {
    throw new Error('Record each manual scenario exactly once. Automated results come only from verify.');
  }
  const observations = items.map(i => observation(root, i));
  const passed = observations.every(o => o.status === 'passed');
  if (input.quality !== undefined && (!plan.quality || !passed)) throw new Error('Assess quality only after all required scenarios pass and a target was set.');
  if (passed && plan.quality && !input.quality) throw new Error('Supply the agreed quality assessment.');
  if (!manual.length && !plan.quality) throw new Error('Automated scenarios are recorded by verify.');
  const round = {
    id: id('OBS'), actor, at: now(), revision: state.workRevision, fingerprint: gate.fingerprint,
    runs: gate.checks.map(c => c.runId), observations, quality: passed && plan.quality ? assessment(input.quality) : null
  };
  if (round.quality && plan.quality.method === 'rubric') {
    const first = plan.rounds.find(r => r.quality);
    if (first && first.quality.possible !== round.quality.possible) throw new Error('Keep the agreed rubric point total consistent.');
  }
  plan.rounds.push(round);
  if (milestone.review?.verdict === 'approve') milestone.review = null;
  event(state, actor, 'runtime.recorded', { milestone: milestone.id, round: round.id });
  return round;
}

export function runtimeResults(state, root, milestone, fingerprint, checks) {
  const plan = milestone.runtime;
  if (!plan) return { scenarios: [], quality: null };
  const last = plan.rounds.at(-1);
  const fresh = last && last.revision === state.workRevision && last.fingerprint === fingerprint &&
    checks.every((c, i) => c.status === 'passed' && last.runs[i] === c.runId) &&
    last.observations.every(o => !o.artifact || evidenceMatches(root, o.artifact, o.sha256));
  const scenarios = plan.scenarios.map(s => {
    if (s.checkId) {
      const check = checks.find(c => c.id === s.checkId);
      const history = state.runs.filter(r => r.milestone === milestone.id && r.checkId === s.checkId)
        .map(r => r.scenarios?.find(item => item.id === s.id)).filter(Boolean);
      const status = ['passed', 'failed'].includes(check?.status) ? history.at(-1)?.status : check?.status;
      return { ...s, source: 'check', runId: check?.runId, logPath: check?.logPath, status: status || 'missing', failures: consecutiveFailures(history) };
    }
    const history = plan.rounds.map(r => r.observations.find(o => o.id === s.id));
    return { ...s, ...history.at(-1), source: 'observer', status: !last ? 'missing' : fresh ? history.at(-1).status : 'stale', failures: consecutiveFailures(history) };
  });
  return { goal: plan.goal, level: plan.level, round: last?.id, actor: last?.actor, at: last?.at, scenarios, quality: assessQuality(plan.quality, plan.rounds, fresh ? last : null) };
}
