---
name: product-documentation
description: Document an existing product or project from its implementation. Use for a product handbook, an explanation of project decisions, or the product volume of a paired product and design-system reference.
---

# Product documentation

Start with the product and version the reader will actually use. For a request like “document this project and explain its decisions,” write one project document with the relevant decisions beside the features or workflows they affect. A request for decision history alone can use `decision-extraction` directly. A short how-to can use `user-documentation`.

## Investigate before drafting

1. Establish the product boundary, intended readers, delivery format and available build. If the project cannot be identified, ask for its location. Record the revision, release or configuration when it affects the answer.
2. Apply the supplied `software-discovery` method. Map entry points, navigation, roles and permissions to reachable capabilities. Trace each workflow through its implementation, relevant tests and, where available, a running build. Inspect configuration and feature flags. Record coverage and evidence pointers privately as you go. For a whole-product request, reconcile the feature inventory against the chapters before claiming coverage.
3. Use `decision-extraction` on available decision records, accepted briefs, change records and supplied conversations. For each consequential choice capture the question, current status, scope, recorded reason, alternatives actually considered, consequences and a source pointer where available. Track supersession. An accepted plan can still await implementation. Code can establish how a feature works while its author's reason remains undocumented. Say “Rationale unrecorded” when that distinction matters.
4. If the user also requests design-system documentation, share this discovery pass with `design-system-documentation`. Inspect the UI implementation before drafting either volume. Deliver **two separate documents**, each readable on its own. Put user goals, behavior and product decisions here. Put construction details and UI implementation decisions in the design-system volume. Link between them where a reader needs both.

## Write for a reader using the product

Explain the product's purpose, who uses it and what outcome each role can achieve. Introduce the concepts a reader needs before their first task. Organize features by capability and workflows by reader goal. For each meaningful workflow give its entry point, prerequisites, exact controls or commands, action sequence, expected result and relevant recovery paths. Explain what changes for different permissions, states or configurations. Use the actual interface vocabulary throughout.

For example, if the running build labels an action **Download CSV** and an older brief calls it **Export**, use the current label in the procedure. If only owners can perform it, state that before the first step. Attribute the restriction's rationale only when a source explains it.

For a comprehensive reference, give the document a table of contents, numbered chapters and subsections, and an alphabetical subject index with links to sections or verified page references. Index reader terms, aliases and significant decisions. A glossary defines terms and can complement the index. Use a worked example from the product for a multi-step task. Include a workflow or state diagram when it clarifies a branch, handoff or recovery path. Explain the result in text as well.

## Verify the document

Use the supplied `editorial-review` method. Follow a key procedure from the finished text, confirm the labels and permissions against the named version, and check examples, decision references, diagram branches, contents links and index destinations. Identify claims established by source inspection and any material gaps in runtime or role coverage. Preserve the requested file format and existing documentation layout. Deliver the requested documents and keep analysis notes out of the reader's way.
