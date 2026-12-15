import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { atomicWrite, now, readState, rootPath, safePath } from './store.js';
import { inspectEvidence } from './verification.js';

const library = fileURLToPath(new URL('../library/', import.meta.url));
const slug = /^[a-z][a-z0-9-]{0,62}$/;
const read = file => JSON.parse(fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, ''));
const normalize = value => String(value).normalize('NFKC').replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const matches = (text, terms) => terms.filter(t => text.includes(' ' + normalize(t) + ' '));
const fields = ['id', 'title', 'problem', 'approach', 'dependencies', 'avoid', 'verify', 'evidence', 'permission', 'terms'];

function line(value, label) {
  if (typeof value !== 'string' || !value.trim() || value.length > 700) throw new Error(`Provide a concise ${label}.`);
  return value.trim();
}
function validate(entry) {
  if (!entry || typeof entry !== 'object') throw new Error('Expected a system document.');
  const result = {};
  for (const key of fields.filter(k => k !== 'terms')) result[key] = line(entry[key], key);
  if (!slug.test(result.id)) throw new Error('Use a lowercase system ID with letters, digits and hyphens.');
  if (!['pattern', 'adapt'].includes(result.permission)) throw new Error('Choose pattern or adapt based on reuse permission.');
  if (!Array.isArray(entry.terms) || !entry.terms.length || entry.terms.length > 25) throw new Error('Supply 1 to 25 system terms.');
  result.terms = [...new Set(entry.terms.map(t => normalize(line(t, 'term'))))];
  if (result.terms.some(t => !t || t.length > 80)) throw new Error('Use meaningful terms of at most 80 characters.');
  return result;
}

function taskQuery(state, task) {
  const requirement = state.requirements.find(r => r.id === task.requirement);
  return [task.title, task.spec?.outcome, task.spec?.context, ...(task.spec?.files || []),
    ...(task.spec?.scope || []), requirement?.title, requirement?.acceptance].join(' ');
}

// Explicit curation examines one project's saved history. Normal task lookup
// never loads another project's state or transmits its evidence.
export function discoverSystems(state, category) {
  const index = categories();
  if (!Object.hasOwn(index, category)) throw new Error('Choose a known category for discovery.');
  const candidates = [];
  for (const milestone of state.milestones) {
    const last = state.runs.findLast(r => r.milestone === milestone.id);
    for (const task of milestone.tasks) {
      if (task.status !== 'done') continue;
      const terms = matches(' ' + normalize(taskQuery(state, task) + ' ' + task.evidence) + ' ', index[category]);
      if (!terms.length && !task.category?.split(',').map(s => s.trim()).includes(category)) continue;
      candidates.push({ task: task.id, title: task.title, milestone: milestone.id, terms,
        files: task.spec?.files.slice(0, 6) || [], review: milestone.review?.verdict,
        lastMilestoneRun: last && { id: last.id, status: last.status } });
    }
  }
  candidates.sort((a, b) => b.terms.length - a.terms.length);
  return { category, count: candidates.length, candidates: candidates.slice(0, 10),
    guidance: 'Inspect the actual implementation and evidence. Historical runs are leads only. Draft a sanitized document before publishing it.' };
}

export function categories(dir = library) {
  const index = read(safePath(dir, 'categories.json'));
  for (const [name, terms] of Object.entries(index)) {
    if (!slug.test(name) || !Array.isArray(terms) || terms.some(t => typeof t !== 'string' || !normalize(t))) throw new Error('Invalid category index.');
  }
  return index;
}

function sourceFile(root, file) {
  const rel = line(file, 'project-relative source file').replaceAll('\\', '/');
  if (path.isAbsolute(rel) || rel.includes(':') || rel.split('/').some(s => !s || s.startsWith('.')) ||
      /(^|\/)(private|secrets?|credentials?|node_modules)(\.|\/|$)|\.(key|pem|pfx|p12)$/i.test(rel)) throw new Error('Choose a public, project-relative source file.');
  const target = safePath(root, rel);
  if (fs.statSync(target).size > 2 * 1024 * 1024) throw new Error('Choose a source file under 2 MiB.');
  return { file: rel, sha256: inspectEvidence(root, rel).sha256 };
}

// Only the project name and relative source reference travel with a document.
// A toolkit project can be rechecked locally without persisting an absolute path.
function reference(root, file, dir) {
  const base = path.dirname(path.resolve(dir));
  const relative = path.relative(base, root).replaceAll('\\', '/');
  const location = !relative ? '.' : /^Projects\/[^/]+$/.test(relative) ? relative : undefined;
  return { project: path.basename(root), location, ...sourceFile(root, file) };
}

export function draftSystem(root, file, category, taskId, dir = library) {
  if (typeof category !== 'string' || !slug.test(category)) throw new Error('Use a lowercase system category slug.');
  const draft = { category, ...reference(root, file, dir), id: '', title: '', terms: [], problem: '', approach: '',
    dependencies: '', avoid: '', verify: '', evidence: '', permission: 'pattern' };
  if (taskId) {
    const state = readState(root);
    const task = state.milestones.flatMap(m => m.tasks).find(t => t.id === taskId && t.status === 'done');
    if (!task) throw new Error('Select a completed source task.');
    draft.title = task.title;
    draft.terms = matches(' ' + normalize(taskQuery(state, task) + ' ' + task.evidence) + ' ', categories(dir)[category] || []);
    draft.sourceTask = taskId;
  }
  return draft;
}

export function saveSystem(root, input, actor, dir = library) {
  const draft = draftSystem(root, input.file, input.category, input.sourceTask, dir);
  if (draft.sha256 !== input.sha256 || input.project !== draft.project) throw new Error('The source changed or the project differs. Inspect it and refresh the draft.');
  const doc = { ...draft, ...validate(input), actor: line(actor, 'actor'), recordedAt: now() };
  const relative = `${doc.category}/${doc.id}.json`;
  const lock = safePath(dir, '.writer.lock');
  const fd = fs.openSync(lock, 'wx');
  try {
    const target = safePath(dir, relative);
    if (fs.existsSync(target)) throw new Error('That system ID exists. Use a new version ID.');
    const index = categories(dir);
    const terms = Object.hasOwn(index, doc.category) ? index[doc.category] : [];
    index[doc.category] = [...new Set([...terms, ...doc.terms])];
    // Publish the index first. An interrupted save can leave an empty category,
    // but no successfully published system becomes invisible to task lookup.
    if (index[doc.category].length !== terms.length) atomicWrite(dir, 'categories.json', JSON.stringify(index, null, 2) + '\n');
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, JSON.stringify(doc, null, 2) + '\n', { flag: 'wx' });
  } finally { fs.closeSync(fd); fs.unlinkSync(lock); }
  return { document: 'library/' + relative, system: doc };
}

function freshness(dir, doc) {
  if (!doc.location) return 'unverified';
  if (doc.location !== '.' && !/^Projects\/[^/\\]+$/.test(doc.location)) return 'unavailable';
  try {
    const base = path.dirname(path.resolve(dir));
    const root = doc.location === '.' ? base : safePath(base, doc.location);
    return sourceFile(root, doc.file).sha256 === doc.sha256 ? 'current' : 'changed';
  } catch { return 'unavailable'; }
}

export function searchSystems(query, category, dir = library) {
  const text = ' ' + normalize(query || '') + ' ';
  const index = categories(dir);
  const selected = category ? [...new Set(category.split(',').map(s => s.trim()))] :
    Object.keys(index).filter(name => matches(text, index[name]).length);
  const results = [], warnings = [];
  for (const name of selected) {
    if (!Object.hasOwn(index, name)) throw new Error(`Unknown system category: ${name}`);
    const folder = safePath(dir, name);
    if (!fs.existsSync(folder)) continue;
    // Open only the selected categories. Never enumerate the project collection.
    for (const filename of fs.readdirSync(folder).filter(f => f.endsWith('.json')).sort()) {
      const file = name + '/' + filename;
      try {
        const input = read(safePath(dir, file));
        const doc = validate(input);
        if (input.category !== name || doc.id + '.json' !== filename || !/^[a-f0-9]{64}$/.test(input.sha256)) throw new Error('Invalid system identity.');
        const terms = matches(text, doc.terms);
        if (!terms.length && !category) continue;
        results.push({ ...doc, id: name + '/' + doc.id, document: 'library/' + file, matched: terms,
          project: line(input.project, 'project'), file: line(input.file, 'file'), sha256: input.sha256,
          location: input.location });
      } catch { warnings.push(`Inspect invalid system document library/${file}.`); }
    }
  }
  results.sort((a, b) => b.matched.length - a.matched.length || a.id.localeCompare(b.id));
  for (const result of results) result.source = freshness(dir, result);
  return { categories: selected, results, warnings };
}

export function taskSystems(state, task, category = task.category, limit = 3) {
  try {
    const search = searchSystems(taskQuery(state, task), category);
    return { ...search, results: search.results.slice(0, limit), count: search.results.length };
  } catch (error) {
    if (category) throw error;
    return { categories: [], results: [], warnings: [error.message] };
  }
}

export function recordReuse(state, task, options) {
  const search = taskSystems(state, task, options.category || task.category, Infinity);
  const matches = search.results.map(r => r.id);
  const base = { categories: search.categories, matches, warnings: search.warnings };
  if (!matches.length && !options.reuse) return { ...base, decision: search.warnings.length ? 'unavailable' : 'no-match' };
  const choice = options.reuse;
  if (choice === 'skip') return { ...base, decision: choice, reason: line(options.reason, '--reason for skipping reuse') };
  const selected = search.results.find(r => choice === 'pattern:' + r.id || choice === 'adapt:' + r.id || choice === 'use:' + r.id);
  if (!selected) throw new Error(`Review prior systems (${matches.slice(0, 3).join(', ') || 'none'}). Use --reuse pattern:CATEGORY/ID, use:CATEGORY/ID, adapt:CATEGORY/ID or skip with --reason. See next.`);
  const decision = choice.split(':')[0];
  if (options['source-project'] && selected.source === 'unverified') {
    const original = rootPath(options['source-project']);
    if (path.basename(original) === selected.project && sourceFile(original, selected.file).sha256 === selected.sha256) selected.source = 'current';
  }
  if (decision !== 'pattern' && (selected.permission !== 'adapt' || selected.source !== 'current')) throw new Error('Direct reuse needs a current source and adaptation permission. Consider the pattern only.');
  return { ...base, decision, system: selected.id, project: selected.project, file: selected.file,
    sha256: selected.sha256, permission: selected.permission, source: selected.source, reason: line(options.reason, '--reason for the reuse choice') };
}
