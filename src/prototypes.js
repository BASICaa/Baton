import fs from 'node:fs';
import path from 'node:path';
import { safePath } from './store.js';
import { evaluateIdeas } from './ideas.js';

function label(value, max = 260) {
  if (typeof value !== 'string' || !value.trim() || value.length > max) throw new Error('Provide short, nonempty prototype text.');
  return value.trim();
}

function screens(panel, idea) {
  if (panel?.title !== idea.title) throw new Error('Preview titles must match the two finalists.');
  const steps = panel.screens;
  if (!Array.isArray(steps) || steps.length < 2 || steps.length > 18) throw new Error('Provide 2 to 18 screens per approach.');
  const result = steps.map(s => {
    if (!Array.isArray(s?.actions) || s.actions.length > 5) throw new Error('Provide up to five actions per screen.');
    const actions = s.actions.map(a => {
      if (!Number.isInteger(a?.to) || !steps[a.to]) throw new Error('Action target is outside the prototype.');
      return { label: label(a.label, 70), to: a.to };
    });
    let items;
    if (s.items !== undefined) {
      if (!Array.isArray(s.items) || !s.items.length || s.items.length > 8 || !Number.isInteger(s.active) || !s.items[s.active]) throw new Error('Select one active item from 1 to 8 labels.');
      items = s.items.map(item => label(item, 32));
    }
    return { title: label(s.title, 100), body: label(s.body), code: s.code === undefined ? undefined : label(s.code, 360),
      items, active: items ? s.active : undefined, actions };
  });
  const seen = new Set([0]);
  for (const i of seen) for (const action of result[i].actions) seen.add(action.to);
  if (seen.size !== result.length) throw new Error('Remove unreachable screens.');
  const finish = new Set();
  for (let i = 0; i < result.length; i++) result.forEach((s, j) => {
    if (!s.actions.length || s.actions.some(a => finish.has(a.to))) finish.add(j);
  });
  if (finish.size !== result.length) throw new Error('Each screen must have a path to completion.');
  return result;
}

export function buildPrototype(root, input, out) {
  const review = evaluateIdeas(input);
  if (review.reason === 'refine' || !review.standard.eligible || !review.creative) throw new Error('Finish exploration with two eligible alternatives before prototyping.');
  const preview = input.preview;
  const panels = ['standard', 'creative'].map(key => ({
    ...review[key], screens: screens(preview?.[key], review[key])
  }));
  const data = { goal: review.goal, prompt: label(preview.prompt), test: label(preview.test), recommend: review.recommend, panels };
  if (path.isAbsolute(out) || out.includes(':') || !out.endsWith('.html') || out.split(/[\\/]/).includes('..')) throw new Error('Choose a project-relative .html output.');
  const file = safePath(root, out);
  const template = fs.readFileSync(new URL('../templates/prototype.html', import.meta.url), 'utf8');
  // Keep data inert even if titles contain closing script tags or replacement tokens.
  const html = template.replace('<!--FLOW_DATA-->', () => JSON.stringify(data).replaceAll('<', '\\u003c'));
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, html, { flag: 'wx' });
  return { file, alternatives: panels.map(p => p.title), test: data.test };
}
