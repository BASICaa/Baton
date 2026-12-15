---
name: design-color-palettes
description: Create, extend, or audit meaningful color palettes for brands, websites, apps, games, HUDs, characters, worlds, and charts. Use for small swatch sets, large color systems, light/dark themes, design tokens, and accessible foreground/background pairs. Derive color choices from the project brief and verify the actual combinations used.
---

# Design Color Palettes

## Understand the brief

Read the project, current tokens, and approved art direction first. Determine audience and locale, typical environment, project tone, intended actions, surface types, supported modes and targets, and existing brand/game colors. If the brief is incomplete, state reversible assumptions and show one viable direction. Ask only if a missing decision would materially change the outcome.

Explain each leading color in terms of the project’s subject, materials, environment, visual references, brand, or player task. Color–emotion associations are contextual. Treat them as design hypotheses, especially when an audience, culture, or mechanic is involved. When unfamiliar projects need exploration, compare two distinct directions with their trade-offs before settling on one. Preserve approved brand or art colors and add accessible near neighbors for constrained uses where needed.

## Design the color system

1. Sketch usage first. List actual surfaces, text, actions, interactive states, feedback, and game/data cues. Decide what should dominate, what should recede, and what competes for attention.
2. Pick a primary accent and flexible neutral family. Add other families only when they serve roles. Consider analogous hues for coherent environments and complementary emphasis when useful. Tune value and chroma in context. Reserve intense colors for the actions, characters, or signals that warrant attention.
3. Develop ramps by deliberate lightness steps with controlled chroma and optional hue shifts. Use OKLCH or another suitable perceptual model to explore ramps and export values in a supported gamut. Reduce chroma or apply consistent gamut mapping when colors are out of range. Recheck the final exported values. When intermediate steps collapse after mapping, adjust the ramp or remove redundant steps.
4. Keep color references, meanings, and component usage distinct:
   - **Primitive:** `color.blue.600`, `color.stone.050`, `color.amber.700`.
   - **Semantic:** `surface.canvas`, `text.primary`, `action.primary.bg`, `action.primary.fg`, `border.strong`, `focus.ring`, `status.warning.bg`, `status.warning.fg`.
   - **Component:** `button.primary.bg.hover`, `hud.health.fill`, `mask.slot.focus`, only where a component needs an explicit mapping.
5. Map semantic roles separately for each requested mode. Design dark mode against its own surfaces and interaction states. Document foreground/background pairs. Include default, hover where supported, pressed, focus, selected, disabled, and feedback states where relevant.
6. For charts, pick qualitative hues for unordered series, a sequential ramp for ordered values, or a diverging scale only when there is a meaningful midpoint. Add direct labels, patterns, markers, or other differentiation as needed. For games, distinguish world materials, character readability, team/enemy/ability cues, and UI tokens. Pair essential color cues with a symbol, readable label, silhouette, pattern, or another accessible channel.

## Choose output size deliberately

- **Compact:** Deliver the core palette plus example pairings for the real surfaces.
- **Large:** Deliver a swatch matrix organized into useful families such as neutral, brand, secondary, info, success, warning, danger, gameplay, and data. Around 6–10 ramps of 7–12 steps can be a starting scale for an explicit large request. Adjust the family and step counts to actual roles, and disclose any omitted categories. Include intended uses, per-mode aliases, and component state mappings. Keep ornamental or experimental swatches in a reference section so unrelated screens cannot reassign their meaning.
- **Extend an existing palette:** Preserve identifiers and compatible modes by default. Show proposed new roles or replacements and list the components that would change.

## Verify real pairings

- For web WCAG 2.2 AA, check normal text at 4.5:1 and large text at 3:1. Check necessary visual information for identifying applicable controls/states and graphical objects at 3:1 against the relevant adjacent colors, subject to the criterion's exceptions. Check real foreground/background pairs after opacity, overlays, or gradients are composited. Check visible keyboard focus separately. Compare unrounded ratios to thresholds. Large or normal text status follows the standard, not the token name.
- For games, inspect rendered scenes in the target engine, including bright and dark backgrounds, shaders or tone mapping, and game states that affect visibility. Use platform accessibility guidance. Check grayscale and representative color-vision simulations as diagnostics and test with players where possible. State what was measured and which checks are pending. Palette math alone does not establish game accessibility.
- Verify token names resolve, aliases have no cycles, modes cover required roles, and the export preserves intended values. Report failures and fix pairs or restrict their documented use. Avoid claiming accessibility conformance from a palette or a simulation.

## Deliver

Provide art-direction rationale, labeled swatches with sRGB hex (and OKLCH when useful), role/state and mode mappings, a measured contrast table, and a small preview of the requested surfaces. For implementation, use the existing token source and engine conventions, or hand off CSS custom properties, compatible DTCG JSON, Figma variable mappings, or Godot Theme values in the requested format. Keep one authoritative token source and derive exports from it when multiple formats are needed.

References: [W3C CSS Color 4](https://www.w3.org/TR/css-color-4/) · [WCAG 2.2](https://www.w3.org/TR/WCAG22/) · [Radix scale](https://www.radix-ui.com/colors/docs/palette-composition/understanding-the-scale) · [Adobe Spectrum](https://spectrum.adobe.com/page/using-color/) · [DTCG format](https://www.designtokens.org/tr/2025.10/format/) · [ColorBrewer](https://colorbrewer2.org/) · [Xbox additional cues](https://learn.microsoft.com/en-us/xbox/accessibility/xbox-accessibility-guidelines/103) · [Lospec](https://lospec.com/palette-list)
