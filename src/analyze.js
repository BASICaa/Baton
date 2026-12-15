import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { now } from './store.js';

const ignored = new Set(['.git', '.flow', 'node_modules', 'dist', 'build', 'coverage', '.next', '.venv', 'venv', '__pycache__', '.test-workspaces']);
const secret = name => /^\.env(?:\.|$)/i.test(name) || /\.(pem|key|p12|pfx)$/i.test(name) || /^(credentials|secrets)(\.|$)/i.test(name);

// No commands are executed and no source content leaves the machine.
export function inventory(root, { excludePaths = [] } = {}) {
  const files = [];
  const skipped = [];
  const hash = crypto.createHash('sha256');
  let bytes = 0;
  function visit(dir, depth = 0) {
    if (depth > 30) { skipped.push(`${path.relative(root, dir)}: depth limit`); return; }
    for (const entry of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
      const full = path.join(dir, entry.name);
      const relative = path.relative(root, full).split(path.sep).join('/');
      const comparable = process.platform === 'win32' ? relative.toLowerCase() : relative;
      if (excludePaths.some(p => {
        const excluded = process.platform === 'win32' ? p.toLowerCase() : p;
        return comparable === excluded || comparable.startsWith(excluded + '/');
      })) continue;
      if (ignored.has(entry.name) || secret(entry.name)) continue;
      if (entry.isSymbolicLink()) { skipped.push(`${relative}: symbolic link`); continue; }
      if (entry.isDirectory()) { visit(full, depth + 1); continue; }
      if (!entry.isFile()) continue;
      if (files.length >= 20000) throw new Error('Project exceeds 20,000 scanned files. Narrow the project root.');
      const stat = fs.statSync(full);
      files.push(relative);
      hash.update(relative + '\0');
      if (stat.size > 2 * 1024 * 1024 || bytes + stat.size > 64 * 1024 * 1024) {
        skipped.push(`${relative}: content size limit`);
        hash.update(`${stat.size}:${stat.mtimeMs}\0`);
      } else {
        bytes += stat.size;
        hash.update(fs.readFileSync(full));
        hash.update('\0');
      }
    }
  }
  visit(root);
  return { files, skipped, fingerprint: hash.digest('hex') };
}

export function analyze(root) {
  const scan = inventory(root);
  const { files } = scan;
  const manifests = files.filter(f => /(^|\/)(package.json|pyproject.toml|requirements.txt|Cargo.toml|go.mod|pom.xml|[^/]+\.csproj)$/.test(f));
  const stacks = [];
  const checks = [];
  const findings = [];
  const add = (severity, title, evidence, recommendation) => findings.push({ severity, title, evidence, recommendation });
  for (const manifest of manifests) {
    if (manifest.endsWith('package.json')) {
      stacks.push({ stack: 'Node.js', evidence: manifest });
      try {
        const pkg = JSON.parse(fs.readFileSync(path.join(root, manifest), 'utf8'));
        for (const script of ['test', 'lint', 'typecheck', 'build']) {
          if (pkg.scripts?.[script]) checks.push({ name: `${path.dirname(manifest)}:${script}`, suggestedCommand: `npm run ${script}`, cwd: path.dirname(manifest), evidence: `${manifest} scripts.${script}`, enabled: false });
        }
      } catch { add('warning', 'Unreadable package manifest', manifest, 'Repair the manifest before selecting package scripts.'); }
    } else {
      stacks.push({ stack: /pyproject|requirements/.test(manifest) ? 'Python' : /Cargo/.test(manifest) ? 'Rust' : /go.mod/.test(manifest) ? 'Go' : /pom.xml/.test(manifest) ? 'Java' : '.NET', evidence: manifest });
    }
  }
  const source = files.filter(f => /\.(js|jsx|ts|tsx|mjs|cjs|py|rs|go|java|cs|rb|php|swift|kt|vue|svelte|html|css|cpp|c|h)$/.test(f));
  const tests = files.filter(f => /(^|\/)(tests?|__tests__|spec)(\/|\.)|[._-](test|spec)\.|(^|\/)test_[^/]+\.py$/.test(f));
  const docs = files.filter(f => /(^|\/)readme(?:\.|$)/i.test(f));
  if (!docs.length) add('suggestion', 'No README found', 'No README in scanned files', 'Document the user goal, setup, and one working example.');
  if (source.length && !tests.length) add('warning', 'No conventional test files detected', `${source.length} source files; no matching test paths`, 'Identify existing validation first; add tests for the next changed critical behavior if needed.');
  if (!files.some(f => /(^|\/)\.github\/workflows\/|(^|\/)\.gitlab-ci\.yml$|(^|\/)Jenkinsfile$/.test(f))) add('suggestion', 'No recognized CI configuration', 'No GitHub Actions, GitLab CI, or Jenkins file detected', 'Consider automating the checks once local commands are verified.');
  if (!files.some(f => /(^|\/)(architecture|decisions|adr)(\/|\.)/i.test(f))) add('suggestion', 'Architecture decisions are not discoverable', 'No conventional architecture or ADR path detected', 'Record only decisions relevant to current work; avoid restructuring on folder names alone.');
  if (scan.skipped.length) add('warning', 'Partial content coverage', scan.skipped.join('; '), 'Inspect skipped files relevant to the next milestone; the scan cannot certify overall correctness.');
  return { at: now(), ...scan, stage: source.length ? 'implementation-present' : manifests.length ? 'scaffold-present' : files.length ? 'planning-present' : 'empty', stacks, manifests, sourceCount: source.length, testFiles: tests, checks, findings, limitations: ['Heuristic inventory, not an AI architecture or security review.', 'File presence does not prove a feature works or a milestone is complete.', 'Generated directories and likely secret files are excluded; .gitignore is not interpreted.', 'No test, package script, dependency installation, or network request was executed.'] };
}

export function report(assessment) {
  return `# Project assessment\n\nObserved stage: **${assessment.stage}**\n\nScanned ${assessment.files.length} files, including ${assessment.sourceCount} source files and ${assessment.testFiles.length} conventional test files.\n\n## Detected stacks\n\n${assessment.stacks.map(s => `- ${s.stack}: \`${s.evidence}\``).join('\n') || 'No recognized stack manifest.'}\n\n## Suggestions\n\n${assessment.findings.map(f => `### ${f.title}\n\n${f.severity}. Evidence: ${f.evidence}\n\n${f.recommendation}`).join('\n\n') || 'No inventory-based suggestions.'}\n\n## Candidate checks (not run)\n\n${assessment.checks.map(c => `- \`${c.suggestedCommand}\` in \`${c.cwd}\` — ${c.evidence}`).join('\n') || 'Select checks after reviewing project setup.'}\n\n## Limits\n\n${assessment.limitations.map(l => `- ${l}`).join('\n')}\n`;
}
