import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

export const now = () => new Date().toISOString();
export const id = prefix => `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
export const rootPath = root => fs.realpathSync(path.resolve(root));

export function safePath(root, relative) {
  const base = rootPath(root);
  const target = path.resolve(base, relative);
  const rel = path.relative(base, target);
  if (!rel || rel.startsWith('..') || path.isAbsolute(rel)) throw new Error('Path must be inside the project.');
  let current = base;
  for (const part of rel.split(path.sep)) {
    current = path.join(current, part);
    if (fs.existsSync(current) && fs.lstatSync(current).isSymbolicLink()) {
      throw new Error(`Refusing to write through a symlink: ${current}`);
    }
  }
  return target;
}

export function atomicWrite(root, relative, content) {
  const target = safePath(root, relative);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  const temp = `${target}.${crypto.randomUUID()}.tmp`;
  try {
    fs.writeFileSync(temp, content, { flag: 'wx' });
    fs.renameSync(temp, target);
  } finally {
    if (fs.existsSync(temp)) fs.unlinkSync(temp);
  }
}

export function readState(root) {
  const state = JSON.parse(fs.readFileSync(safePath(root, '.flow/state.json'), 'utf8'));
  if (state.schemaVersion !== 1) throw new Error('Unsupported harness schema; migration is required.');
  return state;
}

export function event(state, actor, action, detail) {
  state.activity.push({ id: id('A'), at: now(), actor, action, detail });
}

// One writer per project, including verification runs. Never silently clear a lock.
export async function transaction(root, callback) {
  if (!fs.existsSync(safePath(root, '.flow/state.json'))) throw new Error('No harness found. Use new or import first.');
  const lock = safePath(root, '.flow/lock');
  fs.mkdirSync(path.dirname(lock), { recursive: true });
  let fd;
  try { fd = fs.openSync(lock, 'wx'); }
  catch (error) {
    if (error.code === 'EEXIST') throw new Error('Harness is busy. If its process crashed, verify it stopped before removing .flow/lock.');
    throw error;
  }
  fs.writeFileSync(fd, JSON.stringify({ pid: process.pid, at: now() }));
  try {
    const state = readState(root);
    const result = await callback(state);
    state.updatedAt = now();
    atomicWrite(root, '.flow/state.json', JSON.stringify(state, null, 2) + '\n');
    return result;
  } finally {
    fs.closeSync(fd);
    fs.unlinkSync(lock);
  }
}
