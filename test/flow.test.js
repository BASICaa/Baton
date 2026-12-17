import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { analyze } from '../src/analyze.js';
import { recommend, readCatalog, validateCatalog } from '../src/models.js';
import { safePath, transaction } from '../src/store.js';
import { researchStatus, validateResearch } from '../src/research.js';
import { defaultRouting } from '../src/planning.js';
import { requestGuide, routeRequest } from '../src/requests.js';
import { evaluateIdeas } from '../src/ideas.js';

const cli = fileURLToPath(new URL('../bin/flow.js', import.meta.url));

test('request scenarios: apply host judgments without expanding the requested scope', async t => {
  const scenarios = JSON.parse(fs.readFileSync(new URL('../examples/request-scenarios.json', import.meta.url)));
  for (const { prompt, goal, options, expected, why } of scenarios) {
    await t.test(prompt, () => {
      const { action, access, first, reason, guidance } = routeRequest(goal, options);
      assert.deepEqual({ action, access, first }, expected, why);
      assert.ok(reason && guidance);
    });
  }
});

test('request policy keeps scope, risk, prerequisites and verification independent', () => {
  for (const goal of ['edit', 'feature', 'fix', 'refactor', 'optimize']) {
    const simple = routeRequest(goal, { size: 'small' });
    const consequential = routeRequest(goal, { size: 'small', risk: 'high' });
    assert.equal(simple.action, 'direct');
    assert.equal(consequential.action, 'detailed');
    assert.equal(simple.evidence, consequential.evidence);
    assert.ok(simple.evidence);
    assert.notEqual(simple.guidance, consequential.guidance);
    for (const missing of ['permission', 'context', 'decision']) {
      const held = routeRequest(goal, { missing, size: 'complex', risk: 'high' });
      assert.notEqual(held.access, 'project');
      assert.equal(held.first, null);
    }
  }
  assert.notEqual(routeRequest('fix').evidence, routeRequest('refactor').evidence);
  for (const goal of ['teach', 'review', 'plan', 'investigate', 'answer', 'restate']) {
    for (const size of ['small', 'standard', 'complex']) {
      for (const risk of ['low', 'high']) {
        const result = routeRequest(goal, { size, risk });
        assert.ok(['conversation', 'read-only'].includes(result.access));
        assert.equal(result.first, null);
        assert.equal(result.action, goal);
      }
    }
  }
});

test('route works before onboarding, rejects invalid facts and never logs prompts', t => {
  const root = fixture(t);
  assert.equal(command(root, ['route', 'teach']).access, 'read-only');
  assert.equal(command(root, ['route', 'edit', '--size', 'small']).action, 'direct');
  for (const args of [['typo'], ['constructor'], ['edit', '--risk', 'maybe'], ['fix', '--first', 'edit'], ['teach', '--first', 'teach'],
    ['edit', '--size', 'tiny'], ['resume', '--missing', 'none'], ['edit', '--risks', 'high'],
    ['teach', '--prompt', 'private-input']]) {
    const error = command(root, ['route', ...args], false);
    assert.doesNotMatch(error, /private-input|No harness/);
  }
  assert.deepEqual(fs.readdirSync(root), []);
});

test('routing does not require onboarding or access saved state for a question', t => {
  const root = fixture(t);
  command(root, ['import', '--path', root, '--goal', 'Unrelated saved project']);
  const change = command(root, ['route', 'edit', '--size', 'small']);
  assert.equal(change.action, 'direct');
  assert.equal(change.queue.action, 'research-models');
  const saved = path.join(root, '.flow/state.json');
  fs.writeFileSync(saved, 'intentionally unreadable JSON');
  for (const goal of ['teach', 'answer', 'investigate', 'review', 'plan', 'restate']) {
    assert.equal(command(root, ['route', goal]).action, goal);
  }
  command(root, ['route', 'resume'], false);
  assert.equal(fs.readFileSync(saved, 'utf8'), 'intentionally unreadable JSON');
  assert.ok(!fs.existsSync(path.join(root, '.flow/lock')));
});

test('route separates conversation from the queue and reports the real handoff without starting it', t => {
  const root = fixture(t);
  const state = onboard(root);
  const task = state.milestones[0].tasks[0];
  command(root, ['task', 'start', '--id', task.id, '--actor', 'original-owner']);
  const saved = () => fs.readFileSync(path.join(root, '.flow/state.json'), 'utf8');
  const before = saved();
  for (const args of [['restate'], ['teach'], ['plan'], ['edit', '--missing', 'decision']]) {
    assert.equal(command(root, ['route', ...args]).queue, undefined);
  }
  const change = command(root, ['route', 'fix', '--first', 'teach']);
  assert.equal(change.first, 'teach');
  assert.equal(change.queue.task, task.id);
  assert.equal(change.queue.action, 'resume-task');
  assert.equal(command(root, ['route', 'status']).access, 'read-only');
  assert.equal(saved(), before);
  command(root, ['task', 'block', '--id', task.id, '--reason', 'Awaiting the requested example']);
  command(root, ['task', 'block', '--id', state.milestones[0].tasks[1].id, '--reason', 'Dependent work']);
  const blocked = saved();
  assert.equal(command(root, ['route', 'resume']).queue.action, 'resolve-blockers');
  assert.equal(saved(), blocked);
});

test('relocation rebinds protected active checks and preserves inherited history', t => {
  const root = fixture(t), state = onboard(root);
  finishTasks(root, state);
  const original = path.join(root, 'previous project');
  const relativeProgram = path.join('.venv', 'Scripts', 'python.exe');
  fs.mkdirSync(path.dirname(path.join(root, relativeProgram)), {recursive:true});
  fs.writeFileSync(path.join(root, relativeProgram), 'fixture interpreter');
  fs.mkdirSync(path.join(root, 'scripts'));
  fs.writeFileSync(path.join(root, 'scripts', 'check.py'), 'pass');
  const old = command(root, ['check', 'add', '--name', 'Historical failure', '--command', JSON.stringify([process.execPath, '-e', 'process.exit(1)']), '--timeout', '2']);
  command(root, ['verify'], false);
  const current = command(root, ['check', 'add', '--name', 'Protected replacement', '--command', JSON.stringify([path.join(original, relativeProgram), path.join(original, 'scripts/check.py')])]);
  command(root, ['check', 'retire', '--id', old.id, '--replacement', current.id, '--reason', 'Retain replacement history']);
  command(root, ['check', 'add', '--name', 'Unrelated prefix', '--command', JSON.stringify([process.execPath, '-e', 'process.exit(0)', original + '-other/file.py'])]);
  const before = command(root, ['status']);
  const instructions = fs.readFileSync(path.join(root, '.flow/AGENTS.md'), 'utf8')
    .replace(`--project "${root}"`, `--project "${original}"`).replaceAll('\n', '\r\n');
  fs.writeFileSync(path.join(root, '.flow/AGENTS.md'), instructions);
  const result = command(root, ['project', 'relocate', '--from', original, '--name', 'Copied V1', '--reason', 'User requested independent copy']);
  assert.equal(result.checks.length, 1);
  const after = command(root, ['status']);
  assert.equal(after.name, 'Copied V1');
  assert.deepEqual(after.checks.find(c => c.id === current.id).command, [path.join(root, relativeProgram), path.join(root, 'scripts/check.py')]);
  assert.deepEqual(after.checks.find(c => c.id === old.id), before.checks.find(c => c.id === old.id));
  assert.deepEqual(after.checks.at(-1), before.checks.at(-1));
  assert.deepEqual(after.runs, before.runs);
  assert.deepEqual(after.milestones[0].tasks, before.milestones[0].tasks);
  assert.equal(after.workRevision, before.workRevision + 1);
  assert.deepEqual(after.relocations[0].checks[0].previousCommand, current.command);
  assert.equal(after.relocations[0].previousInstructions, instructions);
  assert.equal(after.activity.at(-1).action, 'project.relocated');
  assert.match(fs.readFileSync(path.join(root, '.flow/AGENTS.md'), 'utf8'), /Project: Copied V1\r\n/);
  assert.ok(fs.readFileSync(path.join(root, '.flow/AGENTS.md'), 'utf8').includes(`--project "${root}"`));
  assert.equal(command(root, ['gate', 'show']).ready, false);
  command(root, ['check', 'remove', '--id', current.id], false);
});

test('relocation refuses incomplete, unsafe or running copies without partial changes', t => {
  const root = fixture(t), state = onboard(root), original = path.join(root, 'old');
  command(root, ['check', 'add', '--name', 'Missing copied interpreter', '--command', JSON.stringify([path.join(original, '.venv/python.exe')])]);
  const before = fs.readFileSync(path.join(root, '.flow/state.json'), 'utf8');
  const instructions = fs.readFileSync(path.join(root, '.flow/AGENTS.md'), 'utf8');
  for (const from of [original, root, 'relative-directory']) {
    command(root, ['project', 'relocate', '--from', from, '--name', 'V1', '--reason', 'Reject invalid relocation'], false);
    assert.equal(fs.readFileSync(path.join(root, '.flow/state.json'), 'utf8'), before);
    assert.equal(fs.readFileSync(path.join(root, '.flow/AGENTS.md'), 'utf8'), instructions);
  }
  command(root, ['task', 'start', '--id', state.milestones[0].tasks[0].id, '--actor', 'builder']);
  command(root, ['project', 'relocate', '--from', original, '--name', 'V1', '--reason', 'Must hand off first'], false);
  assert.equal(command(root, ['status']).milestones[0].tasks[0].owner, 'builder');
});

test('milestone insertion preserves existing dependencies and rejects cycles', t => {
  const root = fixture(t), active = onboard(root).milestones[0];
  const add = ['milestone', 'add', '--title'];
  const target = command(root, [...add, 'Later', '--depends', active.id]);
  const first = command(root, [...add, 'First', '--before', target.id]);
  command(root, [...add, 'Cycle', '--depends', target.id, '--before', first.id], false);
  command(root, [...add, 'Too late', '--before', active.id], false);
  const list = command(root, ['status']).milestones;
  assert.deepEqual(list.map(m => m.id), [active.id, first.id, target.id]);
  assert.deepEqual(list.at(-1).dependsOn, [active.id, first.id]);
  command(root, ['milestone', 'defer', '--id', active.id, '--reason', 'Start independent work']);
  command(root, ['milestone', 'start', '--id', first.id]);
});

test('deferral preserves unfinished contracts and blockers while independent work starts', t => {
  const root = fixture(t), state = onboard(root), old = state.milestones[0];
  command(root, ['task', 'block', '--id', old.tasks[0].id, '--reason', 'Missing checked references']);
  const before = command(root, ['status']).milestones[0].tasks;
  command(root, ['milestone', 'defer', '--id', old.id], false);
  const saved = command(root, ['milestone', 'defer', '--id', old.id, '--reason', 'User chose another experiment']);
  assert.equal(saved.status, 'deferred'); assert.deepEqual(saved.tasks, before);
  assert.equal(command(root, ['next']).action, 'resume-milestone');
  assert.equal(command(root, ['next']).deferred[0].id, old.id);
  command(root, ['milestone', 'complete', '--id', old.id], false);
  command(root, ['milestone', 'start', '--id', old.id], false);
  const second = command(root, ['milestone', 'add', '--title', 'Independent', '--mode', 'lightweight']);
  command(root, ['milestone', 'start', '--id', second.id]);
  command(root, ['milestone', 'resume', '--id', old.id, '--reason', 'Not while another active'], false);
  command(root, ['milestone', 'defer', '--id', second.id, '--reason', 'Return to original']);
  const resumed = command(root, ['milestone', 'resume', '--id', old.id, '--reason', 'References can be revisited']);
  assert.deepEqual(resumed.tasks, before); assert.equal(resumed.status, 'active');
  assert.ok(resumed.deferrals[0].resumedAt); assert.equal(command(root, ['next']).task.id, old.tasks[1].id);
});

test('deferral cannot interrupt owned in-progress work or resume arbitrary states', t => {
  const root = fixture(t), state = onboard(root), old = state.milestones[0];
  command(root, ['task', 'start', '--id', old.tasks[0].id, '--actor', 'builder']);
  command(root, ['milestone', 'defer', '--id', old.id, '--reason', 'Must hand off first'], false);
  command(root, ['milestone', 'resume', '--id', old.id, '--reason', 'Already active'], false);
  assert.equal(command(root, ['status']).milestones[0].tasks[0].owner, 'builder');
});

test('generated outputs are excluded explicitly while source changes still invalidate approval', t => {
  const root = fixture(t), state = onboard(root);
  fs.mkdirSync(path.join(root, 'src')); fs.writeFileSync(path.join(root, 'src/app.js'), 'export const value = 1;');
  finishTasks(root, state);
  command(root, ['verification', 'configure', '--exclude', '["artifacts",".venv-gpu"]', '--reason', 'Generated output and isolated runtime; source remains checked']);
  const script = "const fs=require('fs');fs.mkdirSync('artifacts',{recursive:true});fs.writeFileSync('artifacts/report.json',JSON.stringify({time:Date.now()}));";
  command(root, ['check', 'add', '--name', 'Output-producing check', '--command', JSON.stringify([process.execPath, '-e', script])]);
  assert.equal(command(root, ['verify'])[0].status, 'passed');
  command(root, ['gate', 'review', '--reviewer', 'reviewer', '--verdict', 'approve', '--notes', 'Checked generated output and unchanged application']);
  assert.equal(command(root, ['gate', 'show']).ready, true);
  fs.writeFileSync(path.join(root, 'artifacts/report.json'), 'another generated report');
  assert.equal(command(root, ['gate', 'show']).ready, true);
  fs.writeFileSync(path.join(root, 'src/app.js'), 'export const value = 2;');
  assert.equal(command(root, ['gate', 'show']).ready, false);
});

test('source mutation during verification stays stale with output exclusions', t => {
  const root = fixture(t); onboard(root); fs.writeFileSync(path.join(root, 'app.js'), 'before');
  command(root, ['verification', 'configure', '--exclude', '["artifacts"]', '--reason', 'Outputs only']);
  command(root, ['check', 'add', '--name', 'Mutates source', '--command', JSON.stringify([process.execPath, '-e', "require('fs').writeFileSync('app.js','after')"])]);
  assert.equal(command(root, ['verify'], false)[0].status, 'stale');
});

test('exclusions reject traversal, source directories and registered scripts', t => {
  const root = fixture(t); onboard(root);
  for (const value of ['[".."]','["."]','["/tmp"]','["src"]','["scripts/cache"]','["C:\\\\outside"]']) {
    command(root, ['verification', 'configure', '--exclude', value, '--reason', 'Invalid'], false);
  }
  fs.mkdirSync(path.join(root, 'custom')); fs.writeFileSync(path.join(root, 'custom/check.js'), 'process.exit(0)');
  command(root, ['check', 'add', '--name', 'Custom script', '--command', JSON.stringify([process.execPath, 'custom/check.js'])]);
  command(root, ['verification', 'configure', '--exclude', '["custom"]', '--reason', 'Hides executable'], false);
  command(root, ['verification', 'configure', '--exclude', '["artifacts"]', '--reason', 'Output only']);
  command(root, ['check', 'add', '--name', 'Hidden script', '--command', JSON.stringify([process.execPath, 'artifacts/hidden.js'])], false);
});

test('retirement preserves failed history and requires a protected active replacement', t => {
  const root = fixture(t), state = onboard(root); finishTasks(root, state);
  const old = command(root, ['check', 'add', '--name', 'Old failure', '--command', JSON.stringify([process.execPath, '-e', 'process.exit(1)'])]);
  const failed = command(root, ['verify'], false)[0];
  const current = command(root, ['check', 'add', '--name', 'Current replacement', '--command', JSON.stringify([process.execPath, '-e', 'process.exit(0)'])]);
  command(root, ['check', 'retire', '--id', old.id, '--replacement', old.id, '--reason', 'Invalid'], false);
  command(root, ['check', 'retire', '--id', old.id, '--replacement', current.id, '--reason', 'Superseded command with equivalent current acceptance']);
  const saved = command(root, ['status']);
  assert.equal(saved.checks.find(c => c.id === old.id).status, 'retired');
  assert.deepEqual(saved.checks.find(c => c.id === old.id).command, old.command);
  assert.deepEqual(saved.runs.find(r => r.id === failed.id), failed);
  assert.equal(command(root, ['verify']).length, 1);
  command(root, ['check', 'remove', '--id', current.id], false);
  command(root, ['check', 'remove', '--id', old.id], false);
  command(root, ['check', 'retire', '--id', current.id, '--replacement', old.id, '--reason', 'Invalid'], false);
  command(root, ['gate', 'review', '--reviewer', 'reviewer', '--verdict', 'approve', '--notes', 'Replacement passes; failed history retained']);
  assert.equal(command(root, ['gate', 'show']).ready, true);
});
function fixture(t) {
  const base = fs.realpathSync(os.tmpdir());
  const root = fs.mkdtempSync(path.join(base, 'project-flow-test-'));
  t.after(() => {
    const relative = path.relative(base, fs.realpathSync(root));
    assert.ok(!relative.includes(path.sep) && relative.startsWith('project-flow-test-'));
    fs.rmSync(root, { recursive: true });
  });
  return root;
}
function command(root, args, success = true) {
  const result = spawnSync(process.execPath, [cli, ...args, '--project', root], { encoding: 'utf8' });
  if (success) assert.equal(result.status, 0, result.stderr || result.stdout);
  else assert.notEqual(result.status, 0, 'Command unexpectedly succeeded');
  return result.stdout ? JSON.parse(result.stdout) : result.stderr;
}
// Original regression scenarios exercise legacy projects that predate research gating.
function onboard(root) {
  const state = command(root, ['import', '--path', root, '--goal', 'Make existing behavior reliable']);
  delete state.researchRequired;
  fs.writeFileSync(path.join(root, '.flow/state.json'), JSON.stringify(state));
  return state;
}
function finishTasks(root, state) {
  for (const task of state.milestones[0].tasks) {
    command(root, ['task', 'start', '--id', task.id, '--actor', 'builder']);
    command(root, ['task', 'done', '--id', task.id, '--actor', 'builder', '--evidence', 'Inspected implementation and documented acceptance evidence.']);
  }
}

function runtimeInput(root, action, data, success = true) {
  const file = path.join(root, '.flow/runtime-input.json');
  fs.writeFileSync(file, JSON.stringify(data));
  return command(root, ['runtime', action, '--source', file, '--actor', 'observer'], success);
}
const approveRuntime = ['gate', 'review', '--reviewer', 'reviewer', '--verdict', 'approve', '--notes', 'Compared current results with the agreed scenarios.'];
const primary = { id: 'draft', surface: 'web', action: 'Save a draft and reload', expected: 'Text survives reload' };
const rubric = { profile: 'mvp', method: 'rubric', metric: 'Ten equally weighted editing conveniences' };
const points = earned => ({ earned, possible: 10, basis: `${earned} conveniences demonstrated in the editing rubric` });
const save = { id: 'draft', method: 'Browser reload', observed: 'Draft text still present', status: 'passed' };

test('runtime routing scales verification and leaves advice, learning and missing permissions alone', () => {
  for (const goal of ['teach', 'restate', 'investigate', 'review', 'plan', 'answer']) {
    assert.equal(routeRequest(goal, { risk: 'high' }).verificationLevel, 0);
  }
  assert.equal(routeRequest('edit', { missing: 'permission' }).verificationLevel, 0);
  assert.equal(routeRequest('edit', { size: 'small' }).verificationLevel, 1);
  assert.equal(routeRequest('verify').verificationLevel, 2);
  assert.equal(routeRequest('feature', { size: 'complex' }).verificationLevel, 3);
  assert.equal(routeRequest('fix', { risk: 'high', size: 'small' }).verificationLevel, 4);
});

test('runtime plans require concrete baselines, clear targets and critical recovery cases before execution', t => {
  const root = fixture(t);
  fs.writeFileSync(path.join(root, 'package.json'), JSON.stringify({ scripts: { test: 'touch should-not-exist' } }));
  const state = onboard(root);
  const capabilities = command(root, ['runtime', 'capabilities']);
  assert.equal(capabilities.inventory.candidates[0].enabled, false);
  assert.equal(capabilities.registered.length, 0);
  assert.ok(!fs.existsSync(path.join(root, 'should-not-exist')));
  const edge = { ...primary, id: 'empty', case: 'edge', action: 'Save a blank draft', expected: 'Save stays disabled' };
  const recover = { ...primary, id: 'recover', case: 'recovery', action: 'Reconnect and retry', expected: 'One saved copy' };
  for (const input of [
    {}, { scenarios: [primary, primary] }, { scenarios: [primary], level: 3 },
    { scenarios: [primary, edge], level: 4 }, { scenarios: [{ ...primary, checkId: 'made-up' }] },
    { scenarios: [{ ...primary, outputIncludes: 'saved' }] }, { scenarios: [primary], goal: 'fix' },
    { quality: { ...rubric, profile: 'unknown' } }, { quality: { ...rubric, target: 101 } },
    { quality: { ...rubric, maxAttempts: 0 } }, { quality: { ...rubric, targte: 95 } }
  ]) runtimeInput(root, 'set', input, false);
  const plan = runtimeInput(root, 'set', { goal: 'fix', level: 4, scenarios: [{ ...primary, before: 'Reload shows empty draft' }, edge, recover] });
  assert.equal(plan.scenarios.length, 3);
  assert.deepEqual(command(root, ['next']).scenarios, plan.scenarios);
  runtimeInput(root, 'set', { scenarios: [primary] }, false);
  const milestone = state.milestones[0];
  assert.match(command(root, ['task', 'add', '--milestone', milestone.id, '--title', 'Extra polish', '--role', 'code', '--requirement', milestone.tasks[0].requirement], false), /scope is fixed/);
  runtimeInput(root, 'record', { observations: [] }, false);
});

test('runtime transfer preserves an unobserved manual check on a dependent milestone', t => {
  const root = fixture(t), current = onboard(root).milestones[0];
  const later = command(root, ['milestone', 'add', '--title', 'Release', '--depends', current.id]);
  const other = command(root, ['milestone', 'add', '--title', 'Independent']);
  const add = id => command(root, ['task', 'add', '--milestone', id, '--role', 'testing',
    '--title', 'Release trial', '--requirement', current.tasks[0].requirement]);
  add(later.id); add(other.id);
  const plan = runtimeInput(root, 'set', { scenarios: [primary, { ...primary, id: 'release' }] });
  const file = path.join(root, 'release.json');
  const move = ['runtime', 'transfer', '--actor', 'planner', '--reason', 'Reader available at release',
    '--source', file, '--id', 'release', '--to'];
  fs.writeFileSync(file, JSON.stringify({ scenarios: [{ ...primary, id: 'release' }] }));
  command(root, [...move, later.id], false);
  fs.writeFileSync(file, JSON.stringify({ scenarios: [primary] }));
  command(root, [...move, other.id], false);
  assert.deepEqual(command(root, ['next']).scenarios, plan.scenarios);
  command(root, [...move, later.id]);
  const [before, after] = command(root, ['status']).milestones;
  assert.deepEqual(before.runtime.scenarios, [plan.scenarios[0]]);
  assert.deepEqual(after.runtime.scenarios, plan.scenarios);
  assert.deepEqual(after.runtime.rounds, []);
  command(root, [...move, later.id], false);
});

test('runtime verifies actual CLI output, changes strategy on repeats and rejects stale logs or code', t => {
  const root = fixture(t), state = onboard(root);
  const app = path.join(root, 'app.js');
  fs.writeFileSync(app, 'console.log("No changes");');
  const check = command(root, ['check', 'add', '--name', 'Save CLI', '--command', JSON.stringify([process.execPath, 'app.js'])]);
  const scenario = { id: 'save', surface: 'cli', action: 'Run app.js', expected: 'Print confirmation', checkId: check.id, outputIncludes: '✓ saved' };
  runtimeInput(root, 'set', { scenarios: [scenario] });
  command(root, ['check', 'remove', '--id', check.id], false);
  finishTasks(root, state);
  assert.equal(command(root, ['next']).action, 'verify');
  for (const action of ['repair', 'change-strategy', 'escalate']) {
    const [run] = command(root, ['verify'], false);
    assert.equal(run.exitCode, 0);
    assert.equal(run.status, 'failed');
    assert.equal(run.scenarios[0].status, 'failed');
    assert.equal(command(root, ['stop']).action, action);
  }
  command(root, approveRuntime, false);
  fs.writeFileSync(app, 'process.stdout.write("a".repeat(65535) + "✓ saved");');
  const [run] = command(root, ['verify']);
  assert.equal(run.scenarios[0].status, 'passed');
  assert.equal(command(root, ['runtime', 'show']).scenarios[0].source, 'check');
  runtimeInput(root, 'record', { observations: [{ ...save, id: 'save' }] }, false);
  assert.equal(command(root, ['next']).action, 'review-milestone');
  command(root, approveRuntime);
  assert.equal(command(root, ['stop']).action, 'move-on');
  fs.appendFileSync(path.join(root, run.logPath), 'edited');
  assert.equal(command(root, ['runtime', 'show']).scenarios[0].status, 'stale');
  command(root, ['milestone', 'complete', '--id', state.milestones[0].id], false);
  command(root, ['verify']);
  fs.appendFileSync(app, '\n// changed');
  assert.equal(command(root, ['stop']).action, 'verify');
});

test('runtime accepts only complete observer evidence and invalidates altered artifacts and new runs', t => {
  const root = fixture(t), state = onboard(root);
  command(root, ['check', 'add', '--name', 'Unit', '--command', JSON.stringify([process.execPath, '-e', 'process.exit(0)'])]);
  runtimeInput(root, 'set', { scenarios: [primary] });
  finishTasks(root, state);
  command(root, ['verify']);
  const record = (item, success) => runtimeInput(root, 'record', { observations: [item] }, success);
  assert.equal(command(root, ['stop']).action, 'record-runtime');
  for (const item of [{ ...save, id: 'unknown' }, { ...save, status: 'okay' }, { ...save, observed: '' }, { ...save, artifact: '.flow/evidence/../state.json' }]) record(item, false);
  for (const [status, action] of [['blocked', 'blocked'], ['inconclusive', 'record-runtime'], ['failed', 'repair'], ['failed', 'change-strategy']]) {
    record({ ...save, status, observed: 'Could not confirm persistence' });
    assert.equal(command(root, ['stop']).action, action);
    command(root, approveRuntime, false);
  }
  fs.mkdirSync(path.join(root, '.flow/evidence'));
  const artifact = '.flow/evidence/trace.txt';
  fs.writeFileSync(path.join(root, artifact), 'saved draft abc');
  record({ ...save, artifact });
  assert.equal(command(root, ['stop']).quality, null);
  command(root, approveRuntime);
  fs.writeFileSync(path.join(root, artifact), 'altered');
  assert.equal(command(root, ['runtime', 'show']).scenarios[0].status, 'stale');
  assert.equal(command(root, ['gate', 'show']).ready, false);
  record(save);
  assert.equal(command(root, ['stop']).action, 'review');
  command(root, ['verify']);
  assert.equal(command(root, ['next']).action, 'record-runtime');
  record(save);
  command(root, ['gate', 'review', '--reviewer', 'reviewer', '--verdict', 'changes-requested', '--notes', 'Incorrect input tested']);
  record(save);
  assert.equal(command(root, ['stop']).action, 'address-review');
});

test('stopping at 80 keeps the 90 estimate separate from mandatory results, approval and the work queue', t => {
  const root = fixture(t), state = onboard(root);
  runtimeInput(root, 'set', { scenarios: [primary], quality: rubric });
  finishTasks(root, state);
  command(root, ['gate', 'waive', '--reason', 'Browser-only inspection in the example project']);
  const suggest = ['stop', 'suggest', '--actor', 'reviewer', '--title', 'Add keyboard save', '--reason', 'One missing point in the editing rubric rewards a shortcut', '--effort', 'Small, including a shortcut collision check'];
  const report = { observations: [save], quality: points(8) };
  runtimeInput(root, 'record', { observations: [{ ...save, status: 'failed' }], quality: points(10) }, false);
  runtimeInput(root, 'record', { observations: [save] }, false);
  runtimeInput(root, 'record', { ...report, quality: { ...points(8), basis: '' } }, false);
  runtimeInput(root, 'record', { ...report, quality: points(11) }, false);
  runtimeInput(root, 'record', { ...report, quality: points(7) });
  assert.equal(command(root, ['stop']).action, 'improve');
  assert.match(runtimeInput(root, 'record', { ...report, quality: { ...points(7), possible: 8 } }, false), /rubric point total/);
  command(root, approveRuntime, false);
  command(root, suggest, false);
  runtimeInput(root, 'record', report);
  const risk = command(root, ['risk', 'add', '--title', 'Lost data', '--severity', 'high', '--mitigation', 'Verify persistence']);
  assert.equal(command(root, ['stop']).action, 'blocked');
  command(root, ['risk', 'resolve', '--id', risk.id, '--reason', 'Examined saved draft']);
  runtimeInput(root, 'record', report);
  const before = command(root, ['stop']);
  assert.equal(before.action, 'review');
  assert.equal(before.quality.target, 80);
  assert.equal(before.quality.assessment.score, 80);
  command(root, approveRuntime);
  const approved = command(root, ['status']);
  command(root, [...suggest, '--estimate', '80'], false);
  command(root, [...suggest, '--estimate', '90']);
  const final = command(root, ['status']);
  assert.equal(final.workRevision, approved.workRevision);
  assert.deepEqual(final.milestones[0].tasks, approved.milestones[0].tasks);
  assert.deepEqual(final.milestones[0].review, approved.milestones[0].review);
  const stop = command(root, ['stop']);
  assert.equal(stop.action, 'move-on');
  assert.deepEqual(stop.optional.estimate, { from: 80, to: 90, projected: true, metric: rubric.metric });
  assert.equal(command(root, ['next']).action, 'complete-milestone');
  assert.deepEqual(command(root, ['status']), final);
  assert.equal(command(root, ['milestone', 'complete', '--id', state.milestones[0].id]).status, 'completed');
  assert.equal(command(root, ['stop']).action, 'idle');
  assert.equal(command(root, ['next']).action, 'idle');
});

test('runtime treats a missing executable as an environment blocker', t => {
  const root = fixture(t), state = onboard(root);
  const check = command(root, ['check', 'add', '--name', 'Device test', '--command', JSON.stringify([path.join(root, 'missing-tool')])]);
  runtimeInput(root, 'set', { scenarios: [{ ...primary, checkId: check.id }] });
  assert.equal(command(root, ['stop']).action, 'continue');
  finishTasks(root, state);
  assert.equal(command(root, ['verify'], false)[0].status, 'blocked');
  assert.equal(command(root, ['stop']).action, 'blocked');
  command(root, approveRuntime, false);
});

test('stopping pauses below target on low gains or exhausted attempts without declaring success', t => {
  for (const [status, maxAttempts] of [['plateau', 5], ['budget', 3]]) {
    const root = fixture(t), state = onboard(root);
    runtimeInput(root, 'set', { quality: { method: 'measured', metric: 'Share of sampled queries with a helpful suggestion', target: 85, maxAttempts } });
    finishTasks(root, state);
    command(root, ['gate', 'waive', '--reason', 'Manual query sample']);
    assert.equal(command(root, ['stop']).action, 'assess');
    for (const score of [70, 70, 71, 72]) {
      fs.writeFileSync(path.join(root, 'search.js'), `export const build = ${score};`);
      runtimeInput(root, 'record', { quality: { earned: score, possible: 100, basis: 'Same 100 sampled queries' } });
    }
    const result = command(root, ['stop']);
    assert.equal(result.action, 'pause');
    assert.equal(result.quality.status, status);
    assert.equal(result.quality.attempts, 3);
    assert.equal(command(root, ['next']).action, 'pause');
    command(root, approveRuntime, false);
    command(root, ['milestone', 'complete', '--id', state.milestones[0].id], false);
  }
});

test('system lookup opens selected categories only and saves a reusable, source-linked document once', t => {
  const root = fixture(t), kit = path.join(root, 'kit'), project = path.join(root, 'External');
  // Exercise an independent toolkit without mutating the real shared library.
  for (const dir of ['bin', 'src', 'config', 'package.json']) fs.cpSync(path.resolve(path.dirname(cli), '..', dir), path.join(kit, dir), { recursive: true });
  for (const dir of ['templates/skills', 'library/unrelated']) fs.mkdirSync(path.join(kit, dir), { recursive: true });
  fs.writeFileSync(path.join(kit, 'library/categories.json'), '{"unrelated":["other"]}');
  fs.writeFileSync(path.join(kit, 'library/unrelated/broken.json'), '{');
  fs.mkdirSync(project);
  const local = (at, args, success = true) => {
    const run = spawnSync(process.execPath, [path.join(kit, 'bin/flow.js'), ...args, '--project', at], { encoding: 'utf8' });
    assert.equal(run.status === 0, success, run.stderr || run.stdout);
    return success ? JSON.parse(run.stdout) : run.stderr;
  };
  const draft = file => ['systems', 'draft', '--category', 'scheduling', '--file', file];
  for (const file of ['../kit/package.json', '.env', 'private/readme.md']) local(project, draft(file), false);
  const file = path.join(project, 'slots.js');
  fs.writeFileSync(file, 'export const slots = 2;');
  const doc = { ...local(project, draft('slots.js')), id: 'slots', title: 'Calendar slots', terms: ['availability calendar'],
    problem: 'Find open slots', approach: 'Use intervals', dependencies: 'Time zones', avoid: 'Overlaps',
    verify: 'Test midnight', evidence: 'Inspected slots.js', permission: 'adapt' };
  const src = path.join(root, 'system.json');
  fs.writeFileSync(src, JSON.stringify(doc));
  const save = ['systems', 'save', '--source', src, '--actor', 'curator'];
  fs.appendFileSync(file, '// drift');
  assert.match(local(project, save, false), /source changed/);
  fs.writeFileSync(file, 'export const slots = 2;');
  const saved = local(project, save);
  assert.equal(saved.document, 'library/scheduling/slots.json');
  assert.ok(!JSON.stringify(saved).includes(root));
  assert.match(local(project, save, false), /exists/);
  const found = local(project, ['systems', 'search', '--query', 'Add an availability calendar']);
  assert.deepEqual(found.categories, ['scheduling']);
  assert.equal(found.results[0].source, 'unverified');
  assert.deepEqual(found.warnings, []);
  assert.equal(local(project, ['systems', 'search', '--category', 'unrelated']).warnings.length, 1);
  local(project, ['systems', 'search', '--category', '../'], false);
  const target = path.join(root, 'consumer');
  fs.mkdirSync(target);
  const state = onboard(target);
  const task = local(target, ['task', 'add', '--title', 'Build availability calendar', '--role', 'code',
    '--milestone', state.milestones[0].id, '--requirement', state.requirements[0].id]);
  const start = ['task', 'start', '--id', task.id, '--actor', 'builder', '--reuse', 'adapt:scheduling/slots', '--reason', 'Adjust for local time'];
  local(target, start, false);
  assert.equal(local(target, [...start, '--source-project', project]).reuse.decision, 'adapt');
  fs.appendFileSync(file, '// drift');
  local(target, [...start, '--source-project', project], false);
  assert.equal(fs.existsSync(path.join(target, 'slots.js')), false);
});

test('system lookup runs before task execution, keeps no-match work simple and preserves the reuse choice', t => {
  const root = fixture(t), state = onboard(root), m = state.milestones[0];
  const add = title => command(root, ['task', 'add', '--milestone', m.id, '--title', title, '--role', 'code', '--requirement', state.requirements[0].id]);
  const task = add('Add RTL and speech-to-text support');
  finishTasks(root, state);
  const prior = command(root, ['status']);
  assert.equal(prior.milestones[0].tasks[0].reuse.decision, 'no-match');
  const pending = command(root, ['next']);
  assert.equal(pending.task.id, task.id);
  assert.deepEqual(pending.reuse.categories, ['speech', 'interface']);
  assert.equal(pending.reuse.results.length, 2);
  assert.deepEqual(command(root, ['status']), prior);
  const start = ['task', 'start', '--id', task.id, '--actor', 'builder'];
  assert.match(command(root, start, false), /Review prior systems/);
  command(root, [...start, '--reuse', 'skip'], false);
  command(root, [...start, '--reuse', 'adapt:interface/logical-rtl', '--reason', 'Copy unapproved code'], false);
  const reuse = command(root, [...start, '--reuse', 'pattern:interface/logical-rtl', '--reason', 'Apply first strong direction with native web APIs']).reuse;
  assert.equal(reuse.decision, 'pattern');
  assert.equal(reuse.project, 'Example interface');
  assert.match(reuse.sha256, /^[a-f0-9]{64}$/);
  command(root, ['task', 'done', '--id', task.id, '--actor', 'builder', '--evidence', 'Mixed text copied without reversal']);
  const candidates = command(root, ['systems', 'discover', '--category', 'speech']);
  assert.equal(candidates.count, 1);
  assert.equal(candidates.candidates[0].task, task.id);
  assert.ok(!JSON.stringify(candidates).includes('Mixed text copied'));
  fs.writeFileSync(path.join(root, 'editor.js'), 'export const dir = "auto";');
  const draft = command(root, ['systems', 'draft', '--category', 'speech', '--task', task.id, '--file', 'editor.js']);
  assert.equal(draft.sourceTask, task.id);
  assert.equal(draft.title, task.title);
  assert.equal(draft.evidence, '');
  assert.ok(draft.terms.includes('speech to text'));
  command(root, ['task', 'reopen', '--id', task.id, '--reason', 'Recheck rendering']);
  assert.equal(command(root, ['next']).task.reuse, undefined);
  const skipped = command(root, [...start, '--reuse', 'skip', '--reason', 'Feature provided natively by the platform']);
  assert.equal(skipped.reuse.decision, 'skip');
  assert.equal(command(root, ['status']).activity.filter(e => e.action === 'task.reuse-checked' && e.detail.id === task.id).length, 2);
});

test('system lookup also uses detailed task context and validates explicit categories', t => {
  const f = detailedFixture(t);
  f.plan.tasks[0].context = 'Support a monthly report in Excel';
  f.publishPlan();
  assert.equal(command(f.root, ['next']).reuse.results[0].project, 'Example reporting');
  const start = ['task', 'start', '--id', f.plan.tasks[0].taskId, ...executor];
  command(f.root, [...start, '--category', '../escape'], false);
  const task = command(f.root, [...start, '--reuse', 'pattern:reporting/monthly-workbook', '--reason', 'Preserve manual changes']);
  assert.equal(task.reuse.system, 'reporting/monthly-workbook');
  assert.equal(command(f.root, ['next']).action, 'resume-task');
});

const exampleIdeas = () => JSON.parse(fs.readFileSync(new URL('../examples/loop-comparison.json', import.meta.url)));

test('creative suggestions share only category matches and selected knowledge without onboarding or writes', t => {
  const root = fixture(t);
  const brief = command(root, ['ideas', 'brief', '--query', 'Show lesson progress', '--lenses', 'games,ux']);
  assert.equal(brief.systems.results[0].id, 'learning/progress-map');
  assert.deepEqual(Object.keys(brief.principles), ['games', 'ux']);
  assert.equal(command(root, ['route', 'suggest']).access, 'read-only');
  command(root, ['ideas', 'brief', '--lenses', 'unknown'], false);
  const example = exampleIdeas();
  const result = spawnSync(process.execPath, [cli, 'ideas', 'evaluate', '--source', '-', '--project', root], { input: JSON.stringify(example), encoding: 'utf8' });
  assert.equal(result.status, 0, result.stderr);
  const evaluated = JSON.parse(result.stdout);
  assert.equal(evaluated.creative.score, 90);
  assert.equal(evaluated.standard.score, 85);
  assert.equal(evaluated.reason, 'satisfied');
  assert.equal(evaluated.recommend, 'creative');
  assert.deepEqual(fs.readdirSync(root), []);
});

test('creative skills install and sync independently without exporting unrelated skills', t => {
  const root = fixture(t);
  onboard(root);
  for (const name of ['flow-review', 'creative-thinker', 'compare-prototypes']) command(root, ['skill', 'add', '--name', name]);
  for (const name of ['creative-thinker', 'compare-prototypes']) {
    const synced = command(root, ['skill', 'sync', '--host', 'claude', '--name', name]);
    assert.deepEqual(synced.files, ['.claude/skills/' + name + '/SKILL.md']);
  }
  assert.ok(!fs.existsSync(path.join(root, '.claude/skills/flow-review')));
  command(root, ['skill', 'sync', '--host', 'claude', '--name', 'unknown'], false);
});

test('creative exploration stops on satisfaction, a budget, diminishing returns or no meaningful gap', () => {
  const example = exampleIdeas();
  const round = example.rounds[0];
  example.rounds.push(structuredClone(round));
  assert.throws(() => evaluateIdeas(example), /already stopped/);
  example.rounds.pop();
  for (const c of round.candidates) c.ratings = { value: 3, originality: 2, feasibility: 3, clarity: 3, relevance: 3 };
  assert.equal(evaluateIdeas(example).reason, 'no-actionable-gap');
  round.gap = 'Reduce the cost of the new interaction';
  assert.equal(evaluateIdeas(example).reason, 'refine');
  const second = structuredClone(round);
  for (const c of second.candidates) { c.title += ' revised'; c.summary += ' Use one control.'; }
  example.rounds.push(second);
  assert.equal(evaluateIdeas(example).reason, 'low-gain');
  assert.equal(evaluateIdeas(example).recommend, 'standard');
  second.candidates[0].ratings.value = 4;
  assert.equal(evaluateIdeas(example).reason, 'round-limit');
  second.tokens = 1190;
  assert.equal(evaluateIdeas(example).reason, 'token-budget');
  second.tokens++;
  assert.throws(() => evaluateIdeas(example), /token budget/);
  example.rounds.push(second);
  assert.throws(() => evaluateIdeas(example), /one or two/);
  example.rounds = [round];
  for (const c of round.candidates) c.eligible = false;
  example.standard.eligible = false;
  delete round.gap;
  assert.equal(evaluateIdeas(example).recommend, 'neither');
  assert.equal(evaluateIdeas(example).creative, null);
  round.candidates[0].ratings.value = 7;
  assert.throws(() => evaluateIdeas(example), /Rate value/);
  round.candidates.pop();
  assert.throws(() => evaluateIdeas(example), /three candidates/);
});

test('paired prototypes escape input, validate both paths, protect existing files and require eligible finalists', t => {
  const root = fixture(t);
  const example = exampleIdeas(), src = path.join(root, 'pair.json');
  const build = (out, success = true) => {
    fs.writeFileSync(src, JSON.stringify(example));
    return command(root, ['prototype', 'build', '--source', src, '--out', out], success);
  };
  const name = 'preview/pair.html';
  const original = build(name);
  const html = fs.readFileSync(original.file, 'utf8');
  assert.match(html, /Predict the landing/);
  assert.equal(html, fs.readFileSync(new URL('../examples/loop-comparison.html', import.meta.url), 'utf8'));
  build(name, false);
  build('../unsafe.html', false);
  build('unsafe.js', false);
  example.preview.prompt = '</script><img src=x onerror=alert(1)>';
  const safe = fs.readFileSync(build('escaped.html').file, 'utf8');
  assert.doesNotMatch(safe, /<img src=x/);
  const b = example.preview.creative;
  b.screens[0].actions[0].to = 99;
  assert.match(build('invalid.html', false), /target/);
  b.screens[0].actions[0].to = 0;
  assert.match(build('invalid.html', false), /unreachable/);
  b.screens[0].actions[0].to = 1;
  b.screens.at(-1).actions = [{ label: 'Again', to: 0 }];
  assert.match(build('invalid.html', false), /path to completion/);
  example.standard.eligible = false;
  assert.match(build('invalid.html', false), /two eligible/);
  assert.ok(!fs.existsSync(path.join(root, '.flow')));
});

test('import preserves files and resumes actual current task', t => {
  const root = fixture(t);
  fs.writeFileSync(path.join(root, 'app.js'), 'export const result = 42;');
  fs.writeFileSync(path.join(root, 'AGENTS.md'), 'Existing rules.\n');
  const state = onboard(root);
  assert.equal(state.assessment.stage, 'implementation-present');
  assert.equal(fs.readFileSync(path.join(root, 'app.js'), 'utf8'), 'export const result = 42;');
  assert.equal(fs.readFileSync(path.join(root, 'AGENTS.md'), 'utf8'), 'Existing rules.\n');
  const first = command(root, ['next']);
  command(root, ['task', 'start', '--id', first.task.id, '--actor', 'codex']);
  assert.equal(command(root, ['next']).action, 'resume-task');
  assert.match(command(root, ['import', '--path', root, '--goal', 'Another goal'], false), /already has a harness/);
});

test('new creates a harness and rejects an existing path', t => {
  const parent = fixture(t), root = path.join(parent, 'new-project');
  const state = command(parent, ['new', '--path', root, '--name', 'Example', '--goal', 'Build a useful tool']);
  assert.equal(state.mode, 'new');
  assert.equal(state.assessment.stage, 'empty');
  assert.match(fs.readFileSync(path.join(root, '.flow/AGENTS.md'), 'utf8'), /one observable outcome per task.*executionEffort/);
  assert.match(command(parent, ['new', '--path', root, '--name', 'Example', '--goal', 'Again'], false), /already exists/);
});

test('analysis does not execute package scripts and excludes likely secrets', t => {
  const root = fixture(t);
  fs.writeFileSync(path.join(root, 'package.json'), JSON.stringify({ scripts: { test: 'touch should-not-exist' } }));
  fs.writeFileSync(path.join(root, '.env'), 'API_KEY=private');
  const result = analyze(root);
  assert.equal(result.checks[0].enabled, false);
  assert.ok(!result.files.includes('.env'));
  assert.ok(!fs.existsSync(path.join(root, 'should-not-exist')));
});

test('gate requires acceptance tasks, validation, distinct review, and rejects stale evidence', t => {
  const root = fixture(t), state = onboard(root), mid = state.milestones[0].id;
  command(root, ['milestone', 'complete', '--id', mid], false);
  finishTasks(root, state);
  command(root, ['gate', 'review', '--reviewer', 'builder', '--verdict', 'approve', '--notes', 'Reviewed'], false);
  command(root, ['gate', 'review', '--reviewer', 'reviewer', '--verdict', 'approve', '--notes', 'Reviewed'], false);
  command(root, ['check', 'add', '--name', 'Smoke', '--command', JSON.stringify([process.execPath, '-e', 'process.exit(0)'])]);
  assert.equal(command(root, ['verify'])[0].status, 'passed');
  command(root, ['gate', 'review', '--reviewer', 'reviewer', '--verdict', 'approve', '--notes', 'Verified acceptance']);
  assert.equal(command(root, ['gate', 'show']).ready, true);
  assert.equal(command(root, ['next']).action, 'complete-milestone');
  fs.writeFileSync(path.join(root, 'changed.js'), 'new behavior');
  assert.equal(command(root, ['next']).action, 'verify');
  assert.equal(command(root, ['gate', 'show']).ready, false);
  command(root, ['milestone', 'complete', '--id', mid], false);
  command(root, ['verify']);
  command(root, ['gate', 'review', '--reviewer', 'reviewer', '--verdict', 'approve', '--notes', 'Rechecked acceptance']);
  assert.equal(command(root, ['milestone', 'complete', '--id', mid]).status, 'completed');
});

test('failing checks preserve evidence and cannot be waived', t => {
  const root = fixture(t); onboard(root);
  command(root, ['check', 'add', '--name', 'Fail', '--command', JSON.stringify([process.execPath, '-e', 'console.error("failure evidence"); process.exit(2)'])]);
  const [run] = command(root, ['verify'], false);
  assert.equal(run.exitCode, 2);
  assert.match(fs.readFileSync(path.join(root, run.logPath), 'utf8'), /failure evidence/);
  command(root, ['gate', 'waive', '--reason', 'skip failure'], false);
  assert.equal(command(root, ['status']).runs.length, 1);
});

test('timed-out checks fail instead of hanging', t => {
  const root = fixture(t); onboard(root);
  command(root, ['check', 'add', '--name', 'Timeout', '--timeout', '1', '--command', JSON.stringify([process.execPath, '-e', 'setInterval(() => {}, 1000)'])]);
  assert.equal(command(root, ['verify'], false)[0].status, 'failed');
});

test('check mutations during verification invalidate results', t => {
  const root = fixture(t); onboard(root);
  command(root, ['check', 'add', '--name', 'Mutates', '--command', JSON.stringify([process.execPath, '-e', 'require("node:fs").writeFileSync("app.js", "changed")'])]);
  assert.equal(command(root, ['verify'], false)[0].status, 'stale');
});

test('dependencies and high risks block progression; explicit resolution permits it', t => {
  const root = fixture(t), state = onboard(root), mid = state.milestones[0].id;
  const second = command(root, ['milestone', 'add', '--title', 'Implement', '--depends', mid]);
  command(root, ['milestone', 'start', '--id', second.id], false);
  finishTasks(root, state);
  command(root, ['gate', 'waive', '--reason', 'Planning milestone; manually inspected the requirements and roadmap.']);
  const risk = command(root, ['risk', 'add', '--title', 'Unknown constraint', '--severity', 'high', '--mitigation', 'Investigate']);
  command(root, ['gate', 'review', '--reviewer', 'reviewer', '--verdict', 'approve', '--notes', 'Reviewed'], false);
  command(root, ['risk', 'resolve', '--id', risk.id, '--reason', 'Constraint confirmed']);
  command(root, ['gate', 'review', '--reviewer', 'reviewer', '--verdict', 'approve', '--notes', 'Reviewed acceptance']);
  command(root, ['milestone', 'complete', '--id', mid]);
  assert.equal(command(root, ['next']).ready[0].id, second.id);
  assert.equal(command(root, ['milestone', 'start', '--id', second.id]).status, 'active');
});

test('agent connectors retain user instructions and skill installation is non-destructive', t => {
  const root = fixture(t); onboard(root);
  fs.writeFileSync(path.join(root, 'CLAUDE.md'), 'Keep my instructions.\n');
  fs.writeFileSync(path.join(root, 'AGENTS.md'), 'Before\n<!-- project-flow:start -->\nOld\n<!-- project-flow:end -->\nAfter\n');
  const harness = fs.readFileSync(path.join(root, '.flow/AGENTS.md'), 'utf8');
  assert.ok(harness.includes(requestGuide));
  const first = command(root, ['connect', '--host', 'all']);
  const readHosts = () => first.files.map(file => fs.readFileSync(path.join(root, file), 'utf8'));
  const installed = readHosts();
  for (const host of installed) assert.equal(host.split(requestGuide).length, 2);
  assert.ok(installed[0].startsWith('Before\n') && installed[0].endsWith('\nAfter\n'));
  command(root, ['connect', '--host', 'all']);
  assert.deepEqual(readHosts(), installed);
  const content = fs.readFileSync(path.join(root, 'CLAUDE.md'), 'utf8');
  assert.ok(content.startsWith('Keep my instructions.\n'));
  assert.equal(content.match(/project-flow:start/g).length, 1);
  assert.match(content, /project assessment, feasibility opinions, or choosing the next milestone, read and follow \.agents\/skills\/flow-advisor\/SKILL\.md/);
  const skill = command(root, ['skill', 'add', '--name', 'flow-execute']);
  command(root, ['skill', 'add', '--name', 'flow-execute'], false);
  command(root, ['skill', 'sync', '--host', 'claude']);
  assert.equal(fs.readFileSync(path.join(root, skill.path), 'utf8'), fs.readFileSync(path.join(root, '.claude/skills/flow-execute/SKILL.md'), 'utf8'));
  fs.writeFileSync(path.join(root, '.claude/skills/flow-execute/SKILL.md'), 'Custom skill');
  command(root, ['skill', 'sync', '--host', 'claude'], false);
});

test('blocked tasks require explicit resolution and cannot be completed directly', t => {
  const root = fixture(t), state = onboard(root), task = state.milestones[0].tasks[0];
  command(root, ['task', 'block', '--id', task.id, '--reason', 'Need acceptance criteria']);
  command(root, ['task', 'done', '--id', task.id, '--actor', 'builder', '--evidence', 'Guess'], false);
  command(root, ['task', 'unblock', '--id', task.id]);
  assert.equal(command(root, ['next']).task.id, task.id);
});

test('model recommendations expire and do not invent local complex candidates', () => {
  const catalog = readCatalog();
  assert.equal(recommend(catalog, 'codex', 'standard', Date.parse(catalog.verifiedAt)).stale, false);
  assert.deepEqual(recommend(catalog, 'codex', 'standard', Date.parse(catalog.verifiedAt) + 91 * 86400000).recommendations, []);
  assert.deepEqual(recommend(catalog, 'local', 'complex', Date.parse(catalog.verifiedAt)).recommendations, []);
  assert.throws(() => validateCatalog({ ...catalog, verifiedAt: 'not-a-date' }));
});

test('rework clears completion evidence and returns the task to the next queue', t => {
  const root = fixture(t), state = onboard(root);
  finishTasks(root, state);
  const task = state.milestones[0].tasks[0];
  command(root, ['gate', 'review', '--reviewer', 'reviewer', '--verdict', 'changes-requested', '--notes', 'Missing an acceptance scenario']);
  const reopened = command(root, ['task', 'reopen', '--id', task.id, '--reason', 'Cover the missing scenario']);
  assert.equal(reopened.evidence, null);
  assert.equal(command(root, ['next']).task.id, task.id);
  assert.equal(command(root, ['status']).milestones[0].review, null);
});

test('commands on an uninitialized project do not leave an unusable harness directory', t => {
  const root = fixture(t);
  command(root, ['verify'], false);
  assert.ok(!fs.existsSync(path.join(root, '.flow')));
  assert.equal(onboard(root).schemaVersion, 1);
});

test('failed transactions preserve state and concurrent writers are rejected', async t => {
  const root = fixture(t); onboard(root);
  const before = fs.readFileSync(path.join(root, '.flow/state.json'), 'utf8');
  await assert.rejects(transaction(root, state => { state.name = 'bad'; throw new Error('abort'); }), /abort/);
  assert.equal(fs.readFileSync(path.join(root, '.flow/state.json'), 'utf8'), before);
  await transaction(root, async () => { await assert.rejects(transaction(root, () => {}), /busy/); });
  assert.throws(() => safePath(root, '../escape'), /inside/);
});

const planner = ['--actor', 'planner-session', '--host', 'codex', '--model', 'gpt-6-astra', '--effort', 'high'];
const executor = ['--actor', 'executor-session', '--host', 'codex', '--model', 'gpt-6-luna', '--effort', 'medium'];
const reviewer = ['--reviewer', 'review-session', '--host', 'codex', '--model', 'gpt-6-astra', '--effort', 'medium'];
function detailedFixture(t, publish = true) {
  const root = fixture(t), state = onboard(root), mid = state.milestones[0].id;
  fs.writeFileSync(path.join(root, 'app.js'), 'export const existing = true;');
  command(root, ['milestone', 'mode', '--id', mid, '--mode', 'detailed', '--reason', 'Use the planning/execution handoff']);
  const check = command(root, ['check', 'add', '--name', 'Smoke', '--command', JSON.stringify([process.execPath, '-e', 'process.exit(0)'])]);
  const roadmap = { goals: ['Maintain existing behavior'], architecture: 'Extend the existing module', constraints: ['No new dependencies'], milestones: ['Add a scoped feature'], risks: [] };
  const roadmapFile = path.join(root, '.flow/roadmap-input.json');
  fs.writeFileSync(roadmapFile, JSON.stringify(roadmap));
  const plan = command(root, ['plan', 'template', '--milestone', mid]);
  Object.assign(plan, { objective: 'Implement the tested increment', approach: 'Reuse the existing module', inspectedFiles: ['app.js'], inspectionNotes: 'Inspected the existing export and its call sites.' });
  for (const [i, task] of plan.tasks.entries()) Object.assign(task, {
    executionTier: 'budget', modelReason: 'Bounded change with explicit acceptance criteria',
    outcome: `Observable outcome ${i}`, context: 'Preserve existing exported behavior', files: ['app.js'], scope: ['Implement the selected behavior'], nonGoals: ['No framework rewrite'], decisions: ['Reuse the module'], acceptanceCriteria: ['Existing callers still succeed'], edgeCases: ['Empty input is handled'], validation: [{ checkId: check.id, expected: 'Exit code zero' }], escalationConditions: ['The interface needs to change'], dependsOn: i ? [plan.tasks[0].taskId] : []
  });
  const planFile = path.join(root, '.flow/plan-input.json');
  const save = () => fs.writeFileSync(planFile, JSON.stringify(plan));
  save();
  const publishPlan = (success = true, actor = planner) => { save(); return command(root, ['plan', 'set', '--milestone', mid, '--source', planFile, ...actor], success); };
  if (publish) {
    command(root, ['roadmap', 'set', '--source', roadmapFile, ...planner]);
    publishPlan();
  }
  return { root, state, mid, plan, planFile, roadmapFile, check, publishPlan };
}
function completeDetailed(root, taskId) {
  command(root, ['task', 'start', '--id', taskId, ...executor]);
  command(root, ['task', 'done', '--id', taskId, '--actor', 'executor-session', '--evidence', 'Confirmed the task acceptance and validation expectations.']);
}

test('runtime combines a detailed plan, a registered check and manual evidence without inventing a score', t => {
  const f = detailedFixture(t);
  const commandLine = [process.execPath, 'save.js', '  '];
  const check = command(f.root, ['check', 'add', '--name', 'Reject blank drafts', '--command', JSON.stringify(commandLine)]);
  const edge = { id: 'empty', case: 'edge', action: 'Submit an empty draft', expected: 'Rejected', surface: 'cli', checkId: check.id, outputIncludes: 'Rejected' };
  runtimeInput(f.root, 'set', { level: 3, scenarios: [primary, edge] });
  fs.writeFileSync(path.join(f.root, 'save.js'), 'console.log(process.argv[2].trim() ? "Saved" : "Rejected");');
  for (const task of f.plan.tasks) completeDetailed(f.root, task.taskId);
  command(f.root, ['verify']);
  const review = ['gate', 'review', '--verdict', 'approve', '--notes', 'Both cases passed', ...reviewer];
  command(f.root, review, false);
  runtimeInput(f.root, 'record', { observations: [save] });
  const result = command(f.root, ['runtime', 'show']);
  assert.deepEqual(result.scenarios.map(s => s.source), ['observer', 'check']);
  assert.equal(result.quality, null);
  command(f.root, review);
  const suggest = ['stop', 'suggest', '--title', 'Keyboard save', '--reason', 'Shortens the repetitive save action', '--effort', 'Small', '--actor', 'observer'];
  command(f.root, [...suggest, '--estimate', '90'], false);
  command(f.root, suggest);
  assert.equal(command(f.root, ['stop']).optional.title, 'Keyboard save');
  command(f.root, ['verify']);
  assert.equal(command(f.root, ['stop']).optional, undefined);
  assert.equal(command(f.root, ['next']).action, 'record-runtime');
});

test('detailed execution requires a complete grounded plan and planner attribution', t => {
  const f = detailedFixture(t, false), id = f.plan.tasks[0].taskId;
  assert.equal(command(f.root, ['next']).action, 'plan-project');
  command(f.root, ['task', 'start', '--id', id, ...executor], false);
  f.publishPlan(false);
  command(f.root, ['roadmap', 'set', '--source', f.roadmapFile, ...executor], false);
  command(f.root, ['roadmap', 'set', '--source', f.roadmapFile, ...planner]);
  const criteria = f.plan.tasks[0].acceptanceCriteria;
  f.plan.tasks[0].acceptanceCriteria = [];
  assert.match(f.publishPlan(false), /acceptanceCriteria/);
  f.plan.tasks[0].acceptanceCriteria = criteria;
  f.publishPlan(false, executor);
  f.plan.inspectedFiles = ['missing.js']; f.publishPlan(false);
  f.plan.inspectedFiles = ['app.js'];
  const published = f.publishPlan();
  assert.equal(published.author.model, 'gpt-6-astra');
  assert.equal(published.inspectedFiles[0].sha256.length, 64);
  const handoff = command(f.root, ['next']);
  assert.equal(handoff.model.model, 'gpt-6-luna');
  assert.equal(handoff.handoff.contract.outcome, f.plan.tasks[0].outcome);
});

test('Astra to Luna to Astra lifecycle enforces dependencies and records reported models', t => {
  const f = detailedFixture(t), [a, b] = f.plan.tasks;
  command(f.root, ['task', 'start', '--id', b.taskId, ...executor], false);
  command(f.root, ['task', 'start', '--id', a.taskId, '--actor', 'executor-session'], false);
  command(f.root, ['task', 'start', '--id', a.taskId, ...planner], false);
  completeDetailed(f.root, a.taskId);
  assert.equal(command(f.root, ['next']).task.id, b.taskId);
  completeDetailed(f.root, b.taskId);
  command(f.root, ['verify']);
  command(f.root, ['gate', 'review', '--verdict', 'approve', '--notes', 'Acceptance reviewed', '--reviewer', 'other', '--host', 'codex', '--model', 'gpt-6-luna', '--effort', 'medium'], false);
  command(f.root, ['gate', 'review', '--verdict', 'approve', '--notes', 'Acceptance reviewed', ...reviewer]);
  const milestone = command(f.root, ['milestone', 'complete', '--id', f.mid]);
  assert.equal(milestone.review.model.model, 'gpt-6-astra');
  assert.equal(milestone.tasks[0].execution.model, 'gpt-6-luna');
  assert.equal(milestone.tasks[0].execution.selfReported, true);
});

test('escalation blocks execution until planner publishes a resolution', t => {
  const f = detailedFixture(t), id = f.plan.tasks[0].taskId;
  command(f.root, ['task', 'start', '--id', id, ...executor]);
  command(f.root, ['task', 'escalate', '--id', id, '--actor', 'executor-session', '--reason', 'Interface mismatch', '--evidence', 'Existing API requires a different argument']);
  const next = command(f.root, ['next']);
  assert.equal(next.action, 'plan-milestone');
  assert.equal(next.model.model, 'gpt-6-astra');
  assert.equal(next.escalations[0].reason, 'Interface mismatch');
  command(f.root, ['task', 'unblock', '--id', id], false);
  assert.match(f.publishPlan(false), /Resolution/);
  f.plan.resolutions[id] = 'Use an adapter inside the existing service';
  f.plan.tasks[0].decisions = ['Adapt the interface without changing callers'];
  assert.equal(f.publishPlan().revision, 2);
  assert.equal(command(f.root, ['next']).action, 'start-task');
  const state = command(f.root, ['status']);
  assert.equal(state.milestones[0].tasks[0].escalation.status, 'resolved');
  assert.equal(state.activity.filter(e => e.action === 'plan.published').length, 2);
});

test('roadmap changes stale plans and active execution cannot be replanned silently', t => {
  const f = detailedFixture(t), id = f.plan.tasks[0].taskId;
  command(f.root, ['task', 'start', '--id', id, ...executor]);
  assert.match(f.publishPlan(false), /Pause/);
  command(f.root, ['roadmap', 'set', '--source', f.roadmapFile, ...planner], false);
  command(f.root, ['task', 'block', '--id', id, '--reason', 'Pause for updated requirements']);
  command(f.root, ['roadmap', 'set', '--source', f.roadmapFile, ...planner]);
  assert.equal(command(f.root, ['next']).action, 'plan-milestone');
  f.publishPlan();
  command(f.root, ['task', 'unblock', '--id', id]);
  assert.equal(command(f.root, ['next']).action, 'start-task');
});

test('plan validation rejects cycles, duplicate tasks, unsafe paths and unknown checks', t => {
  const f = detailedFixture(t), first = f.plan.tasks[0];
  first.dependsOn = [f.plan.tasks[1].taskId]; assert.match(f.publishPlan(false), /cycle/);
  first.dependsOn = [];
  const second = f.plan.tasks[1]; f.plan.tasks[1] = first; f.publishPlan(false); f.plan.tasks[1] = second;
  first.files = ['../outside.js']; f.publishPlan(false); first.files = ['app.js'];
  first.validation = [{ checkId: 'C-missing', expected: 'Pass' }]; f.publishPlan(false);
  assert.equal(command(f.root, ['plan', 'show', '--milestone', f.mid]).revision, 1);
});

test('reopening a prerequisite clears dependent completion and retains its evidence in history', t => {
  const f = detailedFixture(t), [a, b] = f.plan.tasks;
  completeDetailed(f.root, a.taskId); completeDetailed(f.root, b.taskId);
  command(f.root, ['task', 'reopen', '--id', a.taskId, '--reason', 'Correct the prerequisite behavior']);
  const state = command(f.root, ['status']);
  assert.equal(state.milestones[0].tasks[1].status, 'todo');
  assert.equal(state.milestones[0].tasks[1].evidence, null);
  assert.ok(state.activity.some(e => e.action === 'task.dependency-reopened' && e.detail.previousEvidence));
  command(f.root, ['task', 'start', '--id', b.taskId, ...executor], false);
});

test('intentional model exceptions are recorded and routing supports future local hosts', t => {
  const f = detailedFixture(t), id = f.plan.tasks[0].taskId;
  const started = command(f.root, ['task', 'start', '--id', id, ...planner, '--override-reason', 'Executor unavailable; explicitly use the current planner for this task']);
  assert.ok(started.execution.overrideReason);
  command(f.root, ['task', 'block', '--id', id, '--reason', 'Switching host']);
  const profile = command(f.root, ['routing', 'show']);
  profile.executor = { host: 'my-local-agent', model: 'tested-local-model', effort: 'default', allowedEfforts: ['default'] };
  const file = path.join(f.root, '.flow/routing-input.json'); fs.writeFileSync(file, JSON.stringify(profile));
  command(f.root, ['routing', 'set', '--source', file, '--reason', 'Use the evaluated local executor']);
  command(f.root, ['task', 'unblock', '--id', id]);
  assert.equal(command(f.root, ['next']).model.host, 'my-local-agent');
});

test('new implementation milestones default to detailed while old state remains usable', t => {
  const root = fixture(t), state = onboard(root);
  assert.equal(command(root, ['milestone', 'add', '--title', 'Implementation']).planningMode, 'detailed');
  assert.equal(command(root, ['milestone', 'add', '--title', 'Small fix', '--mode', 'lightweight']).planningMode, 'lightweight');
  delete state.routing; delete state.milestones[0].planningMode;
  fs.writeFileSync(path.join(root, '.flow/state.json'), JSON.stringify(state));
  assert.equal(command(root, ['next']).action, 'start-task');
  command(root, ['task', 'start', '--id', state.milestones[0].tasks[0].id, '--actor', 'legacy']);
});

test('replanning templates preserve completed contracts and reject silent changes to them', t => {
  const f = detailedFixture(t), a = f.plan.tasks[0];
  completeDetailed(f.root, a.taskId);
  const template = command(f.root, ['plan', 'template', '--milestone', f.mid]);
  assert.equal(template.tasks[0].outcome, a.outcome);
  assert.deepEqual(template.inspectedFiles, ['app.js']);
  assert.equal(f.publishPlan().revision, 2);
  f.plan.tasks[0].scope.push('Unreviewed change');
  assert.match(f.publishPlan(false), /Reopen/);
});

test('uncovered tasks and removed validation checks block execution', t => {
  const f = detailedFixture(t), task = f.plan.tasks[0];
  command(f.root, ['check', 'remove', '--id', f.check.id]);
  assert.match(command(f.root, ['next']).blockers.join(' '), /removed check/);
  command(f.root, ['task', 'start', '--id', task.taskId, ...executor], false);
  command(f.root, ['task', 'add', '--milestone', f.mid, '--title', 'New requirement path', '--role', 'code', '--requirement', f.state.requirements[0].id]);
  assert.match(command(f.root, ['next']).blockers.join(' '), /all tasks/);
});

test('rejected acceptance review returns to the strong planner', t => {
  const f = detailedFixture(t);
  for (const task of f.plan.tasks) completeDetailed(f.root, task.taskId);
  command(f.root, ['gate', 'review', '--verdict', 'changes-requested', '--notes', 'Acceptance boundary is not covered', ...reviewer]);
  const next = command(f.root, ['next']);
  assert.equal(next.action, 'address-review');
  assert.equal(next.model.model, 'gpt-6-astra');
  assert.match(next.notes, /boundary/);
});

function researchFixture() {
  const date = new Date().toISOString().slice(0, 10);
  return {
    verifiedAt: date, reviewAfterDays: 30,
    project: { stack: 'Node.js', complexity: 'CLI state transitions', budget: 'Economical execution', privacy: 'Local project', hardware: 'Cloud inference permitted', availableHosts: ['codex'] },
    sources: [{ id: 'S1', kind: 'official', url: 'https://example.com/official-models', accessedAt: date, finding: 'Synthetic test evidence', limitations: 'Fixture only, not real research' }],
    coverage: { official: 'Fixture source', benchmark: 'No matching controlled benchmark in this fixture', community: 'Not available in this fixture' },
    recommendations: Object.fromEntries(Object.entries(defaultRouting).map(([phase, p]) => [phase, { ...p, reason: 'Candidate for this project role', confidence: 'medium', sourceIds: ['S1'], alternatives: ['Retain the previous model until project trials pass'] }])),
    plannerRationale: 'Prioritize reasoning quality for the planner within the available host', trials: [], limitations: ['No project trial has run']
  };
}
function applyTestResearch(root) {
  const report = researchFixture();
  const file = path.join(root, '.flow/research-input.json');
  fs.writeFileSync(file, JSON.stringify(report));
  command(root, ['research', 'set', '--source', file, '--actor', 'researcher']);
  command(root, ['research', 'apply', '--reason', 'Adopt fixture recommendations']);
  return { report, file };
}

test('new onboarding requests research; application changes routing and keeps trials unclaimed', t => {
  const root = fixture(t);
  command(root, ['import', '--path', root, '--goal', 'Research then implement']);
  assert.equal(command(root, ['next']).action, 'research-models');
  const report = researchFixture(), file = path.join(root, '.flow/report.json');
  fs.writeFileSync(file, JSON.stringify(report));
  command(root, ['research', 'set', '--source', file, '--actor', 'researcher']);
  assert.equal(command(root, ['research', 'status']).status, 'apply-required');
  command(root, ['research', 'apply', '--reason', 'Select project candidates']);
  assert.equal(command(root, ['routing', 'show']).strongExecutor.model, 'gpt-6-sol');
  assert.equal(command(root, ['research', 'status']).trialsRecorded, 0);
  assert.equal(command(root, ['next']).action, 'start-task');
});

test('research validates evidence links and expiry without claiming source truth', () => {
  const report = researchFixture();
  assert.equal(validateResearch(report).trials.length, 0);
  const bad = structuredClone(report); bad.recommendations.executor.sourceIds = ['missing'];
  assert.throws(() => validateResearch(bad), /unknown source/);
  const missing = structuredClone(report); delete missing.coverage.community;
  assert.throws(() => validateResearch(missing), /coverage.community/);
  const unavailable = structuredClone(report); unavailable.recommendations.planner.host = 'unavailable';
  assert.throws(() => validateResearch(unavailable), /availability/);
  const future = structuredClone(report); future.verifiedAt = '2999-01-01';
  assert.throws(() => validateResearch(future), /non-future/);
  assert.equal(researchStatus({ researchRequired: true, modelResearch: { ...report, revision: 1 }, researchAppliedRevision: 1 }, Date.parse(report.verifiedAt) + 31 * 86400000).status, 'refresh-required');
});

test('fresh research invalidates prior task assignments until the planner republishes', t => {
  const f = detailedFixture(t);
  command(f.root, ['research', 'require', '--reason', 'Adopt research-based routing']);
  command(f.root, ['task', 'start', '--id', f.plan.tasks[0].taskId, ...executor], false);
  applyTestResearch(f.root);
  assert.match(command(f.root, ['next']).blockers.join(' '), /research changed/);
  f.publishPlan();
  assert.equal(command(f.root, ['next']).model.model, 'gpt-6-luna');
  applyTestResearch(f.root);
  assert.equal(command(f.root, ['next']).action, 'plan-milestone');
});

test('planner can assign Sol directly and start rejects the budget model', t => {
  const f = detailedFixture(t);
  f.plan.tasks[0].executionTier = 'strong';
  f.plan.tasks[0].modelReason = 'Cross-module integration requires more implementation judgment';
  f.publishPlan();
  const id = f.plan.tasks[0].taskId;
  assert.equal(command(f.root, ['next']).model.model, 'gpt-6-sol');
  command(f.root, ['task', 'start', '--id', id, ...executor], false);
  const started = command(f.root, ['task', 'start', '--id', id, '--actor', 'sol-worker', '--host', 'codex', '--model', 'gpt-6-sol', '--effort', 'medium']);
  assert.equal(started.execution.tier, 'strong');
});

test('a planned High effort survives handoff and rejects a Medium start', t => {
  const f = detailedFixture(t);
  const task = f.plan.tasks[0];
  task.executionEffort = 'high';
  assert.match(f.publishPlan(false), /does not allow effort high/);
  task.executionTier = 'strong';
  task.modelReason = 'Responsive layout, keyboard interaction and RTL need coordinated review.';
  f.publishPlan();
  const handoff = command(f.root, ['next']);
  assert.equal(handoff.handoff.contract.executionEffort, 'high');
  assert.equal(handoff.model.effort, 'high');
  assert.deepEqual(handoff.model.allowedEfforts, ['high']);
  const sol = ['--actor', 'sol-worker', '--host', 'codex', '--model', 'gpt-6-sol'];
  assert.match(command(f.root, ['task', 'start', '--id', task.taskId, ...sol, '--effort', 'medium'], false), /\(high\)/);
  const started = command(f.root, ['task', 'start', '--id', task.taskId, ...sol, '--effort', 'high']);
  assert.equal(started.execution.effort, 'high');
  assert.equal(started.execution.overrideReason, null);
});

test('implementation escalation hands Luna work to Sol without revising the contract', t => {
  const f = detailedFixture(t), id = f.plan.tasks[0].taskId;
  command(f.root, ['task', 'start', '--id', id, ...executor]);
  command(f.root, ['task', 'escalate', '--id', id, '--actor', 'executor-session', '--to', 'strong', '--reason', 'Implementation diagnosis needs a stronger executor', '--evidence', 'Test failure persists; requirements and interfaces remain valid']);
  const next = command(f.root, ['next']);
  assert.equal(next.model.model, 'gpt-6-sol');
  assert.equal(next.planRevision, 1);
  assert.equal(next.handoff.contract.executionTier, 'budget');
  assert.ok(next.handoff.implementationHandoff.evidence);
  command(f.root, ['task', 'start', '--id', id, ...executor], false);
  command(f.root, ['task', 'start', '--id', id, '--actor', 'sol-worker', '--host', 'codex', '--model', 'gpt-6-sol', '--effort', 'medium']);
  command(f.root, ['task', 'escalate', '--id', id, '--actor', 'sol-worker', '--to', 'strong', '--reason', 'Again', '--evidence', 'Failure'], false);
  command(f.root, ['task', 'escalate', '--id', id, '--actor', 'sol-worker', '--to', 'planner', '--reason', 'Architecture assumption is wrong', '--evidence', 'The service is not the only entry point']);
  assert.equal(command(f.root, ['next']).model.model, 'gpt-6-astra');
  f.plan.resolutions[id] = 'Use the newly identified shared entry point';
  f.publishPlan();
  assert.equal(command(f.root, ['next']).model.model, 'gpt-6-luna');
});

test('manual routing edits invalidate applied research and running tasks prevent research replacement', t => {
  const f = detailedFixture(t);
  command(f.root, ['research', 'require', '--reason', 'Use researched assignments']);
  const { file } = applyTestResearch(f.root); f.publishPlan();
  const profile = command(f.root, ['routing', 'show']);
  const routingFile = path.join(f.root, '.flow/routing.json'); fs.writeFileSync(routingFile, JSON.stringify(profile));
  command(f.root, ['routing', 'set', '--source', routingFile, '--reason', 'Manual change']);
  assert.equal(command(f.root, ['next']).action, 'research-models');
  command(f.root, ['research', 'apply', '--reason', 'Re-adopt researched policy']);
  command(f.root, ['task', 'start', '--id', f.plan.tasks[0].taskId, ...executor]);
  command(f.root, ['research', 'set', '--source', file, '--actor', 'researcher'], false);
});

test('expired research cannot be applied and incomplete model assignments cannot be published', t => {
  const f = detailedFixture(t);
  command(f.root, ['research', 'require', '--reason', 'Require sourced model choices']);
  const { report, file } = applyTestResearch(f.root);
  delete f.plan.tasks[0].executionTier;
  assert.match(f.publishPlan(false), /executionTier/);
  f.plan.tasks[0].executionTier = 'budget'; f.plan.tasks[0].modelReason = '';
  assert.match(f.publishPlan(false), /modelReason/);
  report.verifiedAt = '2020-01-01'; report.sources[0].accessedAt = '2020-01-01';
  fs.writeFileSync(file, JSON.stringify(report));
  command(f.root, ['research', 'set', '--source', file, '--actor', 'researcher']);
  command(f.root, ['research', 'apply', '--reason', 'Try expired report'], false);
  assert.equal(command(f.root, ['next']).research.status, 'refresh-required');
});
