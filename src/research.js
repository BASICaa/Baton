import { event, now } from './store.js';

const phases = ['planner', 'executor', 'strongExecutor', 'reviewer'];
function text(value, label) {
  if (typeof value !== 'string' || !value.trim()) throw new Error(`${label} must be nonempty text.`);
  return value.trim();
}
function list(value, label) {
  if (!Array.isArray(value) || !value.length) throw new Error(`${label} must be a nonempty array.`);
  return value.map(v => text(v, label));
}
function date(value, label) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value) || !Number.isFinite(Date.parse(value)) || new Date(value).toISOString().slice(0, 10) !== value || Date.parse(value) > Date.now()) throw new Error(`${label} must be a valid non-future YYYY-MM-DD date.`);
  return value;
}
export function researchTemplate() {
  return { verifiedAt: new Date().toISOString().slice(0, 10), reviewAfterDays: 30,
    project: { stack: '', complexity: '', budget: '', privacy: '', hardware: '', availableHosts: [] },
    sources: [{ id: 'S1', kind: 'official', url: '', accessedAt: '', finding: '', limitations: '' }],
    coverage: { official: '', benchmark: '', community: '' },
    recommendations: Object.fromEntries(phases.map(phase => [phase, { host: '', model: '', effort: '', allowedEfforts: [], reason: '', confidence: 'low', sourceIds: [], alternatives: [] }])),
    plannerRationale: '', trials: [], limitations: [] };
}
export function validateResearch(data) {
  const result = { verifiedAt: date(data.verifiedAt, 'verifiedAt'), reviewAfterDays: data.reviewAfterDays };
  if (!Number.isInteger(result.reviewAfterDays) || result.reviewAfterDays < 1 || result.reviewAfterDays > 90) throw new Error('reviewAfterDays must be 1–90.');
  result.project = {};
  for (const key of ['stack', 'complexity', 'budget', 'privacy', 'hardware']) result.project[key] = text(data.project?.[key], `project.${key}`);
  result.project.availableHosts = list(data.project?.availableHosts, 'availableHosts');
  if (!Array.isArray(data.sources) || !data.sources.length) throw new Error('At least one research source is required.');
  result.sources = data.sources.map(s => {
    if (!['official', 'benchmark', 'community'].includes(s.kind)) throw new Error('Source kind must be official, benchmark, or community.');
    const url = new URL(s.url);
    if (url.protocol !== 'https:') throw new Error('Research sources require HTTPS URLs.');
    const accessedAt = date(s.accessedAt, 'source.accessedAt');
    if (accessedAt > result.verifiedAt) throw new Error('Source access cannot be after research verification.');
    return { id: text(s.id, 'source.id'), kind: s.kind, url: url.href, accessedAt, finding: text(s.finding, 'finding'), limitations: text(s.limitations, 'source.limitations') };
  });
  const ids = new Set(result.sources.map(s => s.id));
  if (ids.size !== result.sources.length) throw new Error('Source IDs must be unique.');
  if (!result.sources.some(s => s.kind === 'official')) throw new Error('Research must include official capability/availability evidence.');
  result.coverage = {};
  for (const kind of ['official', 'benchmark', 'community']) result.coverage[kind] = text(data.coverage?.[kind], `coverage.${kind} (record search findings or explain unavailable evidence)`);
  result.recommendations = {};
  for (const phase of phases) {
    const p = data.recommendations?.[phase];
    if (!p) throw new Error(`Missing ${phase} recommendation.`);
    const record = {};
    for (const key of ['host', 'model', 'effort', 'reason']) record[key] = text(p[key], `${phase}.${key}`);
    record.allowedEfforts = list(p.allowedEfforts, `${phase}.allowedEfforts`);
    if (!record.allowedEfforts.includes(record.effort)) throw new Error('Recommended effort must be allowed.');
    if (!result.project.availableHosts.includes(record.host)) throw new Error(`Recommended host not in project availability: ${record.host}`);
    if (!['low', 'medium', 'high'].includes(p.confidence)) throw new Error('Confidence must be low, medium, or high.');
    record.confidence = p.confidence;
    record.sourceIds = list(p.sourceIds, `${phase}.sourceIds`);
    if (record.sourceIds.some(id => !ids.has(id))) throw new Error('Recommendation references an unknown source.');
    record.alternatives = list(p.alternatives, `${phase}.alternatives`);
    result.recommendations[phase] = record;
  }
  result.plannerRationale = text(data.plannerRationale, 'plannerRationale (explain strongest suitable available planner)');
  if (!Array.isArray(data.trials)) throw new Error('trials must be an array; use [] when untested.');
  result.trials = data.trials.map(t => {
    const record = {};
    for (const key of ['model', 'task', 'result', 'evidence']) record[key] = text(t[key], `trial.${key}`);
    if (!['passed', 'failed', 'inconclusive'].includes(record.result)) throw new Error('Trial result must be passed, failed, or inconclusive.');
    record.testedAt = date(t.testedAt, 'trial.testedAt');
    if (record.testedAt > result.verifiedAt) throw new Error('Trial date cannot be after research verification.');
    return record;
  });
  result.limitations = list(data.limitations, 'limitations');
  return result;
}
export function researchStatus(state, clock = Date.now()) {
  const report = state.modelResearch;
  const ageDays = report ? Math.floor((clock - Date.parse(report.verifiedAt)) / 86400000) : null;
  const stale = report ? ageDays >= report.reviewAfterDays : true;
  const applied = Boolean(report && state.researchAppliedRevision === report.revision);
  return { required: Boolean(state.researchRequired), revision: report?.revision || null, ageDays, stale, applied, status: !report ? 'missing' : stale ? 'refresh-required' : !applied ? 'apply-required' : 'current', trialsRecorded: report?.trials.length || 0 };
}
export function researchBlockers(state) {
  const status = researchStatus(state);
  return status.required && status.status !== 'current' ? [`Project model research: ${status.status}. Use research template/set/apply.`] : [];
}
export function saveResearch(state, data, actor) {
  const report = validateResearch(data);
  const author = text(actor, '--actor');
  state.modelResearch = { ...report, revision: (state.modelResearch?.revision || 0) + 1, actor: author, recordedAt: now() };
  event(state, author, 'research.recorded', state.modelResearch);
  return state.modelResearch;
}
export function applyResearch(state, reason) {
  const status = researchStatus(state);
  if (status.stale) throw new Error('Research is missing or expired; refresh before applying it.');
  const explanation = text(reason, '--reason');
  state.routing = Object.fromEntries(phases.map(phase => {
    const p = state.modelResearch.recommendations[phase];
    return [phase, { host: p.host, model: p.model, effort: p.effort, allowedEfforts: [...p.allowedEfforts] }];
  }));
  state.researchAppliedRevision = state.modelResearch.revision;
  event(state, 'advisor', 'research.applied', { revision: state.researchAppliedRevision, reason: explanation, routing: state.routing });
  return state.routing;
}
