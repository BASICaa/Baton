import fs from 'node:fs';
import path from 'node:path';
import { atomicWrite, event, now, safePath } from './store.js';
import { invalidate, required } from './workflow.js';
import { activeChecks, verificationExclusions } from './verification.js';

// Rebind current commands only. Old runs, retired checks and task contracts
// describe the original execution and must not be rewritten after a copy.
export function relocateProject(state, root, options) {
  const name = required(options.name, '--name');
  const reason = required(options.reason, '--reason');
  const from = required(options.from, '--from');
  if (!path.isAbsolute(from)) throw new Error('--from must be an absolute project directory.');
  const previousRoot = path.resolve(from);
  const canonical = value => process.platform === 'win32' ? value.toLowerCase() : value;
  if (canonical(previousRoot) === canonical(root)) throw new Error('The previous directory must differ from the current project.');
  if (state.milestones.some(m => m.tasks.some(t => t.status === 'in-progress'))) {
    throw new Error('Hand off in-progress tasks before relocating the project.');
  }
  const changes = [];
  for (const check of activeChecks(state)) {
    const command = check.command.map(argument => {
      if (!path.isAbsolute(argument)) return argument;
      const relative = path.relative(previousRoot, path.resolve(argument));
      if (!relative || relative === '..' || relative.startsWith('..' + path.sep) || path.isAbsolute(relative)) return argument;
      return safePath(root, relative);
    });
    if (command.every((argument, index) => argument === check.command[index])) continue;
    if (!fs.existsSync(command[0]) || !fs.statSync(command[0]).isFile()) {
      throw new Error(`Relocated executable is missing for ${check.id}: ${command[0]}`);
    }
    const candidate = {...check, command};
    verificationExclusions(root, state.verification?.excludePaths || [], [candidate]);
    changes.push({check, command, previousCommand: [...check.command]});
  }
  const instructionsPath = safePath(root, '.flow/AGENTS.md');
  const previousInstructions = fs.readFileSync(instructionsPath, 'utf8');
  let instructions = previousInstructions.replace(/(^Project: )[^\r\n]+/m, (_, prefix) => prefix + name);
  const spellings = new Set([from, previousRoot, previousRoot.replaceAll('\\', '/'), previousRoot.replaceAll('/', '\\')]);
  for (const spelling of spellings) {
    // Only replace the quoted --project argument, never unrelated custom prose.
    instructions = instructions.replaceAll(`--project "${spelling}"`, `--project "${root}"`);
  }
  const record = {from: previousRoot, to: root, previousName: state.name, name, reason, at: now(),
    checks: changes.map(({check, previousCommand, command}) => ({id: check.id, previousCommand, command})),
    previousInstructions};
  atomicWrite(root, '.flow/AGENTS.md', instructions);
  for (const {check, command} of changes) check.command = command;
  state.name = name;
  state.relocations ||= [];
  state.relocations.push(record);
  invalidate(state);
  event(state, 'advisor', 'project.relocated', record);
  return {name, from: previousRoot, to: root, checks: record.checks, historyPreserved: true};
}
