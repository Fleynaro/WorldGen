# WorldGen Contributor Guide

## Project purpose

WorldGen is a browser-based, schema-driven procedural world generator built with TypeScript and Three.js. It is an interactive editor, not just a game: typed builders create inspectable world objects; objects expose metadata, spatial anchors, documented properties, and callable methods; the editor lets users regenerate, fly through, inspect, and modify a seeded world.

## Language policy

- Use English for all project-authored content: source code, identifiers, comments, documentation, UI copy, schema descriptions, labels, and commit-facing project metadata.
- Keep code comments in English.
- Do not introduce Russian strings into the application UI or source documentation.

## Architecture rules

- Keep builders in their own folders under `src/builders/`; use nested category folders where useful.
- Declare every builder's input with the shared schema DSL. Derive TypeScript input types from those schemas; do not maintain parallel hand-written parameter interfaces.
- Describe every public input and method argument in English. Prefer nested schema fields over opaque JSON blobs.
- Register builders through the runtime registry. Resolve builders by identity, builder type, output object type, and the composable query DSL rather than importing concrete implementations throughout the application.
- Represent generated entities as `WorldObject` instances with typed object kinds, schema-described properties, documented anchors, and documented methods.
- Use Three.js groups and meshes for visible geometry. Keep anchor volumes separate from presentation meshes when necessary; mark invisible spatial helpers explicitly and support a debug visualization mode.
- Preserve deterministic generation: the same seed and builder configuration must produce the same result.
- Keep rendering, generation, schema/registry infrastructure, and editor UI in separate modules.
- Favor strict TypeScript. Do not weaken compiler settings or replace typed structures with `any` to make code compile.

## Builder and object contracts

- Builders are composable functions with a typed schema, declared input/output object types, and a stable registry identifier.
- Use `schema.builderReference({ builderType, outputType, description })` for any input that selects another builder. UI controls must resolve these references from the runtime registry; do not hardcode builder choices in UI modules.
- The Model Library discovers entries with `BuilderRegistry.list()` and derives category filters and parameter controls from each registered definition's `inputSchema`. Adding a registered builder must not require an edit to the Model Library UI. Keep input schemas descriptive and give instance fields an object-specific description so the library can construct compatible preview fixtures.
- Builders may receive existing objects or builder references. A builder query can constrain builder type, produced object type, schema fields, nested values, and an explicit predicate fallback.
- Object metadata, anchors, properties, and methods must survive deep-copy operations. A copied object must have independent mutable method state and geometry hierarchy.
- Method schemas describe their arguments and result behavior. Numeric normalized controls must expose usable minimum, maximum, and step metadata to the editor.

## Quality bar

- Keep the project runnable with `pnpm dev` and production-buildable with `pnpm build`.
- When investigating a generation or application defect, inspect the relevant recent entries in the GUI log viewer and `logs/worldgen.log` before deciding on a fix. Use recorded builder inputs, rejection diagnostics, and errors to guide the investigation; add useful diagnostic events when the available logs do not explain the failure.
- Add Vitest unit tests for complex procedural algorithms, especially routing, collision/clearance checks, lot allocation, district falloff, and deterministic seeded planning. Run them with `pnpm test:unit` whenever those algorithms change.
- Every builder must have a representative visual preview case in `src/builder-lab.ts`. Use realistic parameters from its schema; for placement builders, provide the required generated landscape or house fixture. New builders must be registered before they can appear in the lab.
- Mark builders that require large worlds or many meshes with `preview: { mode: 'on-demand', reason }` in their registered definition. The Model Library should build these previews only after a user requests them; ordinary models should load as their cards enter view.
- Before finishing a new or changed 3D builder, run `pnpm test:visual`. It type-checks the Playwright suite and builds every registered builder in Chromium, checking that each output contains renderable geometry. It does not rewrite screenshot assets. Run `pnpm test:visual:rewrite` only when screenshot files are intentionally being refreshed; it writes a four-angle PNG with the parameter caption into each builder's `screenshots/` folder. To limit an intentional refresh, pass `--rewrite-builder=builder.id` (or a comma-separated list of builder IDs), for example `pnpm test:visual:rewrite --rewrite-builder=city.roads,city.skyscraper`. The city-profile browser test writes `src/world/screenshots/city-profile.png` only when `world.city-profile` is explicitly included. Review and remove unintended PNG changes from the diff. Use `pnpm test:visual:headed` to watch a non-rewriting run, or `pnpm test:visual:ui` to debug a test interactively.
- Keep visual evidence beside the builder source, for example `src/builders/trees/conifer/screenshots/tree-conifer-procedural.png`. Two builders implemented in the same builder folder may keep separate images in the same `screenshots/` directory. Re-run the visual suite after changing geometry, defaults, materials, anchors, or placement logic, and review the updated images before accepting them.
- For every new feature, bug fix, or other project change, add or update its entry in `docs/change-history.md` before finishing. Keep one chronological section per user prompt, include a faithful English rendering of the source request, summarize the work, link every changed project file with relative Markdown links, and record verification performed. Never replace or delete earlier history entries.
- Always run `pnpm format` after making project changes and before finishing the task. Then run `pnpm format:check` to confirm the repository is formatted.
- Update `docs/architecture-plan.md` when the approved implementation sequence or architectural decisions materially change.
- Prefer small, discoverable modules over a single application file.
- Avoid unrelated dependencies; explain any new runtime dependency in project documentation.
