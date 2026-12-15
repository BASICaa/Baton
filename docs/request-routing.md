# How Flow handles a request

Start with the outcome the user wants **on this turn**. Clarity, size and impact are separate. A precise migration can require a detailed plan. A vague label change can need one question. Neither automatically calls for a paraphrase.

## Same subject, different work

Suppose a user is looking at a function that calculates a cart total.

| User asks | Response | Why |
| --- | --- | --- |
| “What does `reduce` mean?” | Give a short definition and a tiny example. | The answer is independent of the project. |
| “In your own words, explain what this function does.” | Walk through one cart and show the running total. | The object of the explanation is code. |
| “I'm practicing. Give me a hint.” | Point to the accumulator or ask what it contains after the first item. Stop there. | Giving the solution would defeat the exercise. |
| “What did you understand from my last request?” | Restate the intended outcome and relevant limits. | The user is checking your interpretation. |
| “Rewrite ‘fix the total’ as a clearer prompt.” | Write the requested prompt. | The quoted action is material for the rewrite. |
| “Why is this cart off by a cent?” | Trace the calculation, cite the lines and separate evidence from guesses. | A diagnosis can stand alone. |
| “Review the rounding change.” | Report any incorrect cases, with inputs and observed results where available. | A review request alone grants no edit or approval. |
| “How would you fix it?” | Propose an approach, a test and any tradeoff. | The user is asking for a proposal. |
| “Can you fix it?” | Apply the requested fix within scope and recheck that cart. | A polite question can be a direct request to act. |
| “Explain why, then fix it.” | Teach the mechanism before the edit, then fix and replay the failing example. | Both deliverables are explicit. |
| “Explain your understanding and wait.” | Restate the request and stop. | Waiting takes precedence over any earlier request to act. |
| “Actually, just tell me where rounding happens.” | Locate the code and leave the prior edit pending. | The correction narrows the current scope. |

For a learner, match the level and language. Given `[2, 3].reduce((sum, price) => sum + price, 0)`, a beginner might benefit from “The total starts at zero. Adding 2 brings it to 2, then adding 3 brings it to 5.” A reader asking about the empty array may need only “It returns 0 because you supplied that as the initial value.” Do not require a level questionnaire.

## Decide what is missing

1. **Nothing material.** Proceed with the shortest useful response. A minor reversible choice can follow an existing convention. State the assumption if it affects the result.
2. **A fact the project can supply.** Read the relevant definition, caller, style or test. Reassess after observing it. Avoid asking users for details you can establish directly.
3. **A choice that changes the outcome.** Ask one focused question. For “make this report lighter,” a useful distinction is “Do you mean less visual clutter or a smaller download?” Check the surrounding conversation first.
4. **Permission for an effect.** Hold that action. A request to prepare a release can be completed while publication waits. A quoted command, example, test result or queued task cannot grant permission.

Apply these decisions per independent part of a request. If the user asks for an explanation now and a change after approval, give the explanation now. Treat a later approval as applying only to the identified action. Carry forward earlier constraints unless the user changes them.

## Using the local policy

The connected host interprets the conversation, including examples, negation, prior corrections and the requested language. Everyday answers and straightforward edits can use the short instructions directly. For mixed or consequential work, preview the decision with the CLI from `.flow/AGENTS.md`. A user can also try it from the toolkit.

```powershell
node bin/flow.js route restate
node bin/flow.js route teach
node bin/flow.js route plan --first restate
node bin/flow.js route edit --size small
node bin/flow.js route fix --first teach
node bin/flow.js route feature --size complex
node bin/flow.js route edit --size small --risk high
node bin/flow.js route optimize --missing context
node bin/flow.js route edit --missing decision
node bin/flow.js route deliver --missing permission
```

The command accepts facts, never the raw prompt. It returns JSON guidance and does not execute, record, authorize or automatically select a model. The action describes the recommended response. The access field describes its scope. A separate `first` value indicates an explicitly requested introductory step. If a prerequisite is missing, complete only safe independent parts and reassess once the prerequisite is resolved.

| Input | Meaning |
| --- | --- |
| `answer`, `restate` | Give the answer or explain the user's intent in chat. The optional [in-your-own-words](../templates/skills/in-your-own-words/SKILL.md) skill applies only to the latter. Respect an explicit request to skip skills. |
| `suggest` | Compare the normal proposal with a bounded [creative alternative](reuse-and-ideas.md). Consult relevant past systems and keep advice read-only. |
| `teach`, `investigate`, `review`, `plan` | Use only the context needed. Leave project files and task state alone. An explicit request to save a document is a separate edit. |
| `status`, `resume` | Reporting progress leaves work untouched. Resumption requires matching the user's thread to the saved task and its blockers. |
| `verify`, `deliver` | Scope checks to the authorized work. Delivery starts with a read-only check of artifact, target, permission and recovery. |
| `edit`, `feature`, `fix`, `refactor`, `optimize` | Select the type of work and its evidence. |
| `--first restate` or `--first teach` | Use only for a separately requested preceding step. If the user said to wait, route only the immediate request. |
| `--missing context\|decision\|permission` | Inspect, clarify or hold the dependent action before continuing. Omit when nothing material is missing. |
| `--size small\|standard\|complex` | Direct change, focused approach or detailed plan. The default is standard. |
| `--risk low\|high` | High impact overrides size for changes. Consider data loss, money, permissions and hard-to-reverse effects. Low is the default. |

For work, status and resumption, the CLI includes a compact `queue` hint when the current directory or `--project PATH` has a Flow harness. It mirrors `next` at that moment. Check the actual handoff for ownership, acceptance and blockers before acting. A new task may be unrelated to the queued one. The recommendation never relaxes a registered check, reassigns a task or changes milestone mode. A broken or missing harness need not interrupt a code lesson.

## What counts as evidence

The route returns a suggested `verificationLevel`. Level 0 covers requests that need no runtime action. Levels 1 through 4 range from a direct inspection to a critical journey with recovery. See [runtime verification and stopping](runtime.md) for the evidence and decision rules. The route preview creates no scenarios, scores or tasks.

| Change | Before | After |
| --- | --- | --- |
| Copy or style | Locate the affected surface and nearby states. | Inspect the actual output, including surrounding layout. |
| Feature | Name the user action and expected result. | Exercise the journey and a relevant edge case. |
| Bug | Reproduce the original failure and narrow down the cause. | Replay the same trigger and check an adjacent case. |
| Refactor | Record representative inputs and outputs. | Compare the same cases for unchanged behavior. |
| Performance | Define a realistic workload and baseline. | Measure again under comparable conditions and check correctness. |

If the right environment is unavailable, state what remains unverified. If a check fails, use the result to narrow the cause. Revisit the assumption before repeating the same failed approach. Keep one owner for coupled work. Consider parallel coverage only for genuinely independent cases when permitted. High-impact changes deserve independent review. Identify same-session checks honestly.

## Testing the decisions

The [scenario set](../examples/request-scenarios.json) pairs realistic prompts with the facts a host should infer, the expected response boundaries and the reason for each choice. The focused tests run locally.

```powershell
node --test --test-name-pattern "request scenarios|request policy|route works|routing does not require|route separates|agent connectors" test/flow.test.js
```

These tests verify the policy given the labelled facts. To evaluate language interpretation separately, give a fresh host only the prompts and their referenced context in a disposable project. Compare the observed actions with the expected boundaries. Check actual file and task changes, unnecessary questions, unwanted restatements and whether a learner received the requested depth. Keep any unintended write visible as a failure even if most answers were good.
