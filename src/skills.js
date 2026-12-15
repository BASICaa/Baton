import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { atomicWrite, safePath } from './store.js';

const templates = fileURLToPath(new URL('../templates/skills/', import.meta.url));
export function catalog() { return fs.readdirSync(templates).sort(); }
export function installSkill(root, name, source) {
  if (!/^[a-z0-9][a-z0-9-]{0,62}$/.test(name)) throw new Error('Skill name must use lowercase letters, digits, and hyphens (max 63 characters).');
  const content = source ? fs.readFileSync(path.resolve(source), 'utf8') : fs.readFileSync(path.join(templates, name, 'SKILL.md'), 'utf8');
  const frontmatter = content.match(/^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/)?.[1];
  if (!frontmatter || !new RegExp(`^name: ${name}\\s*$`, 'm').test(frontmatter) || !/^description: .+$/m.test(frontmatter)) throw new Error('Skill must have YAML frontmatter with a matching name and a one-line description.');
  const relative = `.agents/skills/${name}/SKILL.md`;
  if (fs.existsSync(safePath(root, `.agents/skills/${name}`))) throw new Error(`Skill ${name} already exists; existing skills are preserved.`);
  atomicWrite(root, relative, content);
  return relative;
}
