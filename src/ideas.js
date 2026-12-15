import fs from 'node:fs';
import { searchSystems } from './systems.js';
import { targets } from './stopping.js';

const weights = { value: 30, originality: 15, feasibility: 20, clarity: 15, relevance: 20 };
const angles = ['simplify', 'reframe', 'transfer'];
const budget = { target: targets.mvp, maxRounds: 2, maxTokens: 1800, minGain: 5 };

export function ideaBrief(query, category, lenses) {
  const principles = JSON.parse(fs.readFileSync(new URL('../library/principles.json', import.meta.url), 'utf8'));
  const keys = lenses ? [...new Set(lenses.split(',').map(s => s.trim()))] : Object.keys(principles);
  if (!keys.every(k => Object.hasOwn(principles, k))) throw new Error('Choose lenses from ' + Object.keys(principles).join(', '));
  const systems = searchSystems(query, category);
  return {
    systems: { ...systems, results: systems.results.slice(0, 3) },
    principles: Object.fromEntries(keys.map(k => [k, principles[k]])),
    angles, weights, budget,
    instructions: 'Give both passes the same brief. Keep the standard proposal hidden from the creative pass. Score each 0–5 after generation and mark mandatory constraints explicitly. Send only the two finalists to comparison.'
  };
}

function concise(value, label) {
  if (typeof value !== 'string' || !value.trim() || value.length > 420) throw new Error(`Provide a concise ${label}.`);
  return value.trim();
}

function rate(input) {
  const title = concise(input?.title, 'title');
  const summary = concise(input.summary, 'summary');
  const tradeoff = concise(input.tradeoff, 'tradeoff');
  if (typeof input.eligible !== 'boolean') throw new Error('Mark eligible true only when every required constraint is met.');
  let score = 0;
  const ratings = {};
  for (const [key, weight] of Object.entries(weights)) {
    const n = input.ratings?.[key];
    if (!Number.isInteger(n) || n < 0 || n > 5) throw new Error(`Rate ${key} from 0 to 5.`);
    ratings[key] = n;
    score += n * weight / 5;
  }
  return { title, summary, tradeoff, eligible: input.eligible, ratings, score };
}

// The host generates ideas. This pure comparison has no model, task or file side effects.
export function evaluateIdeas(input) {
  const goal = concise(input?.goal, 'goal');
  const standard = rate(input.standard);
  if (!Array.isArray(input.rounds) || !input.rounds.length || input.rounds.length > budget.maxRounds) throw new Error('Use one or two rounds.');
  let winner = null, spent = 0, reason;
  const keys = new Set([standard.title, standard.summary].map(v => v.toLowerCase()));
  for (const round of input.rounds) {
    if (reason && reason !== 'refine') throw new Error('Exploration already stopped. Keep the earlier round.');
    if (!Array.isArray(round?.candidates) || round.candidates.length !== angles.length) throw new Error('Each round needs three candidates.');
    const tokens = round.tokens === undefined ? budget.maxTokens / budget.maxRounds : round.tokens;
    if (!Number.isInteger(tokens) || tokens < 1 || spent + tokens > budget.maxTokens) throw new Error('Exploration exceeds the token budget.');
    spent += tokens;
    const previous = winner;
    for (const angle of angles) {
      const candidate = round.candidates.find(c => c?.angle === angle);
      if (!candidate) throw new Error('Include one candidate each for simplify, reframe and transfer.');
      const rated = rate(candidate);
      for (const value of [rated.title, rated.summary]) {
        const key = value.toLowerCase();
        if (keys.has(key)) throw new Error('Give the alternatives distinct titles and mechanisms.');
        keys.add(key);
      }
      if (rated.eligible && (!winner || rated.score > winner.score)) winner = { ...rated, angle };
    }
    if (winner?.score >= budget.target) reason = 'satisfied';
    else if (spent >= budget.maxTokens) reason = 'token-budget';
    else if (previous && winner.score - previous.score < budget.minGain) reason = 'low-gain';
    else if (round !== input.rounds[0]) reason = 'round-limit';
    else if (typeof round.gap === 'string' && round.gap.trim()) reason = 'refine';
    else reason = 'no-actionable-gap';
  }
  const recommend = standard.eligible && (!winner || standard.score >= winner.score) ? 'standard' : winner ? 'creative' : 'neither';
  return { goal, standard, creative: winner, recommend, reason, rounds: input.rounds.length,
    remainingTokens: budget.maxTokens - spent, target: budget.target, targetMet: (winner?.score ?? 0) >= budget.target,
    ...(reason === 'refine' ? { gap: concise(input.rounds[0].gap, 'remaining gap') } : {}),
    note: 'Scores compare host judgments. A prototype tests a hypothesis and grants no implementation approval.' };
}
