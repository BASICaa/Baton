import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { inventory } from './analyze.js';
import { safePath } from './store.js';

export const activeChecks = state => state.checks.filter(c => c.status !== 'retired');

// Keep captured output on disk. A literal can straddle two chunks, including
// in the middle of a UTF-8 character.
export function inspectEvidence(root, file, literals = []) {
  const target = safePath(root, file);
  if (!fs.statSync(target).isFile()) throw new Error('Evidence must be a regular file.');
  const hash = crypto.createHash('sha256');
  const missing = new Set(literals);
  const overlap = Math.max(0, ...literals.map(s => Buffer.byteLength(s) - 1));
  const chunk = Buffer.alloc(65536);
  let tail = Buffer.alloc(0);
  const fd = fs.openSync(target, 'r');
  try {
    let length;
    while ((length = fs.readSync(fd, chunk)) > 0) {
      const part = chunk.subarray(0, length);
      hash.update(part);
      if (!missing.size) continue;
      const data = Buffer.concat([tail, part]);
      for (const literal of missing) if (data.includes(literal)) missing.delete(literal);
      tail = data.subarray(Math.max(0, data.length - overlap));
    }
  } finally { fs.closeSync(fd); }
  return { sha256: hash.digest('hex'), missing: [...missing] };
}

export function evidenceMatches(root, file, sha256) {
  try { return inspectEvidence(root, file).sha256 === sha256; }
  catch { return false; }
}

export function consecutiveFailures(history) {
  let count = 0;
  for (let i = history.length - 1; i >= 0 && history[i].status === 'failed'; i--) count++;
  return count;
}

export function checkResults(state, root, milestone, fingerprint) {
  return activeChecks(state).map(({ id, name }) => {
    const history = state.runs.filter(r => r.checkId === id && r.milestone === milestone.id);
    const run = history.at(-1);
    if (!run) return { id, name, status: 'missing' };
    const stale = run.fingerprint !== fingerprint || run.revision !== state.workRevision ||
      (run.logSha256 && !evidenceMatches(root, run.logPath, run.logSha256));
    const status = stale ? 'stale' : run.status;
    return { id, name, status, runId: run.id, logPath: run.logPath, exitCode: run.exitCode, error: run.error, failures: consecutiveFailures(history) };
  });
}

export function verificationExclusions(root, values, checks) {
  if (!Array.isArray(values) || values.some(p => typeof p !== 'string')) throw new Error('Exclusions must be a JSON array of relative directory paths.');
  const exclusions = [...new Set(values.map(p => {
    const parts = p.replaceAll('\\', '/').split('/');
    if (!p.trim() || path.isAbsolute(p) || path.win32.isAbsolute(p) || parts.some(x => !x || x === '.' || x === '..') || p.includes(':')) throw new Error('Exclusions must be project-relative directories without traversal.');
    if (/^(src|source|code|scripts|test|tests|bin|lib|app|\.agents|\.claude|\.codex)$/i.test(parts[0])) throw new Error('Cannot exclude application source or instructions.');
    const normalized = parts.join('/'), absolute = path.join(root, normalized);
    if (fs.existsSync(absolute) && !fs.lstatSync(absolute).isDirectory()) throw new Error('Only directories may be excluded.');
    return normalized;
  }))].sort();
  for (const check of checks) for (const argument of check.command) {
    if (!/\.(js|jsx|mjs|cjs|py|ts|tsx|sh|ps1|rb|go|java|rs|c|cpp|cs|php|kt|swift)$/i.test(argument)) continue;
    const relative = path.relative(root, path.resolve(root, check.cwd, argument)).replaceAll('\\', '/');
    if (exclusions.some(p => relative.toLowerCase() === p.toLowerCase() || relative.toLowerCase().startsWith(p.toLowerCase() + '/'))) throw new Error('Cannot exclude a registered executable script.');
  }
  return exclusions;
}

export function sourceFingerprint(state, root) {
  const exclusions = verificationExclusions(root, state.verification?.excludePaths || [], activeChecks(state));
  const scan = inventory(root, { excludePaths: exclusions });
  if (!exclusions.length) return scan.fingerprint;
  return crypto.createHash('sha256').update(JSON.stringify(exclusions)).update('\0').update(scan.fingerprint).digest('hex');
}
