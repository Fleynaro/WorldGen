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
