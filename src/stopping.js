// Scores describe one agreed measure. They never represent the fraction of
// required behaviors that worked, or a probability that the project is done.
export const targets = { exploration: 65, prototype: 75, mvp: 80, standard: 85, premium: 95 };

export function assessQuality(policy, rounds, current) {
  if (!policy) return null;
  // Rechecking the same build or correcting a report is not another iteration.
  const builds = new Map();
  for (const round of rounds) {
    if (!round.quality) continue;
    builds.delete(round.fingerprint);
    builds.set(round.fingerprint, round.quality.score);
  }
  const scores = [...builds.values()];
  const assessment = current?.quality;
  const result = { ...policy, attempts: scores.length, scores, assessment: assessment || null };
  if (!assessment) return { ...result, status: 'unmeasured' };
  if (assessment.score >= policy.target) return { ...result, status: 'met' };
  if (scores.length >= policy.maxAttempts) return { ...result, status: 'budget' };
  const [a, b, c] = scores.slice(-3);
  if (c !== undefined && b - a < policy.minGain && c - b < policy.minGain) return { ...result, status: 'plateau' };
  return { ...result, status: 'below' };
}

export function stoppingDecision({ blockers, checks, scenarios, quality, approved, pending, changesRequested }) {
  const decision = (action, reason) => ({ action, reason });
  if (changesRequested) return decision('address-review', 'Resolve the requested changes and verify again.');
  if (pending) return decision('continue', 'Finish the existing required tasks and record evidence. Keep optional work separate.');
  if (blockers.length) return decision('blocked', blockers[0]);
  const evidence = [...checks, ...scenarios];
  if (evidence.some(e => e.status === 'blocked')) return decision('blocked', 'Resolve missing access, tools or prerequisites before replaying the scenario.');
  const failures = evidence.filter(e => e.status === 'failed');
  if (failures.some(e => e.failures >= 3)) return decision('escalate', 'Repeated failure. Bring the evidence to the planner to separate a design problem from an execution problem.');
  if (failures.some(e => e.failures >= 2)) return decision('change-strategy', 'The same case failed again. Revisit the assumption and try a different approach.');
  if (failures.length) return decision('repair', 'Diagnose the failure, correct the affected work and replay the same case.');
  if (checks.some(e => e.status !== 'passed')) return decision('verify', 'Run the registered checks on this revision.');
  if (scenarios.some(e => e.status !== 'passed')) return decision('record-runtime', 'Replay the scenarios and record current, conclusive observations.');
  if (quality?.status === 'unmeasured') return decision('assess', 'Record the agreed measure on the current work.');
  if (quality?.status === 'budget') return decision('pause', 'The attempt budget is spent below target. Report the gap and revisit scope or budget with the user.');
  if (quality?.status === 'plateau') return decision('pause', 'Two consecutive gains fell below the agreed minimum. Report the gap and revisit the approach with the user.');
  if (quality?.status === 'below') return decision('improve', 'Focus only on the measured gap and repeat the same assessment.');
  if (!approved) return decision('review', 'Required evidence is current. Stop expanding scope and request acceptance review.');
  return decision('move-on', 'Acceptance and review passed. Complete the milestone and leave optional improvements for the user to choose.');
}
