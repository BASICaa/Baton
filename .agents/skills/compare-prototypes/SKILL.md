---
name: compare-prototypes
description: Show a standard proposal and its creative alternative at equal fidelity when a visual comparison would help. Make an interactive local prototype only when an artifact is requested or authorized.
---

# Compare prototypes

Use the same audience, task, starting data, constraints, device size and success measure in both versions. Represent the actual difference in behavior. Keep the recommendation hidden until the viewer can try both.

- For UI and UX, show the key user action, resulting state and an error or recovery where relevant.
- For a game mechanic, make the rule playable with a meaningful choice, consequence and replay. Use original examples.
- For architecture, show two labeled diagrams or let the viewer trace the same event, failure and retry through the components.
- For an algorithm, step through identical inputs and compare intermediate states.
- If the difference is purely contractual or verbal, use a short tradeoff comparison and skip the artifact.

## Output

For advice alone, provide the visual inline if possible, with diagrams or side-by-side states. Preserve read-only scope. For an authorized file, use the Flow CLI recorded in .flow/AGENTS.md. Start from the toolkit's `examples/loop-comparison.json`. Use `node FLOW prototype build --source FILE --out examples/comparison.html --project PROJECT`. Choose a new output path every time. Input may also come from standard input with `--source -`.

Use the same input as `ideas evaluate`, plus `preview` with a shared `prompt` and `test`. Set `preview.standard` and `preview.creative` to objects with the exact finalist title and a `screens` array. Provide 2–18 screens per approach. Each has a title, body, optional code, optional items and zero-based active item, and up to five actions containing label and zero-based destination `to`. An empty actions array completes the journey. Every screen must be reachable and allow completion. Keep all input plain text and use synthetic, non-sensitive data.

Open the result locally. Exercise both journeys, wrong choices, restarts, keyboard interaction, narrow screens and the recommendation toggle. Report exactly what was tested. The comparison illustrates a proposed mechanism. It cannot establish production quality or user preference. Leave project tasks and publication separate.
