# WorldGen Change History

This log follows the chronological order of the user prompts in the project conversation. Prompt text is rendered faithfully in English to comply with the project's English-only language policy. The original conversation did not provide reliable per-turn timestamps, so entries are numbered instead of assigning dates.

## 01. Create a TypeScript and Three.js World

### User prompt

> Create a TypeScript project that uses Three.js. Install the packages with pnpm and use modern tooling. Make a 3D game with generated terrain, trees, and a small house. Let me fly through the world. Build the game and install all required packages.

### Work completed

- Set up the pnpm-based TypeScript, Vite, and Three.js application.
- Created the first generated 3D world and basic flight navigation, which later evolved into the schema-driven editor described in entry 04.

### Files

- [package.json](../package.json), [pnpm-workspace.yaml](../pnpm-workspace.yaml), [tsconfig.json](../tsconfig.json), [tsconfig.node.json](../tsconfig.node.json), [vite.config.ts](../vite.config.ts)
- [index.html](../index.html), [src/main.ts](../src/main.ts), [src/style.css](../src/style.css)
- [src/viewport/create-renderer.ts](../src/viewport/create-renderer.ts), [src/viewport/flight-controller.ts](../src/viewport/flight-controller.ts)

## 02. Set a Goal

### User prompt

> Set a goal.

### Work completed

- Created a persistent project goal to build the requested Three.js world generator and carry the implementation through to a working result.

### Files

- No project files changed. The goal was recorded in the conversation's goal tracker.

## 03. Add a Git Ignore File

### User prompt

> Create a `.gitignore` file.

### Work completed

- Added ignores for dependencies, build output, caches, local environment files, logs, editor folders, and operating-system metadata.

### Files

- [.gitignore](../.gitignore)

## 04. Rebuild WorldGen as a Schema-Driven Generator

### User prompt

> Rename the package to WorldGen and turn the project into a flexible world generator rather than just a game. Organize builders into their own categorized folders. Each builder must be a typed function with an input schema whose fields have English names and descriptions. Use inherited interfaces and schemas, a shared object base, object and builder kinds, and schemas that describe nested values, methods, method arguments, and builder outputs.
>
> Generated world objects should contain geometry, metadata, typed anchors, documented properties, and callable methods. Anchors must support points, visible or invisible polygons and volumes, placement surfaces, and debug visualization. Objects must be copyable with their geometry, metadata, anchors, properties, and methods intact. Builders should compose other builders or existing objects and be discoverable through a runtime registry and a flexible schema-query DSL with nested filters and callback predicates.
>
> Build a landscape builder with configurable terrain, seasons, rivers, clearings, mountains, anchors, and an elevation method. Add builders for trails, forests, grass, standalone houses, house placement, tables, and interior furniture placement. Compose these builders through nested landscape parameters. The house must have visible walls, windows, a door, an interior floor anchor, and a real-time door-opening method.
>
> The application must generate a seeded world at startup, allow seed changes and regeneration, support flight, and let me select objects to inspect their properties, anchors, and methods. Show normalized numeric methods as sliders. Keep strict TypeScript, English-only project content, and English code comments. First write a thoughtful plan in `docs`, then implement it. Create an English `AGENTS.md` explaining the project, language rules, and important contributor guidance. Use a project-owned schema DSL where types are inferred from schemas.

### Work completed

- Replaced the prototype direction with the `WorldObject`, schema DSL, builder registry, deterministic build context, composer, inspector, flight, selection, anchor debug, and copy architecture.
- Added the English contributor guide and architecture plan before documenting subsequent feature iterations.

### Files

- [AGENTS.md](../AGENTS.md), [docs/architecture-plan.md](architecture-plan.md), [README.md](../README.md)
- [package.json](../package.json), [pnpm-workspace.yaml](../pnpm-workspace.yaml), [index.html](../index.html), [src/main.ts](../src/main.ts), [src/style.css](../src/style.css)
- [src/core/schema/schema.ts](../src/core/schema/schema.ts), [src/core/schema/common.ts](../src/core/schema/common.ts)
- [src/core/world/world-object.ts](../src/core/world/world-object.ts), [src/core/world/anchor.ts](../src/core/world/anchor.ts)
- [src/core/builders/build-context.ts](../src/core/builders/build-context.ts), [src/core/builders/builder-registry.ts](../src/core/builders/builder-registry.ts), [src/core/builders/register-default-builders.ts](../src/core/builders/register-default-builders.ts)
- [src/builders/landscape/landscape.builder.ts](../src/builders/landscape/landscape.builder.ts), [src/builders/landscape/landscape.schema.ts](../src/builders/landscape/landscape.schema.ts), [src/world/default-world.ts](../src/world/default-world.ts)
- [src/builders/trails/trail.builder.ts](../src/builders/trails/trail.builder.ts), [src/builders/trails/trail.schema.ts](../src/builders/trails/trail.schema.ts)
- [src/builders/forest/forest.builder.ts](../src/builders/forest/forest.builder.ts), [src/builders/forest/forest.schema.ts](../src/builders/forest/forest.schema.ts)
- [src/builders/grass/grass.builder.ts](../src/builders/grass/grass.builder.ts), [src/builders/grass/grass.schema.ts](../src/builders/grass/grass.schema.ts)
- [src/builders/trees/conifer/tree.builder.ts](../src/builders/trees/conifer/tree.builder.ts), [src/builders/trees/conifer/tree.schema.ts](../src/builders/trees/conifer/tree.schema.ts)
- [src/builders/house/house.builder.ts](../src/builders/house/house.builder.ts), [src/builders/house/house.schema.ts](../src/builders/house/house.schema.ts)
- [src/builders/house-placement/house-placement.builder.ts](../src/builders/house-placement/house-placement.builder.ts), [src/builders/house-placement/house-placement.schema.ts](../src/builders/house-placement/house-placement.schema.ts)
- [src/builders/table/table.builder.ts](../src/builders/table/table.builder.ts), [src/builders/table/table.schema.ts](../src/builders/table/table.schema.ts)
- [src/builders/interior-layout/interior-layout.builder.ts](../src/builders/interior-layout/interior-layout.builder.ts), [src/builders/interior-layout/interior-layout.schema.ts](../src/builders/interior-layout/interior-layout.schema.ts)
- [src/viewport/create-renderer.ts](../src/viewport/create-renderer.ts), [src/viewport/flight-controller.ts](../src/viewport/flight-controller.ts), [src/viewport/selection-controller.ts](../src/viewport/selection-controller.ts), [src/viewport/anchor-debug-layer.ts](../src/viewport/anchor-debug-layer.ts), [src/ui/inspector.ts](../src/ui/inspector.ts)

## 05. Fix Rivers, Grass, House Selection, GUI, and Anchors

### User prompt

> Fix the following issues: rivers are almost invisible and grass looks buried underground; the house roof is inverted and the selection outline does not match the house rotation; trees must not grow in rivers; trees, grass, sky, and clouds should have separate builders and be selectable; increase GUI text size and organize less important information into tabs or collapsible sections; clicking an object with the left mouse button in flight mode should select it and return to the GUI; label anchors when anchor display is enabled; add a per-anchor highlight toggle button.
>
> Set a goal and implement the fixes.

### Work completed

- Improved river-channel visibility, grass placement and density, and river exclusion for vegetation.
- Rebuilt the house roof panels, made selection outlines follow local object rotation, and added tree-instance selection.
- Added separate sky and cloud builders, anchor labels and per-anchor highlight toggles, flight-mode selection, and collapsible inspector sections with larger text.
- Recorded and completed a goal for this feature batch.

### Files

- [src/builders/landscape/landscape.builder.ts](../src/builders/landscape/landscape.builder.ts), [src/builders/landscape/landscape.schema.ts](../src/builders/landscape/landscape.schema.ts)
- [src/builders/forest/forest.builder.ts](../src/builders/forest/forest.builder.ts), [src/builders/grass/grass.builder.ts](../src/builders/grass/grass.builder.ts), [src/builders/grass/grass.schema.ts](../src/builders/grass/grass.schema.ts)
- [src/builders/house/house.builder.ts](../src/builders/house/house.builder.ts)
- [src/builders/sky/sky.builder.ts](../src/builders/sky/sky.builder.ts), [src/builders/clouds/clouds.builder.ts](../src/builders/clouds/clouds.builder.ts)
- [src/core/schema/common.ts](../src/core/schema/common.ts), [src/core/builders/register-default-builders.ts](../src/core/builders/register-default-builders.ts)
- [src/core/world/anchor.ts](../src/core/world/anchor.ts), [src/viewport/anchor-debug-layer.ts](../src/viewport/anchor-debug-layer.ts), [src/viewport/selection-controller.ts](../src/viewport/selection-controller.ts)
- [src/main.ts](../src/main.ts), [src/ui/inspector.ts](../src/ui/inspector.ts), [src/style.css](../src/style.css), [src/viewport/create-renderer.ts](../src/viewport/create-renderer.ts)

### Verification

- `pnpm build` passed. Vite reported a non-blocking bundle-size warning.

## 06. Lower the River and Grass; Add Boats and More Furniture

### User prompt

> The river is too high, the trails are not visible, and the grass is too high. Add boats on rivers with a standalone boat builder and a builder that places boats. Add builders for individual furniture items and one builder that arranges the furniture in the house. Set a goal.

### Work completed

- Lowered the river surface and grass placement height, increased trail width and visibility, and raised trail polygons above the terrain surface.
- Added a reusable rowboat and a river boat-placement builder, composed by the world generator.
- Added chair, bed, and cabinet builders and replaced the table-only interior layout with a furniture layout that places all registered furniture types by default.
- Recorded and completed a goal for this feature batch.

### Files

- [src/builders/landscape/landscape.builder.ts](../src/builders/landscape/landscape.builder.ts)
- [src/builders/grass/grass.builder.ts](../src/builders/grass/grass.builder.ts)
- [src/builders/trails/trail.builder.ts](../src/builders/trails/trail.builder.ts), [src/builders/trails/trail.schema.ts](../src/builders/trails/trail.schema.ts), [index.html](../index.html)
- [src/builders/boats/rowboat/rowboat.builder.ts](../src/builders/boats/rowboat/rowboat.builder.ts), [src/builders/boats/rowboat/rowboat.schema.ts](../src/builders/boats/rowboat/rowboat.schema.ts)
- [src/builders/boats/placement/boat-placement.builder.ts](../src/builders/boats/placement/boat-placement.builder.ts), [src/builders/boats/placement/boat-placement.schema.ts](../src/builders/boats/placement/boat-placement.schema.ts)
- [src/builders/furniture/chair/chair.builder.ts](../src/builders/furniture/chair/chair.builder.ts), [src/builders/furniture/chair/chair.schema.ts](../src/builders/furniture/chair/chair.schema.ts)
- [src/builders/furniture/bed/bed.builder.ts](../src/builders/furniture/bed/bed.builder.ts), [src/builders/furniture/bed/bed.schema.ts](../src/builders/furniture/bed/bed.schema.ts)
- [src/builders/furniture/cabinet/cabinet.builder.ts](../src/builders/furniture/cabinet/cabinet.builder.ts), [src/builders/furniture/cabinet/cabinet.schema.ts](../src/builders/furniture/cabinet/cabinet.schema.ts)
- [src/builders/table/table.builder.ts](../src/builders/table/table.builder.ts), [src/builders/table/table.schema.ts](../src/builders/table/table.schema.ts)
- [src/builders/interior-layout/interior-layout.builder.ts](../src/builders/interior-layout/interior-layout.builder.ts), [src/builders/interior-layout/interior-layout.schema.ts](../src/builders/interior-layout/interior-layout.schema.ts)
- [src/builders/house/house.builder.ts](../src/builders/house/house.builder.ts), [src/builders/house/house.schema.ts](../src/builders/house/house.schema.ts)
- [src/core/schema/common.ts](../src/core/schema/common.ts), [src/core/builders/register-default-builders.ts](../src/core/builders/register-default-builders.ts), [docs/architecture-plan.md](architecture-plan.md)

### Verification

- `pnpm build` passed. Vite reported a non-blocking bundle-size warning.

## 07. Houses and Trails Do Not Generate

### User prompt

> The house does not seem to generate for some reason, and neither do the trails.

### Work completed

- Reversed trail polygon winding so the ground-facing surface is rendered from above.
- Moved trail endpoints toward clearing edges, keeping the centers available for house placement.
- Expanded house-site sampling across each clearing and adjusted path-clearance checks to allow safe building sites.

### Files

- [src/builders/trails/trail.builder.ts](../src/builders/trails/trail.builder.ts)
- [src/builders/house-placement/house-placement.builder.ts](../src/builders/house-placement/house-placement.builder.ts)

### Verification

- `pnpm build` passed. A browser inspection was started, then stopped with the physical Escape key before a post-regeneration visual confirmation could be completed.

## 08. Install and Run a Formatter

### User prompt

> Install a formatter and format all of the code.

### Work completed

- Installed Prettier 3.10.2 as a development dependency and configured a consistent project style.
- Added `pnpm format` and `pnpm format:check` scripts.
- Formatted the repository's supported source, configuration, markup, style, and documentation files.

### Files

- [.prettierrc.json](../.prettierrc.json), [.prettierignore](../.prettierignore), [package.json](../package.json), [pnpm-lock.yaml](../pnpm-lock.yaml)
- All formatter-supported files under [src/](../src/), plus [index.html](../index.html), [README.md](../README.md), [AGENTS.md](../AGENTS.md), [docs/architecture-plan.md](architecture-plan.md), [pnpm-workspace.yaml](../pnpm-workspace.yaml), [tsconfig.json](../tsconfig.json), [tsconfig.node.json](../tsconfig.node.json), and [vite.config.ts](../vite.config.ts)

### Verification

- `pnpm format:check` passed.
- `pnpm build` passed. Vite reported a non-blocking bundle-size warning.

## 09. Make Formatting Mandatory

### User prompt

> In `AGENTS.md`, say that the formatter must always be run.

### Work completed

- Added a contributor rule requiring `pnpm format` after project changes and `pnpm format:check` before finishing.
- Ran both commands; the repository passed the formatting check.

### Files

- [AGENTS.md](../AGENTS.md)

## 10. Maintain a Prompt-by-Prompt Change History

### User prompt

> Create an English Markdown file in `docs` containing the history of all changes made in this project. Give each section the original prompt, then describe what was done and which files were changed, with links that navigate to those files. Add a separate section for every prompt I sent. Include everything we have already done in this chat. Add this requirement to `AGENTS.md` for all new features and project changes.

### Work completed

- Created this chronological log with one section for each user prompt, faithful English-rendered prompt text, implementation notes, linked file references, and recorded verification.
- Added a mandatory contributor rule to maintain the history for every feature, bug fix, or other project change.

### Files

- [docs/change-history.md](change-history.md)
- [AGENTS.md](../AGENTS.md)

### Verification

- `pnpm format` and `pnpm format:check` were run after editing this history and the contributor guide.

## 11. Add Detailed Builder Logging and a Log Viewer

### User prompt

> Implement the logging system now. Log in every builder, in as much detail as useful, with several levels. Set the level through `.env`. Create the root `.env` file with `DEBUG` (the highest level). Make logs viewable in the GUI in a separate window opened by a **Show Logs** button. Add log search and, most importantly, a **Copy All Logs** button. Write the log file to an ignored `logs/` folder in the project. Use an existing logging library if possible. Logs should help us find why objects failed to generate, were generated incorrectly, or encountered other problems, so add detail where useful. Set a goal.

### Work completed

- Installed Pino and used its structured browser logger with a configurable threshold sourced from `VITE_LOG_LEVEL=debug` in the local root `.env` file.
- Wrapped every registered builder with start, completion, duration, input, generated-object statistics, and error events. Added focused diagnostics for terrain composition, trails, forest and grass rejection causes, house sites, boat placement, and interior furniture placement.
- Added an in-app log window with severity filtering, text search, structured event details, live entry count, and a copy-all JSON Lines action.
- Added a Vite development and preview middleware that appends batched records to ignored `logs/worldgen.log`; the viewer continues to work from browser memory on static hosts without that collector.
- Updated the README and added `/logs/` to `.gitignore`. The local `.env` and generated log file are intentionally ignored by Git.

### Files

- [package.json](../package.json), [pnpm-lock.yaml](../pnpm-lock.yaml), [vite.config.ts](../vite.config.ts), [.gitignore](../.gitignore), [.env](../.env), [logs/worldgen.log](../logs/worldgen.log)
- [src/core/logging/logger.ts](../src/core/logging/logger.ts), [src/core/builders/build-context.ts](../src/core/builders/build-context.ts), [src/core/builders/builder-registry.ts](../src/core/builders/builder-registry.ts), [src/vite-env.d.ts](../src/vite-env.d.ts)
- [src/builders/landscape/landscape.builder.ts](../src/builders/landscape/landscape.builder.ts), [src/builders/trails/trail.builder.ts](../src/builders/trails/trail.builder.ts), [src/builders/forest/forest.builder.ts](../src/builders/forest/forest.builder.ts), [src/builders/grass/grass.builder.ts](../src/builders/grass/grass.builder.ts), [src/builders/house-placement/house-placement.builder.ts](../src/builders/house-placement/house-placement.builder.ts), [src/builders/boats/placement/boat-placement.builder.ts](../src/builders/boats/placement/boat-placement.builder.ts), [src/builders/interior-layout/interior-layout.builder.ts](../src/builders/interior-layout/interior-layout.builder.ts)
- [src/ui/log-viewer.ts](../src/ui/log-viewer.ts), [src/main.ts](../src/main.ts), [index.html](../index.html), [src/style.css](../src/style.css), [README.md](../README.md)
- [docs/change-history.md](change-history.md)

### Verification

- `pnpm build` passed. Vite reported its existing non-blocking warning that the minified JavaScript bundle exceeds 500 kB.
- `pnpm format` and `pnpm format:check` passed.

## 26. Fix Cave Schema Build Error

### User prompt

> I made changes, but the project does not build. Please fix it.

### Work completed

- Replaced the invalid four-argument `schema.field` call for the dungeon room variant with `schema.optional`, which supports a default value while preserving the inferred union type.

### Files

- [Cave schema](../src/builders/caves/cave.schema.ts)
- [Change history](change-history.md)

### Verification

- `pnpm build` passed. Vite emitted its non-blocking advisory that the main JavaScript bundle exceeds 500 kB.
- `pnpm format` and `pnpm format:check` passed.

## 12. Inspect Logs When Fixing Issues and Clear Them on Startup

### User prompt

> In `AGENTS.md`, say that if something needs fixing, the logs should be checked. Also make the logs clear on every new launch.

### Work completed

- Added a contributor rule to inspect recent GUI and file logs when investigating defects, and use builder diagnostics to guide the fix.
- Added a startup `DELETE` request for the local log collector. Log writes wait until the clear finishes so events from the new session are preserved.
- Removed loading old persisted entries into the new GUI session and documented the per-session file reset.

### Files

- [AGENTS.md](../AGENTS.md), [README.md](../README.md), [docs/change-history.md](change-history.md)
- [src/core/logging/logger.ts](../src/core/logging/logger.ts), [src/ui/log-viewer.ts](../src/ui/log-viewer.ts), [vite.config.ts](../vite.config.ts)

### Verification

- `pnpm build` passed. Vite reported its existing non-blocking warning that the minified JavaScript bundle exceeds 500 kB.
- `pnpm format` and `pnpm format:check` passed.

## 13. Add Explicit Diagnostic Events to Every Builder

### User prompt

> Did you add logs to all builders as I asked? Set a goal and add logs everywhere.

### Work completed

- Inspected the recent `logs/worldgen.log`; the sampled world generation completed without warning, error, or fatal entries. The shared `defineBuilder` wrapper already logged start, completion, inputs, output summaries, timing, and exceptions for every registered builder, but only some builders had their own diagnostic events.
- Added builder-specific model diagnostics to the rowboat, bed, chair, cabinet, table, tree, sky, and cloud builders. Added house structure, door, window, anchor, and furniture-layout diagnostics, including a warning when furniture was requested without a registry.
- Confirmed that all 16 builder source files now contain explicit `context.logger` events in addition to shared lifecycle logging.

### Files

- [src/builders/boats/rowboat/rowboat.builder.ts](../src/builders/boats/rowboat/rowboat.builder.ts), [src/builders/furniture/bed/bed.builder.ts](../src/builders/furniture/bed/bed.builder.ts), [src/builders/furniture/chair/chair.builder.ts](../src/builders/furniture/chair/chair.builder.ts), [src/builders/furniture/cabinet/cabinet.builder.ts](../src/builders/furniture/cabinet/cabinet.builder.ts)
- [src/builders/table/table.builder.ts](../src/builders/table/table.builder.ts), [src/builders/trees/conifer/tree.builder.ts](../src/builders/trees/conifer/tree.builder.ts), [src/builders/sky/sky.builder.ts](../src/builders/sky/sky.builder.ts), [src/builders/clouds/clouds.builder.ts](../src/builders/clouds/clouds.builder.ts), [src/builders/house/house.builder.ts](../src/builders/house/house.builder.ts)
- [docs/change-history.md](change-history.md)

### Verification

- `pnpm build` passed. Vite reported its existing non-blocking warning that the minified JavaScript bundle exceeds 500 kB.
- `pnpm format` and `pnpm format:check` passed.

## 14. Add Playwright-Based Builder Visual Testing

### User prompt

> Use Playwright to add visual testing so agents can see what is generated and what happens. In particular, let them inspect each 3D model generated by a selected builder with chosen parameters, so an agent adding a builder can visually check that it generates correctly. Choose a conventional, high-quality workflow and document builder testing in `AGENTS.md`.

### Work completed

- Installed Playwright Test and Chromium, added a strict TypeScript configuration for the browser tests, and added visual-test, headed, and UI-mode package scripts.
- Created a standalone Builder Lab that lists the runtime registry, supplies representative deterministic inputs and landscape/house fixtures, accepts edited JSON parameters, builds the selected builder, and reports mesh, vertex, instance, anchor, and method counts.
- Configured Playwright to start an isolated Vite instance and test all builders from the registry. Each preview must build successfully and contain visible geometry; a second test edits parameters and rebuilds a tree.
- Added contributor instructions requiring a representative Builder Lab case and visual review whenever a builder is added or changed.

### Files

- [package.json](../package.json), [pnpm-lock.yaml](../pnpm-lock.yaml), [.gitignore](../.gitignore), [playwright.config.ts](../playwright.config.ts), [tsconfig.playwright.json](../tsconfig.playwright.json), [tests/builder-visual.spec.ts](../tests/builder-visual.spec.ts)
- [builder-lab.html](../builder-lab.html), [src/builder-lab.ts](../src/builder-lab.ts), [src/builder-lab.css](../src/builder-lab.css)
- [AGENTS.md](../AGENTS.md), [README.md](../README.md), [docs/change-history.md](change-history.md)

### Verification

- `pnpm test:visual` passed all registered-builder previews and the parameter-edit rebuild check in Chromium.
- `pnpm build` and required formatting checks are recorded in the following entry after the multi-angle screenshot workflow was added.

## 15. Capture Four Angles and Parameters for Every Builder

### User prompt

> Show several angles of the model in one screenshot. Also create a `screenshots` folder inside each builder's folder, containing a picture of the generated model with a clear caption at the bottom showing the parameters used.

### Work completed

- Added a four-view model stage showing front, side, top, and three-quarter views simultaneously, plus drag-to-rotate and scroll-to-zoom inspection.
- Added a parameter caption to each capture and automated Playwright screenshots saved to each builder source directory's `screenshots/` folder. Screenshot directories are derived from the builder source files, so each registered builder gets an image on every complete run.
- Added frame synchronization before capture and documented screenshot review and refresh requirements for builder authors.

### Files

- [src/builder-lab.ts](../src/builder-lab.ts), [src/builder-lab.css](../src/builder-lab.css), [tests/builder-visual.spec.ts](../tests/builder-visual.spec.ts), [playwright.config.ts](../playwright.config.ts)
- [AGENTS.md](../AGENTS.md), [README.md](../README.md), [docs/change-history.md](change-history.md)
- [Landscape terrain screenshot](../src/builders/landscape/screenshots/landscape-terrain.png), [World composer screenshot](../src/builders/landscape/screenshots/world-landscape-composer.png), [Trail screenshot](../src/builders/trails/screenshots/trail-network.png), [Tree screenshot](../src/builders/trees/conifer/screenshots/tree-conifer-procedural.png)
- [Forest screenshot](../src/builders/forest/screenshots/forest-distribution.png), [Grass screenshot](../src/builders/grass/screenshots/grass-biome-aware.png), [House screenshot](../src/builders/house/screenshots/house-cabin.png), [House placement screenshot](../src/builders/house-placement/screenshots/placement-houses.png)
- [Interior layout screenshot](../src/builders/interior-layout/screenshots/interior-layout-default.png), [Table screenshot](../src/builders/table/screenshots/table-wooden.png), [Boat screenshot](../src/builders/boats/rowboat/screenshots/boat-rowboat.png), [Boat placement screenshot](../src/builders/boats/placement/screenshots/placement-river-boats.png)
- [Sky screenshot](../src/builders/sky/screenshots/environment-sky.png), [Cloud screenshot](../src/builders/clouds/screenshots/environment-clouds.png), [Chair screenshot](../src/builders/furniture/chair/screenshots/furniture-chair.png), [Bed screenshot](../src/builders/furniture/bed/screenshots/furniture-bed.png), [Cabinet screenshot](../src/builders/furniture/cabinet/screenshots/furniture-cabinet.png)

### Verification

- `pnpm test:visual` passed all 17 builder previews and the parameter-edit rebuild check; all 17 multi-angle PNGs were generated and representative screenshots were visually reviewed.
- `pnpm build` passed. Vite reported its non-blocking warning that the minified JavaScript bundle exceeds 500 kB.
- `pnpm format` and `pnpm format:check` passed.

## 16. Brighten World Lighting and Builder Previews

### User prompt

> The objects are too dark. Can you make them lighter, perhaps by adding some lighting?

### Work completed

- Fixed the Builder Lab error overlay so its hidden state actually removes it from the viewport; the previous CSS `display: grid` kept the dark overlay visible over successful previews.
- Restored source materials in Builder Lab so models retain their configured colors. Tuned the high-key preview lighting and ACES tone mapping for clearer shape and material detail without washing out colors.
- Increased the main world's hemisphere fill, warm sunlight, and exposure to make scene objects easier to read.
- Regenerated and visually reviewed the house and conifer previews; the Playwright visual suite also refreshed all registered builder screenshots.

### Files

- [src/builder-lab.ts](../src/builder-lab.ts), [src/builder-lab.css](../src/builder-lab.css), [src/viewport/create-renderer.ts](../src/viewport/create-renderer.ts)
- [House screenshot](../src/builders/house/screenshots/house-cabin.png), [Tree screenshot](../src/builders/trees/conifer/screenshots/tree-conifer-procedural.png)
- [Landscape screenshot](../src/builders/landscape/screenshots/landscape-terrain.png), [World composer screenshot](../src/builders/landscape/screenshots/world-landscape-composer.png), [Trail screenshot](../src/builders/trails/screenshots/trail-network.png)
- [Forest screenshot](../src/builders/forest/screenshots/forest-distribution.png), [Grass screenshot](../src/builders/grass/screenshots/grass-biome-aware.png), [House placement screenshot](../src/builders/house-placement/screenshots/placement-houses.png)
- [Interior layout screenshot](../src/builders/interior-layout/screenshots/interior-layout-default.png), [Table screenshot](../src/builders/table/screenshots/table-wooden.png), [Boat screenshot](../src/builders/boats/rowboat/screenshots/boat-rowboat.png), [Boat placement screenshot](../src/builders/boats/placement/screenshots/placement-river-boats.png)
- [Sky screenshot](../src/builders/sky/screenshots/environment-sky.png), [Cloud screenshot](../src/builders/clouds/screenshots/environment-clouds.png), [Chair screenshot](../src/builders/furniture/chair/screenshots/furniture-chair.png), [Bed screenshot](../src/builders/furniture/bed/screenshots/furniture-bed.png), [Cabinet screenshot](../src/builders/furniture/cabinet/screenshots/furniture-cabinet.png)

### Verification

- `pnpm test:visual` passed both Playwright tests, including preview generation for all 17 registered builders.
- Visually reviewed regenerated house and conifer screenshots.
- `pnpm build`, `pnpm format`, and `pnpm format:check` are run after this history update.

## 17. Add a Polished Model Library to the Editor

### User prompt

> Add a button beside the Logs button for a polished and flexible 3D model browser, with categories, search, and model cards. On hover, rotate each model around the Z axis so the cursor traversing the full card width produces a full turn. Clicking a card should open a detailed preview with schema-driven sliders, dropdowns, and other controls that rebuild the model immediately. Allow normal orbit and zoom in the detailed view, and provide a range of lighting such as day and night.

### Work completed

- Added a responsive Model Library dialog with live 3D previews, search, builder-category filtering, and sorting.
- Added cursor-driven full-turn Z rotation on cards, orbit and zoom controls in the detailed view, schema-rendered inputs, and day, studio, night, and wireframe lighting modes.
- Added Playwright coverage for registration discovery, preview generation, live parameter changes, lighting controls, and builder-reference selections.

### Files

- [index.html](../index.html), [src/main.ts](../src/main.ts), [src/style.css](../src/style.css), [src/ui/model-gallery.ts](../src/ui/model-gallery.ts), [tests/model-gallery.spec.ts](../tests/model-gallery.spec.ts)
- [README.md](../README.md), [AGENTS.md](../AGENTS.md), [docs/change-history.md](change-history.md)

## 18. Discover Builders and Their Schemas Dynamically

### User prompt

> It would be better to dynamically find all registered builders and dynamically obtain their schemas; the UI should not import builder-specific entries.

### Work completed

- Removed builder-specific schema and default-input imports from the Model Library. It now enumerates `BuilderRegistry.list()` and reads each registered builder's schema to create cards, parameter controls, and deterministic sample inputs.
- Added schema-derived preview fixture creation for inputs that require existing generated objects.

### Files

- [src/ui/model-gallery.ts](../src/ui/model-gallery.ts), [src/core/builders/builder-registry.ts](../src/core/builders/builder-registry.ts), [tests/model-gallery.spec.ts](../tests/model-gallery.spec.ts)
- [docs/change-history.md](change-history.md)

## 19. Keep New Registered Builders Out of UI Wiring

### User prompt

> When a new builder is added to the project and registered, it must appear without a separate UI edit; the UI should take it from the registry. If the architecture does not support this cleanly, refactor it.

### Work completed

- Added the `schema.builderReference` DSL type with builder-category and output-kind constraints. Compatible choices in nested builder fields now come from the live registry, rather than field-name heuristics.
- Migrated landscape composition, house placement, boat placement, and interior layout reference fields to the new schema type.
- Documented that builders should declare cross-builder inputs through this schema API; the Model Library remains registry-driven.

### Files

- [src/core/schema/schema.ts](../src/core/schema/schema.ts), [src/core/builders/builder-registry.ts](../src/core/builders/builder-registry.ts), [src/ui/model-gallery.ts](../src/ui/model-gallery.ts)
- [src/builders/landscape/landscape.builder.ts](../src/builders/landscape/landscape.builder.ts), [src/builders/house-placement/house-placement.schema.ts](../src/builders/house-placement/house-placement.schema.ts), [src/builders/boats/placement/boat-placement.schema.ts](../src/builders/boats/placement/boat-placement.schema.ts), [src/builders/interior-layout/interior-layout.schema.ts](../src/builders/interior-layout/interior-layout.schema.ts)
- [AGENTS.md](../AGENTS.md), [README.md](../README.md), [tests/model-gallery.spec.ts](../tests/model-gallery.spec.ts), [docs/change-history.md](change-history.md)

## 20. Set the Goal and Complete the Model Library

### User prompt

> Set the goal and do all the work.

### Work completed

- Tracked the registry-driven model-library feature as the active goal and completed the implementation, documentation, and verification.
- Confirmed that all 17 currently registered builders create previews from their schemas without a per-builder Model Library UI entry.

### Files

- [src/ui/model-gallery.ts](../src/ui/model-gallery.ts), [src/core/schema/schema.ts](../src/core/schema/schema.ts), [src/core/builders/builder-registry.ts](../src/core/builders/builder-registry.ts)
- [index.html](../index.html), [src/main.ts](../src/main.ts), [src/style.css](../src/style.css), [tests/model-gallery.spec.ts](../tests/model-gallery.spec.ts)
- [Terrain screenshot](../src/builders/landscape/screenshots/landscape-terrain.png), [World composer screenshot](../src/builders/landscape/screenshots/world-landscape-composer.png), [Trail screenshot](../src/builders/trails/screenshots/trail-network.png), [Tree screenshot](../src/builders/trees/conifer/screenshots/tree-conifer-procedural.png), [Forest screenshot](../src/builders/forest/screenshots/forest-distribution.png), [Grass screenshot](../src/builders/grass/screenshots/grass-biome-aware.png)
- [House screenshot](../src/builders/house/screenshots/house-cabin.png), [House placement screenshot](../src/builders/house-placement/screenshots/placement-houses.png), [Interior layout screenshot](../src/builders/interior-layout/screenshots/interior-layout-default.png), [Table screenshot](../src/builders/table/screenshots/table-wooden.png), [Boat screenshot](../src/builders/boats/rowboat/screenshots/boat-rowboat.png), [Boat placement screenshot](../src/builders/boats/placement/screenshots/placement-river-boats.png)
- [Sky screenshot](../src/builders/sky/screenshots/environment-sky.png), [Cloud screenshot](../src/builders/clouds/screenshots/environment-clouds.png), [Chair screenshot](../src/builders/furniture/chair/screenshots/furniture-chair.png), [Bed screenshot](../src/builders/furniture/bed/screenshots/furniture-bed.png), [Cabinet screenshot](../src/builders/furniture/cabinet/screenshots/furniture-cabinet.png)
- [AGENTS.md](../AGENTS.md), [README.md](../README.md), [docs/change-history.md](change-history.md)

### Verification

- `pnpm test:visual` passed all builder-gallery and builder-lab Playwright checks; every registered builder generated a preview and the Model Library controls rebuilt and filtered models successfully.
- `pnpm build`, `pnpm format`, and `pnpm format:check` passed.

## 21. Make Visual Runs Non-Rewriting and Improve Model Browsing

### User prompt

> Make `pnpm test:visual` stop generating object screenshots on every run. Add an explicit rewrite mode and do not invoke it casually. Remove the `.png` screenshots from the diff. In the model browser, make it clear how to return from a selected model to the cards. Fix the card rotation so objects turn around the vertical axis instead of tipping in a strange way.

### Work completed

- Changed the default visual test command to check all registered builders without writing screenshots. Added the explicit `pnpm test:visual:rewrite` command for intentional PNG refreshes; it was not used during this change.
- Restored the 17 generated builder screenshots to their repository versions, removing the PNG modifications from the diff while keeping the screenshot assets in their builder folders.
- Changed card hover rotation to Three.js's vertical Y axis and made the detailed-view **Back to Models** button more prominent.
- Updated the test guide and README to distinguish ordinary visual checks from deliberate screenshot rewrites.

### Files

- [package.json](../package.json), [scripts/run-visual-tests.mjs](../scripts/run-visual-tests.mjs), [tests/builder-visual.spec.ts](../tests/builder-visual.spec.ts), [tests/model-gallery.spec.ts](../tests/model-gallery.spec.ts)
- [src/ui/model-gallery.ts](../src/ui/model-gallery.ts), [index.html](../index.html), [src/style.css](../src/style.css)
- [AGENTS.md](../AGENTS.md), [README.md](../README.md), [docs/change-history.md](change-history.md)

### Verification

- `pnpm test:visual` is run in non-rewrite mode; PNG files remain unchanged.
- `pnpm build`, `pnpm format`, and `pnpm format:check` are run after these edits.

## 22. Bridge Trail Crossings Over Rivers

### User prompt

> Add a bridge over the river where the trails cross it. The trail must not pass through the water. Change or add the required builders and related parts.

### Work completed

- Added a registered wooden footbridge builder with adjustable deck size, board finish, separate bank and center elevations, rails, and a walkable deck anchor.
- Added bridge object type metadata and exposed the bridge builder through the runtime registry and Builder Lab.
- Updated trail settings to select a compatible bridge builder dynamically. Trail routes now detect river-channel crossings, split their ground geometry at the water, and place a sloped wooden bridge over each detected crossing.
- Added detailed diagnostics for detected river crossings, bridge dimensions, and elevations. Reviewed the recent world generation logs before implementation; they contained no builder errors and did not report river crossing handling.
- Added a targeted screenshot rewrite option so the new bridge builder's four-angle visual reference can be created without rewriting screenshots for every other builder.

### Files

- [Bridge schema](../src/builders/bridges/wooden/bridge.schema.ts), [bridge builder](../src/builders/bridges/wooden/bridge.builder.ts)
- [Bridge four-angle reference image](../src/builders/bridges/wooden/screenshots/bridge-wooden.png)
- [Trail schema](../src/builders/trails/trail.schema.ts), [trail builder](../src/builders/trails/trail.builder.ts)
- [Object kind schema](../src/core/schema/common.ts), [default builder registry](../src/core/builders/register-default-builders.ts), [Builder Lab](../src/builder-lab.ts)
- [Visual test runner](../scripts/run-visual-tests.mjs), [visual builder test](../tests/builder-visual.spec.ts), [change history](change-history.md)

### Verification

- `pnpm build`, `pnpm test:visual`, `pnpm test:visual:rewrite --rewrite-builder=bridge.wooden`, `pnpm format`, and `pnpm format:check` pass. The targeted rewrite added only the new builder's four-angle reference image.

## 23. Add Layered City Generation Profiles

### User prompt

> Set a goal and begin. Add world-generation profiles to the GUI so users can choose the current meadow/woodland and cottage worlds, a city, or another profile. Build a rich city category under `builders/city` with varied houses, apartment blocks, towers, skyscrapers, theaters, business centers, roads of different widths, curved routes, interchanges, overpasses, sidewalks, markings, signs, lamps, lawns, and other city details. Generate in layers: reuse the landscape builder for nearly level terrain with small hills and optional rivers, create a varied road network and proper river bridges, then place varied buildings along roads with a dense downtown skyline that transitions to lower buildings toward the edge. Keep builders modular, registered, composable, and schema-described. Add Vitest tests for complex algorithms, document the need for tests in `AGENTS.md`, and visually inspect the result with screenshots. First write a detailed English implementation plan, then complete it.

### Work completed

- Authored a detailed implementation plan before coding. Added four world profiles: open meadow, woodland retreat, small town, and city. The city and town recipes now compose only the layers explicitly selected by the profile; optional schema fields no longer silently re-enable woodland defaults.
- Added deterministic city planning for a downtown street grid, curved radial boulevards, ring roads, neighborhood streets, junctions, elevated connectors, frontage lots, river clearance, districts, and a downtown-to-fringe building-height gradient.
- Added registry-backed city composition, road network, road bridge, building placement, and streetscape builders. Added eight separate building archetypes: detached homes, apartments, office towers, skyscrapers, business centers, theaters, civic centers, and warehouses. Buildings include facade windows, entrances, roofs or crowns, and placement anchors; roads include sidewalks, curbs, lane marks, junction treatments, and bridges; streetscape adds lamps, signs, trees, and planted medians.
- Added city profile controls for footprint, density, and road complexity, with a compact small-town preset. Tuned the city defaults for a rich but more practical generation time.
- Fixed schema-driven nested preview lookup to prefer the most specific output type (`city-roads` before `city`) and made Model Library previews lazy and sequential so opening the catalog does not synchronously build every model. Fixed window placement on building side facades and corrected the InstancedMesh allocation that caused skyscraper previews to contain invalid geometry.
- Added Vitest and six tests for deterministic routes, street hierarchy, river-safe lot spacing, skyline falloff, bridge spans, and profile composition. Updated Playwright profile and gallery coverage. Added four-angle parameter-caption screenshots for every city builder and a full city-profile screenshot; visually inspected the city scene, road plan, skyscraper, theater, and building-placement previews.

### Files

- [Detailed city implementation plan](city-generation-plan.md), [contributor guide](../AGENTS.md), [README](../README.md), [change history](change-history.md), [package scripts and Vitest dependency](../package.json), [pnpm lockfile](../pnpm-lock.yaml), [Vitest configuration](../vitest.config.ts), [Playwright configuration](../playwright.config.ts), [Playwright TypeScript configuration](../tsconfig.playwright.json), [city algorithm unit tests](../tests/unit/city-plan.test.ts), [city profile browser test](../tests/city-profile.spec.ts), [Model Library browser test](../tests/model-gallery.spec.ts), [builder visual test](../tests/builder-visual.spec.ts)
- [World profile types](../src/world/world-profile.ts), [default profile compositions](../src/world/default-world.ts), [landscape and optional layers](../src/builders/landscape/landscape.builder.ts), [world profile selector and city controls](../index.html), [profile generation and settings](../src/main.ts), [profile styling](../src/style.css), [Builder Lab fixtures](../src/builder-lab.ts), [builder registry](../src/core/builders/register-default-builders.ts), [city object and builder kinds](../src/core/schema/common.ts), [lazy Model Library previews](../src/ui/model-gallery.ts), [visual test runner](../scripts/run-visual-tests.mjs)
- [City plan algorithms](../src/builders/city/city-plan.ts), [city schema](../src/builders/city/city.schema.ts), [city composer](../src/builders/city/city.builder.ts)
- [Road network schema](../src/builders/city/roads/road-network.schema.ts), [road network builder](../src/builders/city/roads/road-network.builder.ts), [city bridge schema](../src/builders/city/roads/bridge/bridge.schema.ts), [city bridge builder](../src/builders/city/roads/bridge/bridge.builder.ts)
- [Building placement schema](../src/builders/city/placement/buildings.schema.ts), [building placement builder](../src/builders/city/placement/buildings.builder.ts), [shared building schema](../src/builders/city/buildings/building.schema.ts), [shared building geometry](../src/builders/city/buildings/building-common.ts)
- [Detached house builder](../src/builders/city/buildings/homes/detached-house/detached-house.builder.ts), [apartment builder](../src/builders/city/buildings/homes/apartments/apartments.builder.ts), [office tower builder](../src/builders/city/buildings/commercial/office-tower/office-tower.builder.ts), [skyscraper builder](../src/builders/city/buildings/commercial/skyscraper/skyscraper.builder.ts), [business center builder](../src/builders/city/buildings/commercial/business-center/business-center.builder.ts), [theater builder](../src/builders/city/buildings/civic/theater/theater.builder.ts), [civic center builder](../src/builders/city/buildings/civic/civic-center/civic-center.builder.ts), [warehouse builder](../src/builders/city/buildings/industrial/warehouse/warehouse.builder.ts)
- [Streetscape schema](../src/builders/city/streetscape/streetscape.schema.ts), [streetscape builder](../src/builders/city/streetscape/streetscape.builder.ts)
- [City composer screenshot](../src/builders/city/screenshots/city-metropolis.png), [road network screenshot](../src/builders/city/roads/screenshots/city-roads.png), [road bridge screenshot](../src/builders/city/roads/bridge/screenshots/city-road-bridge.png), [building placement screenshot](../src/builders/city/placement/screenshots/city-buildings.png), [streetscape screenshot](../src/builders/city/streetscape/screenshots/city-streetscape.png)
- [Detached house screenshot](../src/builders/city/buildings/homes/detached-house/screenshots/city-house.png), [apartments screenshot](../src/builders/city/buildings/homes/apartments/screenshots/city-apartments.png), [office tower screenshot](../src/builders/city/buildings/commercial/office-tower/screenshots/city-office-tower.png), [skyscraper screenshot](../src/builders/city/buildings/commercial/skyscraper/screenshots/city-skyscraper.png), [business center screenshot](../src/builders/city/buildings/commercial/business-center/screenshots/city-business-center.png)
- [Theater screenshot](../src/builders/city/buildings/civic/theater/screenshots/city-theater.png), [civic center screenshot](../src/builders/city/buildings/civic/civic-center/screenshots/city-civic-center.png), [warehouse screenshot](../src/builders/city/buildings/industrial/warehouse/screenshots/city-warehouse.png), [full city profile screenshot](../src/world/screenshots/city-profile.png)

### Verification

- `pnpm test:unit` passed all 6 tests.
- `pnpm build` passed, including strict application and Node TypeScript checks.
- `pnpm test:visual` passed all 4 Playwright scenarios, including previews for every registered builder, city profile generation, and live Model Library editing. No NaN geometry warnings appeared after the window instance fix.
- `pnpm test:visual:rewrite --rewrite-builder=city.metropolis,city.roads,city.road-bridge,city.buildings,city.streetscape,city.house,city.apartments,city.office-tower,city.skyscraper,city.business-center,city.theater,city.civic-center,city.warehouse,world.city-profile` passed and refreshed only the requested city evidence.
- Inspected the resulting full-city, road-network, city-skyscraper, city-theater, and building-placement screenshots. `pnpm format` and `pnpm format:check` passed.

## 24. Reduce Application Lag and Defer Heavy Previews

### User prompt

> The app is lagging badly. Can you optimize it? For example, the Model Library probably should not generate whole cities and other complex objects in card previews. Maybe add a **Load** button only for the heavy models. Show logs in paginated batches with a **Show More** control. Identify and fix anything else that is obviously contributing to the lag.

### Work completed

- Added registry metadata for expensive city previews. City composition, road-network, building-placement, and streetscape cards now show a **Load Preview** button instead of eagerly generating their nested terrain, roads, bridges, and buildings. Explicitly loaded previews are disposed when the library closes.
- Changed ordinary card previews to load only when their cards approach the visible scroll area, one at a time. The gallery now renders at a capped 30 FPS, uses an ID lookup and incremental visibility switching, and releases heavy preview resources when leaving the library.
- Paginated the log viewer to 100 displayed entries with **Show More Logs**. Log filtering is debounced, the viewer avoids rebuilding DOM while closed, and structured JSON is generated only when its disclosure is opened. Log updates are batched so thousands of builder events no longer trigger a full panel redraw or an array copy each time.
- Removed full-scene traversals from the main animation frame. Animated cloud nodes and the sky dome are now cached when a generated world is installed. Reduced the renderer's pixel-ratio cap to lower per-frame pixel cost on high-DPI displays.
- Documented the builder preview policy so future expensive builders opt into on-demand loading through their registry definition, without UI-specific ID lists.

### Files

- [Builder preview policy type](../src/core/builders/builder-registry.ts), [city composition builder](../src/builders/city/city.builder.ts), [city roads builder](../src/builders/city/roads/road-network.builder.ts), [city building placement builder](../src/builders/city/placement/buildings.builder.ts), [city streetscape builder](../src/builders/city/streetscape/streetscape.builder.ts)
- [Model Library lazy loading and render throttling](../src/ui/model-gallery.ts), [log pagination and debounced updates](../src/ui/log-viewer.ts), [batched log publication](../src/core/logging/logger.ts), [world renderer animation cache](../src/viewport/create-renderer.ts), [world install hook](../src/main.ts)
- [Load and pagination controls](../index.html), [preview and log styles](../src/style.css), [builder authoring rule](../AGENTS.md), [performance documentation](../README.md), [change history](change-history.md)

### Verification

- `pnpm build` passed with strict TypeScript checks and a production bundle. Vite reports its existing advisory that the main bundle exceeds 500 kB.
- `pnpm format` and `pnpm format:check` passed.

## 2026-12-07 вЂ” River, trail, and footbridge surface corrections

### Request

Fix misaligned and uneven footbridges, elevated ribbon-like rivers, and flat ribbon-like trails. Use English code comments and commit the fixes.

### Work completed

- Carved a submerged riverbed and blended banks around a shared water datum; added procedural water normals and a partially transparent physical material. Boats and both bridge consumers now use the same datum.
- Sampled the actual triangulated terrain for placement, and increased terrain resolution for narrow channels within a bounded grid budget.
- Fitted wooden crossings to their dry approach endpoints and matched the trail width and cross-section at both ends. Smoothed the deck profile and aligned planks and rails to its slope.
- Added tessellated trail surfaces, deterministic ground texture and softened irregular edges.

### Files

- [Landscape builder](../src/builders/landscape/landscape.builder.ts), [landscape schema](../src/builders/landscape/landscape.schema.ts)
- [Trail builder](../src/builders/trails/trail.builder.ts), [trail material](../src/builders/trails/trail-material.ts)
- [Wooden bridge](../src/builders/bridges/wooden/bridge.builder.ts), [bridge schema](../src/builders/bridges/wooden/bridge.schema.ts)
- [Boat placement](../src/builders/boats/placement/boat-placement.builder.ts), [city roads](../src/builders/city/roads/road-network.builder.ts)
- [Regression tests](../tests/unit/landscape-crossings.test.ts), [change history](change-history.md)

### Verification

- Added regression coverage for water/bed elevation, terrain triangle interpolation, bridge-to-trail seam alignment, and seeded texture generation. Tests have not been executed.
- Source inspection only. The editing environment has GitHub API access but cannot resolve GitHub from the local shell and has no pnpm installation. Build, formatting, unit tests, and browser visual tests remain to be run; screenshots were not refreshed. Local GUI logs and logs/worldgen.log were not accessible.

## 2026-12-07 вЂ” Terrain-aware houses, river placement and trail carts

### Request

Fit houses to sloping terrain, restore boats and water surface anchors, and generate horse-drawn carts on trails.

### Work completed

- Sample the rotated house footprint and extend a level foundation into the slope. Keep the floor and doorway horizontal and close the wall-to-roof gap.
- Restore boats in the woodland profile. Introduce indexed surface anchors with centerlines and nominal widths; use river surface anchors and submerged footprint checks for boat placement.
- Publish dry trail surface anchors, add a standalone horse-drawn cart model and a registry-driven placement builder that checks width, spacing, bends, grade and dry-run boundaries. Enable carts in the woodland profile and add builder lab fixtures.

### Files

- [House builder](../src/builders/house/house.builder.ts), [house schema](../src/builders/house/house.schema.ts), [house placement](../src/builders/house-placement/house-placement.builder.ts), [foundation sampling](../src/builders/house-placement/foundation.ts), [foundation tests](../tests/unit/foundation.test.ts)

- [Anchor topology](../src/core/world/anchor.ts), [river surfaces](../src/builders/landscape/landscape.builder.ts), [boat placement](../src/builders/boats/placement/boat-placement.builder.ts), [default world](../src/world/default-world.ts)

- [Trail surfaces](../src/builders/trails/trail.builder.ts), [cart model](../src/builders/carts/horse-drawn/cart.builder.ts), [cart schema](../src/builders/carts/horse-drawn/cart.schema.ts), [cart placement](../src/builders/carts/placement/cart-placement.builder.ts), [placement schema](../src/builders/carts/placement/cart-placement.schema.ts), [object kinds](../src/core/schema/common.ts), [registry](../src/core/builders/register-default-builders.ts), [builder lab](../src/builder-lab.ts)

### Verification

- [Anchor highlight](../src/viewport/anchor-debug-layer.ts), [surface placement regression tests](../tests/unit/surface-placement.test.ts)

### Verification details

- Added unit tests for rotated foundations, default composition, indexed anchor copy, waterline alignment, dry path placement and narrow-path rejection. Local build, formatting and browser verification are unavailable in the API-only editing environment (GitHub DNS lookup fails and pnpm is not installed). Tests have not been executed; screenshots were not refreshed. Local application logs are not available.

## 2026-12-07 вЂ” Coherent city generation

### Request

Repair city generation: roads, bridges and buildings overlap badly in both city profiles. Preserve the original layered city goal, varied architecture and roads, sidewalks, markings and street furniture; use English comments, tests and visual verification.

### Work completed

- Replaced independently superimposed routes with a connected warped street graph and river-aware node selection. Reserved rotated frontage envelopes against every road, junction, river and neighboring lot.
- Rendered trimmed street mouths and shared paved junctions. Added a shared road/bridge cross-section mesh contract, constrained grade propagation, full lane marking strips, shoulder fill, segmented bridge rails and solid fascia. River bridge runs share exact approach rows and supports use terrain elevations.
- Increased block spacing and sampled frontage centers first, retaining useful lot counts without weakening oriented geometry checks. Validated actual building bounds before placement, added variable-depth foundations, individual occupied lot anchors, corrected rectangular gabled roofs and applied height falloff to office towers.
- Replaced fake medians and arbitrary sign coordinates with actual dry sidewalk placement and clearance-checked pocket parks. The streetscape receives occupied building envelopes from the composition.
- Corrected outward-facing fascia, junction paving depth and support walls, continuous paint phase, and added graph/lot regression coverage.
- Made the selected road graph authoritative for composition metadata, reserved a central skyline landmark, improved stepped tower masses, roof anchors and civic details, and introduced world-aligned procedural asphalt and paving textures.
- Detailed design and implementation sequence: [city layout rework](city-layout-rework.md).

### Files

- [City plan](../src/builders/city/city-plan.ts), [geometry contracts](../src/builders/city/city-geometry.ts)

- [Road network](../src/builders/city/roads/road-network.builder.ts), [road surface geometry](../src/builders/city/roads/road-surface.ts), [bridge builder](../src/builders/city/roads/bridge/bridge.builder.ts), [bridge schema](../src/builders/city/roads/bridge/bridge.schema.ts), [city composition](../src/builders/city/city.builder.ts)

- [Building placement](../src/builders/city/placement/buildings.builder.ts), [building geometry](../src/builders/city/buildings/building-common.ts), [building schema](../src/builders/city/buildings/building.schema.ts)

- [Streetscape builder](../src/builders/city/streetscape/streetscape.builder.ts), [streetscape schema](../src/builders/city/streetscape/streetscape.schema.ts)

- [City planning tests](../tests/unit/city-plan.test.ts)

- [City settings](../src/builders/city/city.schema.ts), [road settings](../src/builders/city/roads/road-network.schema.ts), [architecture plan](architecture-plan.md)

- [Rendered geometry regression tests](../tests/unit/city-road-geometry.test.ts)

### Verification

- Executed the committed pure city-plan and city-geometry algorithms after removing TypeScript-only syntax in a JavaScript isolate (not a TypeScript build or Vitest run). Checked 72 combinations of eight seeds, three footprints and three complexity settings with generated river fixtures. All graphs were connected; 4,371 candidate lots passed road, river, junction and pairwise oriented clearance checks across 2,466 street edges. Proper off-node centerline intersection checks were also run on 18 combinations. The default seed 1987 fixture yielded 19 town lots and 63 city lots before terrain/model rejection.
- Added Vitest coverage for graph and lot invariants, merged crossings, actual bridge seam vertices, road grade, water clearance, and generated streetscape placement. Full Vitest, TypeScript, Prettier and Playwright runs remain unverified: the local shell cannot resolve GitHub or npm and dependencies are absent. Chromium is installed but the application cannot be built in this environment. No engine screenshots were refreshed. GUI logs and logs/worldgen.log are not accessible here.
- Arbitrary overlapping elevated ramps and decorative roundabouts were deliberately removed. Actual grade-separated highway interchanges require a separate topology and clearance planner; they are not implemented in this correction.

## 25. Fix City Streetscape Type Narrowing

### User prompt

> I made changes, but the project does not build. Please fix it.

### Work completed

- Fixed the TypeScript build error in the city streetscape builder. After validating the generated city plan, the builder now captures the narrowed value in a stable local constant before using it inside nested callbacks.
- Ran the repository formatter. It also normalized formatting in previously unformatted project files listed below.

### Files

- [Streetscape builder](../src/builders/city/streetscape/streetscape.builder.ts)
- [Architecture plan](architecture-plan.md), [city layout notes](city-layout-rework.md), [builder lab](../src/builder-lab.ts)
- [Boat placement builder](../src/builders/boats/placement/boat-placement.builder.ts), [wooden bridge builder](../src/builders/bridges/wooden/bridge.builder.ts), [wooden bridge schema](../src/builders/bridges/wooden/bridge.schema.ts)
- [Cart builder](../src/builders/carts/horse-drawn/cart.builder.ts), [cart schema](../src/builders/carts/horse-drawn/cart.schema.ts), [cart placement builder](../src/builders/carts/placement/cart-placement.builder.ts), [cart placement schema](../src/builders/carts/placement/cart-placement.schema.ts)
- [Building geometry helpers](../src/builders/city/buildings/building-common.ts), [building schema](../src/builders/city/buildings/building.schema.ts), [city geometry](../src/builders/city/city-geometry.ts), [city plan](../src/builders/city/city-plan.ts), [city builder](../src/builders/city/city.builder.ts), [building placement builder](../src/builders/city/placement/buildings.builder.ts)
- [City bridge builder](../src/builders/city/roads/bridge/bridge.builder.ts), [city bridge schema](../src/builders/city/roads/bridge/bridge.schema.ts), [road network builder](../src/builders/city/roads/road-network.builder.ts), [road schema](../src/builders/city/roads/road-network.schema.ts), [road surface geometry](../src/builders/city/roads/road-surface.ts), [streetscape schema](../src/builders/city/streetscape/streetscape.schema.ts)
- [House foundation placement](../src/builders/house-placement/foundation.ts), [house placement builder](../src/builders/house-placement/house-placement.builder.ts), [house builder](../src/builders/house/house.builder.ts), [house schema](../src/builders/house/house.schema.ts)
- [Landscape builder](../src/builders/landscape/landscape.builder.ts), [landscape schema](../src/builders/landscape/landscape.schema.ts), [trail material](../src/builders/trails/trail-material.ts), [trail builder](../src/builders/trails/trail.builder.ts), [default builder registration](../src/core/builders/register-default-builders.ts), [shared schema definitions](../src/core/schema/common.ts), [anchor model](../src/core/world/anchor.ts), [anchor debug layer](../src/viewport/anchor-debug-layer.ts), [default world](../src/world/default-world.ts)
- [City plan tests](../tests/unit/city-plan.test.ts), [city road geometry tests](../tests/unit/city-road-geometry.test.ts), [landscape crossing tests](../tests/unit/landscape-crossings.test.ts), [surface placement tests](../tests/unit/surface-placement.test.ts), [change history](change-history.md)

### Verification

- `pnpm build` passed. Vite emitted its existing advisory that the main JavaScript bundle exceeds 500 kB.
- `pnpm format` and `pnpm format:check` passed.

## 2026-12-07 — Star Wars orbital generation profile

### Request

Add a Star Wars generation profile set in space, featuring Endor, the Death Star and a Star Destroyer. Create independent builders and aim for realistic, complex-looking procedural objects.

### Changes

- Added five registered, schema-driven builders and procedural texture/geometry helpers.
- Added profile selection, size controls, orbital camera, lighting and unrestricted flight; restored terrestrial settings when returning to a landscape.
- Added builder-lab cases and presentation bounds that ignore the infinite starfield when framing finite objects.
- No external assets or dependencies; cinematic distances are compressed.

### Files

- [src/core/schema/common.ts](../src/core/schema/common.ts)
- [src/core/builders/register-default-builders.ts](../src/core/builders/register-default-builders.ts)
- [src/world/world-profile.ts](../src/world/world-profile.ts)
- [src/world/default-world.ts](../src/world/default-world.ts)
- [src/builders/landscape/landscape.builder.ts](../src/builders/landscape/landscape.builder.ts)
- [src/main.ts](../src/main.ts)
- [src/viewport/create-renderer.ts](../src/viewport/create-renderer.ts)
- [src/viewport/flight-controller.ts](../src/viewport/flight-controller.ts)
- [src/viewport/selection-controller.ts](../src/viewport/selection-controller.ts)
- [index.html](../index.html)
- [src/builder-lab.ts](../src/builder-lab.ts)
- [src/ui/model-gallery.ts](../src/ui/model-gallery.ts)
- [src/builders/space/scene/star-wars.schema.ts](../src/builders/space/scene/star-wars.schema.ts)
- [src/builders/space/scene/star-wars.builder.ts](../src/builders/space/scene/star-wars.builder.ts)
- [src/core/world/presentation-bounds.ts](../src/core/world/presentation-bounds.ts)
- [docs/space-profile-plan.md](../docs/space-profile-plan.md)
- [src/builders/space/space-common.ts](../src/builders/space/space-common.ts)
- [src/builders/space/starfield/starfield.builder.ts](../src/builders/space/starfield/starfield.builder.ts)
- [src/builders/space/starfield/starfield.schema.ts](../src/builders/space/starfield/starfield.schema.ts)
- [src/builders/space/planets/endor/endor.builder.ts](../src/builders/space/planets/endor/endor.builder.ts)
- [src/builders/space/planets/endor/endor.schema.ts](../src/builders/space/planets/endor/endor.schema.ts)
- [src/builders/space/stations/death-star/death-star.builder.ts](../src/builders/space/stations/death-star/death-star.builder.ts)
- [src/builders/space/stations/death-star/death-star.schema.ts](../src/builders/space/stations/death-star/death-star.schema.ts)
- [src/builders/space/ships/star-destroyer/star-destroyer.builder.ts](../src/builders/space/ships/star-destroyer/star-destroyer.builder.ts)
- [src/builders/space/ships/star-destroyer/star-destroyer.schema.ts](../src/builders/space/ships/star-destroyer/star-destroyer.schema.ts)

### Verification

Added unit tests for profile contracts, deterministic noise, station recesses and registered scene composition, and a browser test for switching profiles. Shared GPU resource disposal now includes shader uniform textures.

- [Unit tests](../tests/unit/space-profile.test.ts)
- [Browser test](../tests/space-profile.spec.ts)
- [GPU resource disposal](../src/core/world/dispose-render-resources.ts)
- [Anchor types](../src/core/world/anchor.ts)

Source inspection only; local dependency installation and browser rendering are unavailable in this environment. Build, unit tests, formatting and screenshots have not yet been verified.

## Normalized vector chair experiment

### Request

Add a second Three.js chair builder using normalized feature coordinates and a seed, maximizing useful shape and style variety across eras, universes and budgets. Include color shades and PBR materials. Commit to main.

### Changes

- Added an independent versioned chair feature schema and numeric vector conversion, four example profiles, six support and four back constructions, and seed-driven procedural physical materials.
- Registered the builder and integrated the existing schema-driven Model Library and Builder Lab. Opt-in studio reflections preserve the other preview lighting.
- Added unit coverage for vector validation, deterministic output, topology and finite geometry. No dependencies added.

### Files

- [src/core/builders/register-default-builders.ts](../src/core/builders/register-default-builders.ts)
- [src/builder-lab.ts](../src/builder-lab.ts)
- [src/ui/model-gallery.ts](../src/ui/model-gallery.ts)
- [src/builders/furniture/vector-chair/vector-chair.builder.ts](../src/builders/furniture/vector-chair/vector-chair.builder.ts)
- [src/builders/furniture/vector-chair/vector-chair.schema.ts](../src/builders/furniture/vector-chair/vector-chair.schema.ts)
- [src/viewport/preview-studio.ts](../src/viewport/preview-studio.ts)
- [tests/unit/vector-chair.test.ts](../tests/unit/vector-chair.test.ts)
- [src/builders/furniture/vector-chair/README.md](../src/builders/furniture/vector-chair/README.md)
- [src/builders/furniture/vector-chair/vector-chair.materials.ts](../src/builders/furniture/vector-chair/vector-chair.materials.ts)
- [docs/change-history.md](../docs/change-history.md)

### Verification

Source inspection only. The execution environment cannot clone the repository or install dependencies and has no pnpm; build, unit tests, formatting, Chromium visual suite and screenshot capture are not verified. Run the project checks locally before treating the experiment as production-ready.

## Semantic chair profile and broader geometry families

### Request

Make the chair more universal, from primitive stools to elaborate royal and sci-fi furniture. Add understandable high-level normalized semantic controls, a toggle to derive the low-level profile, and prevent direct low-level edits while enabled.

### Changes

- Added fifteen independent semantic axes and a pure high-to-low profile transformer with sparse weighted effects and explicit topology selection.
- Appended twelve geometry coordinates and retained compatibility with original 61-coordinate vectors. Expanded support, seat, back, arm and ornamental constructions, retaining the procedural physical materials.
- Added a generic optional editor projection contract: the gallery updates derived slider values in place and disables the inactive profile. Disabling semantic mode preserves the last effective low-level profile.
- Added unit and browser regression tests for profile precedence, semantic mixing, geometry families and editor locking.

### Files

- [src/core/builders/builder-registry.ts](../src/core/builders/builder-registry.ts)
- [src/ui/model-gallery.ts](../src/ui/model-gallery.ts)
- [tests/unit/vector-chair.test.ts](../tests/unit/vector-chair.test.ts)
- [tests/model-gallery.spec.ts](../tests/model-gallery.spec.ts)
- [docs/change-history.md](../docs/change-history.md)
- [src/builders/furniture/vector-chair/README.md](../src/builders/furniture/vector-chair/README.md)
- [src/builders/furniture/vector-chair/vector-chair.schema.ts](../src/builders/furniture/vector-chair/vector-chair.schema.ts)
- [src/builders/furniture/vector-chair/vector-chair.high-profile.ts](../src/builders/furniture/vector-chair/vector-chair.high-profile.ts)
- [src/builders/furniture/vector-chair/vector-chair.builder.ts](../src/builders/furniture/vector-chair/vector-chair.builder.ts)

### Verification

Source inspection only. GitHub access works through the connector, but the runtime cannot resolve github.com and pnpm is unavailable. Build, formatting, unit tests, Chromium visual suite and screenshot capture remain unverified.

## Normalized semantic starship generator

### Request

Create a starship in the same vector-based style as the chair, with ship-specific semantic and low-level features including engine power and armament.

### Changes

- Added an independent registered spacecraft builder, with eighteen semantic and seventy low-level normalized coordinates, deterministic seed handling and numeric vector APIs.
- Reused the generic semantic input editor. High-level mode is enabled by default, and the derived profile is visible but locked.
- Added six hull families, optional twin hulls, modular propulsion, decorative fictional weapon props, cargo, habitat, hangar, wings, nacelles, annular structures and surface detail. PBR materials and batched surface details use no new dependencies.
- Added registry and Builder Lab integration, documentation, and unit/browser regression tests.

### Files

- [src/core/builders/register-default-builders.ts](../src/core/builders/register-default-builders.ts)
- [src/builder-lab.ts](../src/builder-lab.ts)
- [docs/change-history.md](../docs/change-history.md)
- [tests/model-gallery.spec.ts](../tests/model-gallery.spec.ts)
- [src/builders/space/ships/vector-ship/vector-ship.builder.ts](../src/builders/space/ships/vector-ship/vector-ship.builder.ts)
- [tests/unit/vector-ship.test.ts](../tests/unit/vector-ship.test.ts)
- [src/builders/space/ships/vector-ship/README.md](../src/builders/space/ships/vector-ship/README.md)
- [src/builders/space/ships/vector-ship/vector-ship.schema.ts](../src/builders/space/ships/vector-ship/vector-ship.schema.ts)
- [src/builders/space/ships/vector-ship/vector-ship.high-profile.ts](../src/builders/space/ships/vector-ship/vector-ship.high-profile.ts)

### Verification

Source inspection and GitHub integration only. Local git access fails DNS resolution and pnpm is unavailable. Build, formatting, unit tests, Chromium visual suite and screenshot capture have not been executed.

## Woodland cave networks and dungeon ruins

### Request

Add normal procedural caves and dungeons to terrain with rivers, with Minecraft-like internal labyrinths. Create the needed builders, enable caves in Woodland Retreat, and design the feature carefully.

### Changes

- Added a deterministic connected underground graph, sparse volumetric rasterizer, unified smoothed rock shell, and real terrain shaft openings.
- Registered cave and dungeon builders with typed settings, graph metadata, chamber and entrance anchors, and a relic altar anchor.
- Integrated safe entrance placement after trails/houses, vegetation exclusions, Woodland Retreat controls and underground flight with collision and lighting.
- Added Builder Lab fixtures, algorithm/integration tests, and architecture documentation.
- Extended the cave graph with an optional connected masonry district, separate shrine/hall/crypt variants, and natural stalactite/stalagmite details.

### Files

- [src/core/schema/common.ts](../src/core/schema/common.ts)
- [src/core/builders/register-default-builders.ts](../src/core/builders/register-default-builders.ts)
- [src/builders/landscape/landscape.builder.ts](../src/builders/landscape/landscape.builder.ts)
- [src/world/default-world.ts](../src/world/default-world.ts)
- [src/builders/forest/forest.builder.ts](../src/builders/forest/forest.builder.ts)
- [src/builders/grass/grass.builder.ts](../src/builders/grass/grass.builder.ts)
- [src/viewport/flight-controller.ts](../src/viewport/flight-controller.ts)
- [src/main.ts](../src/main.ts)
- [index.html](../index.html)
- [src/builder-lab.ts](../src/builder-lab.ts)
- [src/builders/caves/cave.schema.ts](../src/builders/caves/cave.schema.ts)
- [src/builders/caves/cave-plan.ts](../src/builders/caves/cave-plan.ts)
- [src/builders/caves/cave-mesh.ts](../src/builders/caves/cave-mesh.ts)
- [src/builders/caves/dungeon.builder.ts](../src/builders/caves/dungeon.builder.ts)
- [src/builders/caves/cave-access.ts](../src/builders/caves/cave-access.ts)
- [src/builders/caves/cave-network.builder.ts](../src/builders/caves/cave-network.builder.ts)
- [src/builders/caves/README.md](../src/builders/caves/README.md)
- [tests/unit/cave-generation.test.ts](../tests/unit/cave-generation.test.ts)
- [docs/architecture-plan.md](../docs/architecture-plan.md)
- [docs/change-history.md](../docs/change-history.md)

### Verification

Source inspection and GitHub integration. A standalone execution of the cave-plan algorithm with TypeScript annotations removed checked six-neighbor air connectivity and chamber reachability across 36 seed/maze-size/voxel-step combinations (594,034 total air cells, no failures). Local GitHub DNS access is unavailable and pnpm is not installed; the production build, formatting, Vitest and Chromium visual suite have not been run in this environment. No screenshots were generated.


## 2026-12-08 — Incremental chunk generation

Request: Generate and stream chunks as the viewer moves, with a configurable render distance and continuous rivers and cities across newly generated neighbors.

Implementation: coordinate-addressed generation, bounded residency, terrain and river planning halos, shared city boundary ports, flight and editor integration. See [streaming design](chunk-streaming.md).

Changed files: [src/core/builders/build-context.ts](../src/core/builders/build-context.ts), [src/builders/landscape/landscape.builder.ts](../src/builders/landscape/landscape.builder.ts), [src/builders/city/city-plan.ts](../src/builders/city/city-plan.ts), [src/builders/city/roads/road-network.builder.ts](../src/builders/city/roads/road-network.builder.ts), [src/main.ts](../src/main.ts), [index.html](../index.html), [src/viewport/flight-controller.ts](../src/viewport/flight-controller.ts), [src/viewport/create-renderer.ts](../src/viewport/create-renderer.ts), [src/builders/forest/forest.builder.ts](../src/builders/forest/forest.builder.ts), [src/builders/grass/grass.builder.ts](../src/builders/grass/grass.builder.ts), [docs/architecture-plan.md](../docs/architecture-plan.md), [src/world/chunk-address.ts](../src/world/chunk-address.ts), [src/builders/landscape/stream-terrain.ts](../src/builders/landscape/stream-terrain.ts), [src/builders/city/stream-city-plan.ts](../src/builders/city/stream-city-plan.ts), [src/world/chunk-stream.ts](../src/world/chunk-stream.ts), [tests/unit/chunk-stream.test.ts](../tests/unit/chunk-stream.test.ts), [docs/chunk-streaming.md](../docs/chunk-streaming.md).

Verification: added deterministic coordinate, mountain, river, and city-port unit tests. Local build, formatter, unit and visual tests could not be executed in the connector environment; verification remains required.

Additional streaming work: cooperative staged generation, radius-zero boundary prefetch, detached partial-job cancellation and disposal, seam-geometry and residency regression tests. Also changed [builder registry](../src/core/builders/builder-registry.ts) and [boat placement](../src/builders/boats/placement/boat-placement.builder.ts). Tests remain unexecuted in this environment.

Urban refinement: replaced the initial district connectors with a common multi-port street lattice and world-coordinate zoning. Tuned urban tile size and bounded river height queries to their local sample windows. Updated seam tests to cover multiple roads, both coordinate axes, and zoning. Changed [city composition](../src/builders/city/city.builder.ts).

Fixed an orphan-port case found by standalone numeric seam checks on 300-unit districts with two rivers. River corridors now publish their full meander envelope; east/west through-lanes must clear that envelope on both sides. Added a regression test over negative and positive coordinates.

Standalone numerical verification after the through-lane fix: 9,555 mountain/river seam comparisons and 588 city-edge comparisons across tile widths 300, 480 and 580, with positive and negative coordinates and one or two rivers, completed without mismatches. This executed the extracted pure planning algorithms with TypeScript annotations removed; it does not replace the TypeScript build, Vitest or Chromium visual tests.
