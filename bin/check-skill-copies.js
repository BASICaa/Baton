#!/usr/bin/env node
// Read-only audit of the shared skill library and its two consumers.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

const flow = fileURLToPath(new URL('../', import.meta.url));
const { values } = parseArgs({ options: { shared: { type: 'string' }, runner: { type: 'string' } } });
if (!values.shared || !values.runner) {
  console.error('Usage: node bin/check-skill-copies.js --shared <Agent Workflows> --runner <Agent-flow>');
  process.exit(2);
}
const issues = [];
const standalone = [];
const adapted = [];
function skills(directory) {
  return new Map(fs.readdirSync(directory, { withFileTypes: true })
    .filter(entry => entry.isDirectory() && fs.existsSync(path.join(directory, entry.name, 'SKILL.md')))
    .map(entry => [entry.name, path.join(directory, entry.name)]));
}
function files(directory, prefix = '') {
  return fs.readdirSync(directory, { withFileTypes: true }).flatMap(entry => {
    const relative = prefix + entry.name;
    if (entry.isDirectory()) return files(path.join(directory, entry.name), relative + '/');
    return [relative];
  });
}
function compare(label, left, right) {
  if (!left || !right) { issues.push(label + ' missing copy'); return; }
  for (const relative of new Set([...files(left), ...files(right)])) {
    const a = path.join(left, relative), b = path.join(right, relative);
    if (!fs.existsSync(a) || !fs.existsSync(b) || !fs.readFileSync(a).equals(fs.readFileSync(b))) {
      issues.push(label + '/' + relative);
    }
  }
}
const read = file => fs.readFileSync(file, 'utf8').replaceAll('\r\n', '\n').trim();
// Flow's portable Clear Work edition embeds these references in its single-file format.
function portable(source) {
  let main = read(path.join(source, 'SKILL.md'));
  const sections = [];
  for (const [stem, title] of [['methods', 'Methods and sources'], ['examples', 'Worked examples']]) {
    const ref = 'references/' + stem + '.md';
    main = main.replaceAll('(' + ref + ')', '(#' + title.toLowerCase().replaceAll(' ', '-') + ')');
    const body = read(path.join(source, ref)).split('\n').slice(1).join('\n').trim()
      .replaceAll('[glossary.tsv](glossary.tsv)', '[contextual glossary](#contextual-glossary)');
    sections.push('## ' + title + '\n\n' + body);
  }
  const glossary = path.join(source, 'references/glossary.tsv');
  if (fs.existsSync(glossary)) {
    const rows = read(glossary).split('\n').map(line => line.split('\t'));
    rows.splice(1, 0, rows[0].map(() => '---'));
    sections.push('## Contextual glossary\n\n' + rows.map(row => '| ' + row.join(' | ') + ' |').join('\n'));
  }
  return [main, ...sections].join('\n\n');
}
const shared = skills(path.join(values.shared, '.agents/skills'));
const runner = skills(path.join(values.runner, '.agents/.skills'));
const mirror = skills(path.join(values.runner, '.claude/.skills'));
const templates = skills(path.join(flow, 'templates/skills'));
const installed = skills(path.join(flow, '.agents/skills'));
const exported = skills(path.join(flow, '.claude/skills'));
// These runner specialists currently ship only in canonical discovery.
const canonicalOnly = new Set(['blender-executor', 'creative-deployment', 'creative-performance-audit',
  'post-deployment-smoke', 'project-code-index', 'reference-site-analyzer', 'shader-engineer',
  'specialist-task-adapter', 'visual-qa', 'webgl-implementation']);
for (const name of new Set([...runner.keys(), ...mirror.keys()])) {
  if (runner.has(name) && !mirror.has(name) && canonicalOnly.has(name)) standalone.push(name);
  else compare('runner/' + name, runner.get(name), mirror.get(name));
}
for (const name of new Set([...installed.keys(), ...exported.keys()])) {
  compare('Flow host copies/' + name, installed.get(name), exported.get(name));
  if (templates.has(name)) compare('Flow template/' + name, templates.get(name), installed.get(name));
}
const nativeShared = new Set(['design-project-systems', 'design-color-palettes', 'keep-projects-lean', 'update-agent-workflows']);
for (const [name, source] of shared) {
  const target = templates.get(name);
  if (!target) issues.push('Flow catalog/' + name + ' missing template');
  else if (nativeShared.has(name) && name !== 'update-agent-workflows') {
    if (read(path.join(source, 'SKILL.md')) !== read(path.join(target, 'SKILL.md'))) adapted.push(name);
  } else if (fs.existsSync(path.join(source, 'references/methods.md'))) {
    if (portable(source) !== read(path.join(target, 'SKILL.md'))) issues.push('Flow portable content/' + name);
  } else compare('Flow shared/' + name, source, target);
  if (!nativeShared.has(name)) compare('shared to runner/' + name, source, runner.get(name));
}
console.log(JSON.stringify({ counts: { shared: shared.size, runner: runner.size, runnerMirrors: mirror.size,
  flowTemplates: templates.size, flowInstalled: installed.size }, canonicalOnly: standalone,
  adaptedDesignTemplatesForManualReview: adapted, differences: issues }, null, 2));
if (issues.length) process.exitCode = 1;
