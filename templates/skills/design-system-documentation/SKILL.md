---
name: design-system-documentation
description: Reverse-engineer and document the design system used by an existing product so designers, developers and AI agents can reproduce a screen, maintain components and extend the implemented UI.
---

# Design system documentation

Write a reference for the UI that ships in the identified product version. When the request also calls for product documentation, use `product-documentation` alongside this skill. Share the source inventory and deliver two separately navigable documents. A request for this reference alone needs only the design-system document.

## Trace the system before drafting

Use the `software-discovery` method on the actual UI. Locate the application shell, route or scene definitions, layout primitives, theme and style entry points, component definitions and usages, and asset configuration. Inspect relevant design files, stories and tests where available. Compare them with reachable screens and record which claims have runtime evidence. When design specifications and implementation diverge, identify the version and show which behavior a maintainer will encounter.

Inventory each distinct in-scope component, primitive, pattern and screen-specific exception, including mechanisms that live outside a shared library. Give each a chapter or catalog entry. Link repeated uses to that entry. Trace dependencies in both directions for important contracts, from a definition to its consumers and from a screen to the definitions it relies on. If a formal token library is absent, document where values are actually defined and overridden. Identify inaccessible surfaces and unresolved coverage gaps.

## Explain how to reproduce and extend the UI

| Reader question | Evidence and detail to include |
| --- | --- |
| How is a screen assembled? | Walk through one real screen from route or scene entry to shell, layout, nested components, data or event bindings and rendered states. Name the files and symbols in construction order. Show a composition or dependency diagram where it makes the relationships easier to follow. |
| Where do styles come from? | Trace an actual value from its declaration through aliases, inheritance, cascade and local overrides to a rendered property. Cover the implemented typography, color, spacing, layout, icons, elevation and motion conventions. Explain units, theme switches, breakpoints and expressions where present. |
| What does each component accept and do? | Record its purpose, source, anatomy, inputs or props, types, allowed values, defaults, required fields, slots and events as applicable. Describe state transitions, dependencies, accessibility and keyboard behavior. Identify meaningful variant combinations and exceptional behavior. Include verified usage from a real caller. |
| How are assets organized and used? | Locate fonts, icons, images and other relevant assets. Trace a representative asset from its source directory through naming, registration, import or build configuration to a consuming component. Describe variants, fallbacks and replacement steps that the implementation supports. |
| How do I change it safely? | Trace a real extension point. Show where a maintainer would add a variant, substitute an asset or compose a new screen, which consumers could be affected, and how to verify the result. Label a hypothetical extension as an example. Keep the product source intact during documentation work. |

Use compact tables for comparable values and short source excerpts for expressions whose execution order or precedence matters. For example, when a control's padding depends on size and density, show the actual expression, inputs, units and precedence. Work through one real combination to its resolved value. Cite the definition and the caller that selects it. Apply the same approach to responsive, RTL, focus, error or reduced-motion behavior where supported.

Use `decision-extraction` for design rationale. Tie a recorded design choice to its scope, constraints, consequences and decision source. A screenshot can demonstrate the result. A token definition can demonstrate the mechanism. Attribute an intention or rejected alternative only to a record that supports it.

## Make the reference navigable and check it

For a comprehensive reference, include a table of contents, numbered chapters and subsections, and an alphabetical index linking component names, token or style names, assets and reader-facing aliases to their definitions. Keep names consistent with the code and with the companion product document. Use source paths and symbols that a reader with the repository can resolve.

Apply the `editorial-review` method. Reconcile the component and asset inventories with the reference. Reconstruct the example screen on paper from the documented steps, resolve one documented value through the real style chain, and compare the example with the implementation or a rendered view where available. Check code samples, diagram edges, contents links and index destinations in the delivered format. Mark material verification gaps so a reader can tell what was inspected or exercised.
