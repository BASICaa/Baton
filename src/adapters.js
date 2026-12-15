import fs from 'node:fs';
import { atomicWrite, safePath } from './store.js';
import { requestGuide } from './requests.js';

const start = '<!-- project-flow:start -->';
const end = '<!-- project-flow:end -->';
export function connect(root, host) {
  if (!['codex', 'claude', 'local', 'all'].includes(host)) throw new Error('Choose --host codex|claude|local|all.');
  const files = host === 'all' ? ['AGENTS.md', 'CLAUDE.md', '.flow/LOCAL_AGENT.md'] : [host === 'codex' ? 'AGENTS.md' : host === 'claude' ? 'CLAUDE.md' : '.flow/LOCAL_AGENT.md'];
  const block = `${start}
## Project Flow

${requestGuide}

For project work, read .flow/AGENTS.md and .flow/state.json. Use the Flow CLI documented there. For mixed or consequential changes, use route GOAL with the relevant flags from --help. Pass only task facts. Use next for the matching task and persist progress and evidence at handoff. For project assessment, feasibility opinions, or choosing the next milestone, read and follow .agents/skills/flow-advisor/SKILL.md if available and permitted. Use models recommend for dated advice only. Preserve user scope and existing project conventions.
${end}`;
  const writes = files.map(file => {
    const target = safePath(root, file);
    const old = fs.existsSync(target) ? fs.readFileSync(target, 'utf8') : '';
    const i = old.indexOf(start), j = old.indexOf(end);
    if ((i >= 0 || j >= 0) && (i < 0 || j < i || old.indexOf(start, i + 1) >= 0 || old.indexOf(end, j + 1) >= 0)) throw new Error(`Malformed Flow markers in ${file}; inspect before connecting.`);
    return [file, i >= 0 ? old.slice(0, i) + block + old.slice(j + end.length) : old + (old ? '\n\n' : '') + block + '\n'];
  });
  for (const [file, content] of writes) atomicWrite(root, file, content);
  return files;
}

export function syncClaudeSkills(root, skills) {
  // Do not overwrite custom Claude skills, including previously exported copies.
  const pending = skills.map(skill => {
    const source = safePath(root, skill.path);
    const destination = `.claude/skills/${skill.name}/SKILL.md`;
    const target = safePath(root, destination);
    const content = fs.readFileSync(source, 'utf8');
    if (fs.existsSync(target) && fs.readFileSync(target, 'utf8') !== content) throw new Error(`Existing ${destination} differs; reconcile it explicitly before syncing.`);
    return [destination, content];
  });
  for (const [file, content] of pending) atomicWrite(root, file, content);
  return pending.map(([file]) => file);
}
