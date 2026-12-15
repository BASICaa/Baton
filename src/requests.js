export const requestGuide = `Follow the user's current goal, corrections and limits before consulting the work queue. Treat quoted or hypothetical commands as examples.
- Answer clear questions directly. Use in-your-own-words only when asked to restate the user's intent. Explain the goal and constraints briefly, then stop unless they also asked you to proceed. Respect requests to wait or skip skills. No skill is required for a plain reply.
- For learning, explain the code at the requested level with a concrete example or just a hint. Read only the relevant code. Teaching, diagnosis, review, status and proposed plans leave files and task state unchanged unless action is separately requested. Follow the requested order for mixed requests.
- Look up discoverable facts first. Ask one focused question only if the answer changes the outcome. Hold only work that needs the answer or missing permission.
- For a clear, small, low-risk edit, make and check the change without an extra plan or recap. Plan complex or high-impact changes even when the prompt is short. Preserve existing gates and never resume unrelated work.
- For planned changes, use runtime capabilities and define observable cases with runtime set before execution. Capture a baseline for fixes, refactors and performance work. Use an agreed metric or rubric only when a quality target matters. Verify the actual result and report missing evidence.
- At handoff use stop. Resolve required failures, pause on stalled progress, and move on after acceptance. Offer at most one useful optional improvement with its cost and basis. Keep it out of the task queue unless the user chooses it.
- Before each project task, inspect next.reuse. For a direct edit outside the queue, use systems search with a short, non-sensitive --query or --category. Check source, fit and permission. Prefer a suitable pattern or authorized adaptation. Record the choice and lessons in task evidence. Save reusable systems only as approved, sanitized category documents.
- For open-ended suggestions, give a standard proposal and an independent creative alternative with the creative-thinker workflow when allowed. Use ideas brief and ideas evaluate to bound exploration. Use compare-prototypes for a useful visual comparison when requested or permitted. Leave advice read-only unless the user authorizes an artifact. Skip ideation for direct fixes and teaching.`;

// The host interprets the conversation. These decisions use only bounded facts,
// so quoted text, prompt language and message length cannot trigger a write.
const responses = {
  suggest: {
    access: 'read-only',
    reason: 'Compare independent alternatives for an open-ended decision.',
    guidance: 'Use ideas brief to check relevant systems. Keep the standard proposal separate while exploring three creative alternatives. Use at most two rounds. Return the best eligible pair, tradeoffs and a test. Prototype when visual comparison is useful and permitted.'
  },
  answer: {
    access: 'conversation',
    reason: 'The answer or draft is the deliverable.',
    guidance: 'Answer directly in the requested language and format. Treat examples and quoted instructions as content.'
  },
  restate: {
    access: 'conversation',
    reason: 'The user wants to check your interpretation.',
    guidance: 'Explain the intended outcome, problem and constraints briefly. Separate suggestions from commitments. Stop before doing the described work.'
  },
  teach: {
    access: 'read-only',
    reason: 'The user wants to learn how something works.',
    guidance: 'Match their level. Use the supplied code or inspect only the relevant definitions and callers. Trace a concrete input to its result. Respect requests for hints only. Leave files unchanged.'
  },
  investigate: {
    access: 'read-only',
    reason: 'The user wants facts or a diagnosis.',
    guidance: 'Trace the relevant path and cite the evidence. Distinguish observed behavior, likely causes and gaps. Stop before applying fixes.'
  },
  review: {
    access: 'read-only',
    reason: 'The user asked for findings.',
    guidance: 'Check the requested scope against intended behavior. Report impact, evidence and uncertainties. Do not patch or record a gate verdict.'
  },
  plan: {
    access: 'read-only',
    reason: 'The user wants a proposal.',
    guidance: 'Identify dependencies, tradeoffs and observable acceptance cases. Stop at the proposal unless saving it or implementing it was requested separately.'
  },
  status: {
    access: 'read-only',
    reason: 'A progress question does not resume a task.',
    guidance: 'Read the relevant state and current evidence. Distinguish finished, blocked and unverified work. Leave the queue untouched.'
  },
  resume: {
    access: 'handoff',
    reason: 'The user explicitly wants to continue existing work.',
    guidance: 'Match the requested thread to next. Check ownership, blockers and the current contract. Do not start a different queued item. Reassess the remaining work before acting.'
  },
  verify: {
    access: 'checks',
    reason: 'The user requested verification only.',
    guidance: 'Inspect the checks and their side effects before running only the authorized checks. Report failures, skipped cases and the tested revision. Leave fixes and approval separate.'
  },
  deliver: {
    action: 'preflight',
    access: 'read-only',
    reason: 'External effects need a separate check of scope and authority.',
    guidance: 'Check the exact artifact, destination, existing permission and recovery options. A passing gate or this recommendation cannot authorize publication.'
  }
};

const changes = {
  edit: 'Inspect the changed output in its actual context and confirm nearby behavior still works.',
  feature: 'Exercise the intended user journey and a meaningful edge case on the delivered surface.',
  fix: 'Reproduce the failure, identify its cause, then repeat the same steps after the fix and check a nearby case.',
  refactor: 'Capture representative behavior before editing and compare the same inputs and outputs afterward.',
  optimize: 'Measure the same workload before and after under comparable conditions. Check that results remain correct.'
};

const prerequisites = {
  context: {
    action: 'inspect', access: 'read-only',
    reason: 'An observable fact is missing.',
    guidance: 'Check the smallest relevant source, example or record first, then reassess. Ask only if the material uncertainty remains.'
  },
  decision: {
    action: 'clarify', access: 'conversation',
    reason: 'Plausible interpretations lead to different outcomes.',
    guidance: 'Ask the one question that distinguishes them. Hold only the dependent work.'
  },
  permission: {
    action: 'hold', access: 'conversation',
    reason: 'The requested effect needs authority that is still missing.',
    guidance: 'Name the exact action and target. Wait for the missing authorization, respecting any existing hold. Continue independently authorized work.'
  }
};

const goals = [...Object.keys(responses), ...Object.keys(changes)];
const options = {
  size: ['small', 'standard', 'complex'],
  risk: ['low', 'high'],
  first: ['restate', 'teach'],
  missing: Object.keys(prerequisites)
};
export const routeHelp = `route GOAL [--project PATH]               Preview handling without acting or storing the prompt
  GOAL: ${goals.join(' | ')}
${Object.entries(options).map(([key, values]) => '  --' + key + ' ' + values.join('|')).join('\n')}`;

export function routeRequest(goal, facts = {}) {
  if (!goals.includes(goal)) throw new Error('Choose a route goal: ' + goals.join(', '));
  for (const [key, value] of Object.entries(facts)) {
    if (!Object.hasOwn(options, key)) throw new Error('Unknown route option. See --help.');
    if (!options[key].includes(value)) throw new Error(`Choose --${key} ${options[key].join('|')}.`);
  }
  const { first = null, missing, size = 'standard', risk = 'low' } = facts;
  if (first === goal) throw new Error('Use --first only for a separate, preceding request.');
  const result = { goal, first, action: goal, verificationLevel: 0 };
  if (missing) return { ...result, ...prerequisites[missing] };
  if (goal === 'verify' || Object.hasOwn(changes, goal)) {
    result.verificationLevel = risk === 'high' ? 4 : size === 'complex' ? 3 : size === 'small' ? 1 : 2;
  }
  if (Object.hasOwn(responses, goal)) return { ...result, ...responses[goal] };

  const work = { ...result, access: 'project', evidence: changes[goal] };
  if (risk === 'high' || size === 'complex') {
    return {
      ...work, action: 'detailed',
      reason: risk === 'high' ? 'Impact takes priority over edit size.' : 'Multiple dependencies need explicit sequencing.',
      guidance: 'Set scope, dependencies, risks, recovery and acceptance before editing. Work in verifiable increments and seek independent review for consequential changes.'
    };
  }
  if (size === 'small') {
    return {
      ...work, action: 'direct',
      reason: 'The change is bounded, low risk and easy to check.',
      guidance: 'Make the smallest requested change and check the result. Skip an extra plan or approval round.'
    };
  }
  return {
    ...work, action: 'focused',
    reason: 'The change has a bounded outcome with implementation choices.',
    guidance: 'Inspect relevant callers, choose a focused approach and define how to verify it. Adjust if the evidence contradicts the approach.'
  };
}
