---
name: design-project-systems
description: Plan, build, or review visual design systems and UI architecture for websites, apps, and games. Use for information architecture, themes, responsive layouts, site-wide web motion, component libraries, HUDs, character screens, and frontend or Godot UI. Also supports explicitly requested software system design for architecture, APIs, persistence, and failure handling.
---

# Design Project Systems

Build around a real user task, player decision, or accessibility need. Apply the existing project’s design language and conventions. Use `design-color-palettes` when color art direction, ramps, or theme contrast need deeper work.

For an explicitly engineering-focused system design task, start with the software architecture workflow below. Use both workflows when the brief includes a UI and its supporting system.

## Learn the product

Read the brief, existing screens, design sources, and normal entry points. Record target users, input devices, screen sizes, languages, implementation stack/version, known constraints, and the scope of the change. Separate confirmed requirements from provisional decisions. Study relevant work for its structure and interactions and create an original visual direction.

## Information architecture

- Inventory what users or players need to find, decide, or do. Use their words for destinations and actions. Sketch destinations, labels, key flows, and recovery. Where possible, validate labels through card sorting and check findability through tree testing with actual participants. Mark simulated walkthroughs as such.
- For a game, classify information by urgency and relationship to the game world. Use the gameplay HUD for immediate decisions, world cues for information associated with a character or object, character and inventory screens for comparison and longer decisions, and transient feedback for a recent event. Add detail only when the decision requires it.
- Design the highest-priority flow and its recovery path before expanding the system. Include empty, loading, error, and unavailable states where the flow can reach them.

## Foundations, components, and layout

1. Define type roles and font fallbacks, spacing, grid/containers, sizes, borders and elevation, icon treatment, color roles, motion intent, and localization behaviors. Specify defaults and purposeful exceptions. Use reusable tokens only where they express repeated decisions.
2. Define each component's purpose, anatomy, state, variants, inputs/outputs, focus, labeling, and responsive behavior. Check disabled, selected, hover where supported, focus, pressed, and error states as appropriate. Use components that already fit the job. Keep related components and patterns together.
3. In web UI, use semantic HTML, practical responsive layout, keyboard-operable controls, and checks against the project's accessibility target. Consider container queries when a component’s behavior depends on its available space. Test mixed-script, long text, and Persian RTL if supported.
4. In Godot, match the engine version. Use native `Control` and `Container` layout, shared `Theme` resources, and focus navigation. Decide how screens scale or rearrange at supported aspect ratios. Define default focus, back/cancel, and focus return after a modal.
5. Keep authoritative state in the domain that owns it. UI can hold ephemeral selection. Send actions to the owner and render the result. Reuse a small component with explicit inputs and events before introducing an abstraction. Reserve global state for genuinely shared responsibilities.

## Group controls by the task they serve

For a visual task, draw the boundaries of one decision before sizing its panel. Put a filter beside the action that refreshes its results, pagination with the list it moves, and the explanation with its heading. Use a smaller gap within a group and a larger gap between decisions. Choose both from the project's spacing scale.

For a single readable column, size the enclosing surface to the column plus its padding and give it equal outer inline margins. Keep headings, results, feedback and actions on that same axis. Two concurrent tasks can use a wider grid when both regions have content. Collapse an absent region and preserve navigation if another page of results is reachable.

Center a short empty-state heading and explanation together in both axes of their message area. Give the two lines the same text alignment and center their constrained text boxes. Keep longer form labels and evidence aligned to the logical reading edge. Use inline start/end for RTL and preserve keyboard reading order when the layout stacks.

Inside a control, check both edge-to-content distances and the gap between icon and label. Compare the visible chevron stroke and the first visible glyph in a rendered screenshot. Native arrows and transparent space inside SVGs can make equal CSS padding look uneven. Check short and long labels, keyboard operation, narrow widths and forced colors.

At phone, intermediate and wide widths, inspect a short message, a wrapped translation and a populated panel. Compare opposite insets using bounding boxes and check the rendered text as well. Make sure each action stays near what it changes when the content grows, disappears or fails to load.

Sources checked 26 November 2026. [NN/g on proximity](https://www.nngroup.com/articles/gestalt-proximity/) · [NN/g on common region](https://www.nngroup.com/articles/common-region/) · [W3C on RTL layout](https://www.w3.org/International/questions/qa-html-dir.en)

## Handoff and verify

Deliver a short brief, screen/flow map, foundation and token specifications, and representative components in their important states. Implement the smallest slice that proves the design in a real browser or the target engine. Document specs in the project's established format or use a compact `DESIGN.md` if no format exists.

Verify a real task, recovery, narrow and wide layouts, relevant localization, and keyboard/controller flow. Include a capture, test result, reproduced problem, or pending check. For a HUD, exercise gameplay conditions. For a character loadout, verify preview, confirm, cancel, and the committed state shown in the HUD where supported. Record which choices need real user feedback.

## Site-wide web motion

For a request about a whole site, start from its route definitions and role navigation. Include public browsing, multi-step transactions, signed-in self-service, staff tools, and shared overlays where present. Group routes that use the same component and behavior. Record the routes covered by each group and any route or state you could not open. A representative screen proves that pattern only.

For each distinct interaction, write down the user action, what changes, what the user needs to notice, how often they repeat it, and what happens if they reverse it mid-transition. Choose an instant update when movement adds no information. Reuse existing timing tokens and approved artwork. A frequent filter or shortcut should accept the next input immediately. A rare reveal can draw attention to one result while the rest of the page stays still. Use timing and easing to show continuity, a small press response to acknowledge input, or a shared origin to connect a panel to its trigger. Reserve overshoot and secondary flourishes for moments where they explain something. [Carbon motion guidance](https://carbondesignsystem.com/elements/motion/overview/) · [Kowalski on frequency](https://emilkowal.ski/ui/you-dont-need-animations) · [Salaja’s interactive examples](https://www.userinterface.wiki/demo)

| Interaction | Design and verification |
| --- | --- |
| Browsing, navigation and overlays | Keep the main action available during a reveal. Open, dismiss, reopen and navigate Back during transitions. Anchor a disclosure to its trigger and restore focus on dismissal. For RTL step navigation, test forward and back against the actual reading order. Keep non-directional icons stable. |
| Selection, inputs and frequent actions | Keep hit areas and icon-to-text spacing stable as things move. Check touch, keyboard and rapid repeated input. Preserve a visible focus ring and a persistent selected cue. Movement cannot repair an undersized target. [Fitts’s law](https://lawsofux.com/fittss-law/) |
| Loading, completion and recovery | Show the actual pending state promptly. Under delayed and out-of-order responses, only the current result may appear. Keep errors readable and attach retry to the affected region. Use an appropriate programmatic status for updates that should be announced without moving focus. [W3C status messages](https://www.w3.org/WAI/WCAG22/Understanding/status-messages.html) |
| Illustrations, scroll and automatic motion | Supply a readable static frame. For nonessential moving information that starts automatically, runs over five seconds and accompanies other content, provide a way to pause, stop or hide it. Test that control independently of the operating system preference. [W3C pause, stop, hide](https://www.w3.org/WAI/WCAG22/Understanding/pause-stop-hide.html) |

Start with usable static states. Enable optional movement when the system allows it. In reduced motion, test that the same content, focus, progress and recovery remain available immediately, including when a transition is interrupted. Prefer transform and opacity for moving elements. If a sequence stutters, record a browser performance trace and inspect layout, paint and dropped frames on the affected viewport. [W3C reduced-motion technique](https://www.w3.org/WAI/WCAG22/Techniques/css/C39) · [Browser profiling tutorial](https://web.dev/articles/animations-guide)

Handoff one row per interaction family in the existing project artifact. Include the routes and roles, decision to keep/change/remove movement, normal and reduced behavior, inputs and viewport actually tested, plus a recording or reproducible check. Capture timing or interruption with a recording or browser test. A still image can verify the final layout. Complete and review one section before advancing to the next.

### Data, step and control transitions

- In the handoff, name the action and real state change. Describe both entry and exit, the element that stays anchored, direction, timing and dwell, any height changes, and ownership of scroll and focus. Specify what a rapid repeat, Back, stale response, unsupported browser, or reduced-motion preference does. Apply the existing Flow replan rule if the state or ownership differs in implementation.
- A directional shared axis can clarify movement through a short wizard. Keep the shell stable and reverse direction on Back. Keep one interactive view, accept the next input promptly, and cancel superseded motion. For data changes, keep the affected row or trigger in place, show the true state immediately, and animate just the replacement or relevant height if that helps the user follow it. Distinguish selected, accepted, skipped, unknown and failed where the product uses those states. Pair color with words or an unambiguous icon.
- Give disclosures a recognizable origin and a clear seam if they reveal an inset panel. Keep their expanded state accurate, hide focusable content when collapsed, and preserve deep links and keyboard use. For buttons, a small change in elevation from rest to press can acknowledge input. Keep the hit area and surrounding layout stable. Preserve keyboard focus and committed state without motion. Scope hover treatments to devices that can hover.
- Review actual normal-speed desktop and mobile playback before signing off on motion. Exercise both directions, reveal open and close, mid-motion interruption, keyboard and reduced motion. Include delayed or out-of-order updates when async behavior is in scope. Record timings and whether mobile evidence came from emulation. A static capture is evidence of layout only.

[Material transition patterns](https://m2.material.io/design/motion/the-motion-system.html), [Carbon motion](https://v10.carbondesignsystem.com/guidelines/motion/overview/), [GOV.UK buttons](https://design-system.service.gov.uk/components/button/) and [task states](https://design-system.service.gov.uk/components/task-list/), [WAI disclosure](https://www.w3.org/WAI/ARIA/apg/patterns/disclosure/), [same-document View Transitions](https://developer.chrome.com/docs/web-platform/view-transitions/same-document).


### Optional motion and effects

- For promotional web pages, choose a reference that suits the project and identify what the motion needs to communicate. Adapt a technique to the project’s own layout, branding, and media. Review a rendered capture and check the real page on a small viewport and with reduced motion enabled. Keep primary content and actions available throughout. [MotionSites Web Builder](https://github.com/Motionsites-AI/claude-skill) · [Reduced motion](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/At-rules/%40media/prefers-reduced-motion)
- For a game with compatible pixel art, draft and render one effect in context, review it, then export the selected version. Verify timing against the actual gameplay event, pivot, and contrast over representative backgrounds. Use an additional cue when an effect conveys essential information. [pixelfx](https://github.com/patch-gg/pixelfx) · [Sprite Fusion VFX workflow](https://www.spritefusion.com/blog/how-to-make-good-pixel-art-effects-with-claude)

## Software architecture workflow

1. Identify the target behavior, actors, existing systems, data owners, constraints, and most important failure scenarios. Write measurable latency, availability, concurrency, or performance targets only when relevant. Label assumptions and identify the evidence needed to validate them.
2. Describe the request or event path from input through business rules, storage, and result. Define contracts, ownership, and authorization where relevant. Draw a small C4 context or container view when it clarifies boundaries. Use a sequence diagram for important decisions around ordering, retries, or concurrent changes.
3. Choose the simplest structure that fits the project. Compare an alternative only when the trade-off affects the decision. Add services, queues, or caches when a requirement or measurement justifies their operational cost. Document the decision and revisit conditions.
4. For writes, define the invariant and enforce it at the authoritative boundary. Consider transactions or atomic updates, unique constraints, duplicate requests, conflict handling, and retries as appropriate. Test the high-risk case with isolated fixtures, including concurrent or repeated requests when the design requires them. Keep production data and credentials outside the test scope.
5. Hand off the diagram or flow, the contracts, failure and recovery behavior, and one implementation slice with verification. Label assumptions and any untested workloads. Keep documents proportionate to the project.

Architecture sources: [C4](https://c4model.com/) · [arc42 overview](https://arc42.org/overview/) · [Azure architecture styles](https://learn.microsoft.com/en-us/azure/architecture/guide/architecture-styles/) · [Monolith First](https://martinfowler.com/bliki/MonolithFirst.html)

References: [NN/g IA and navigation](https://www.nngroup.com/articles/ia-vs-navigation/) · [NN/g tree testing](https://www.nngroup.com/articles/tree-testing/) · [Google Labs DESIGN.md](https://github.com/google-labs-code/design.md) · [ARIA patterns](https://www.w3.org/WAI/ARIA/apg/patterns/) · [Godot containers](https://docs.godotengine.org/en/stable/tutorials/ui/gui_containers.html) · [Godot themes](https://docs.godotengine.org/en/stable/tutorials/ui/gui_skinning.html) · [Godot focus](https://docs.godotengine.org/en/stable/tutorials/ui/gui_navigation.html)

## Persian UI copy and website guides

For a Persian interface, use `persian-ui-localization` for visible labels, accessible names, errors and confirmations. Give the writer the action, its consequence, the screen state and the product's approved terminology. Closing an unsaved form and cancelling a booked order need different labels. Preserve placeholders and check the resulting strings with mixed-direction text at narrow widths.

When a website guide or help page is in scope, use `user-documentation`. For an unfamiliar journey, use `software-discovery` to establish the reader's role, the controls they can reach and the result they should see. Match guide steps to the labels on the screen. For an original Persian guide use `plain-persian-writing`. For an English source guide use `persian-translation`.

Use the named skills from the project when installed, or from the owning Flow toolkit's `templates/skills/<name>/SKILL.md`.

## Project reference documents

For a request to document the implemented UI for other designers or developers, use `design-system-documentation`. Trace a shipped screen, its component contracts and its style dependencies before writing the reference.
