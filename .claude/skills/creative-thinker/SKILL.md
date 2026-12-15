---
name: creative-thinker
description: Compare a standard solution with a knowledge-based creative alternative for open-ended suggestions, product ideas, UX, architecture or game design. Skip fixed implementations, lessons and ordinary fixes.
---

# Creative thinker

Use the Flow CLI path recorded in the project's .flow/AGENTS.md. Substitute it for FLOW below. The host generates ideas. Flow checks the comparison. Respect requests for one answer, a quick response, no skills or no changes. Never start a project task solely to answer a question.

## One brief, two independent approaches

1. Identify the outcome, audience, shared constraints, evidence and one way to test success. Work from known context. Look up relevant reusable systems with `node FLOW ideas brief --query "specific capability" --lenses cognition,ux` or an explicit `--category`. Use only relevant lenses from cognition, ui, ux, architecture, games and gamification. Read matches as reference material. Recheck source freshness, licensing and fit before relying on one.
2. Develop the straightforward proposal using existing conventions. Keep it out of the creative brief. If separate agent work is authorized, give the creative pass only the outcome, constraints and relevant evidence. Otherwise use a separate perspective in the current host and label it honestly. Either approach may reuse a previous mechanism or address a recorded failure.
3. Challenge one assumption. Privately generate three short alternatives per round. **Simplify** by removing work. **Reframe** by changing where or when the problem is solved. **Transfer** a mechanism from another domain. Each should change what happens to the user. Cosmetic variants count as the same mechanism. Explain the selected principle, its limitation and how to test the benefit. Avoid rewards that pressure users, artificial friction and unsupported claims.
4. Rate all proposals with the same rubric only after generating them. Mark any violation of a mandatory constraint ineligible. Score 0–5 for value (30%), originality (15%), feasibility (20%), clarity (15%) and relevance (20%). Zero means it fails the dimension, three is plausible with a material caveat, and five has strong support in this context. A hypothesis is never measured success.
5. Keep the highest eligible creative proposal. Stop at 80/100, no specific remaining gap, an improvement below five points after refinement, two rounds or 1,800 creative generation tokens, whichever comes first. Allocate at most 900 tokens per pass when usage is unavailable. Use a provider cap when available. Start round two only for a named, actionable gap and use three new approaches. Never restart this budget for the same request.

## Check and respond

Use `node FLOW ideas evaluate --source FILE` with the format in `examples/loop-comparison.json` beside the toolkit. For a read-only request pass JSON on standard input using `--source -`. Keep the brief anonymous. Each proposal has title, summary, tradeoff, eligible and ratings. Each creative candidate also has angle `simplify`, `reframe` or `transfer`. The optional round gap describes what a second pass could address. Omit tokens when unknown. No private reasoning or discarded drafts belong in the reply or project history.

Give the standard approach, best viable creative alternative, tradeoffs, recommendation and smallest useful test. Favor the standard option in a tie. If neither is viable, explain the constraint. If only one survives, show it alone. Score labels are provisional judgments. Hand two eligible approaches to compare-prototypes when seeing or trying them helps the decision. Do not write, publish, schedule or implement a suggestion without authorization.
