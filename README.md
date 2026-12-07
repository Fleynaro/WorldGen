# WorldGen

WorldGen is a schema-driven procedural world generator and Three.js inspection editor. Choose an open meadow, woodland retreat, small town, or metropolitan city profile, then fly through, select, inspect, and copy the generated objects.

## Quick start

```sh
pnpm install
pnpm dev
```

Open the local Vite URL shown in the terminal. Create a production build with `pnpm build` and serve it with `pnpm preview`.

## Generation logs

The local `.env` file sets `VITE_LOG_LEVEL=debug` by default. Supported levels are `debug`, `info`, `warn`, `error`, and `fatal`; setting a higher threshold reduces the captured detail. Open **Show Logs** in the editor to search entries, filter by severity, inspect structured data, or copy the full log as JSON Lines. Each app session clears the previous file before writing new entries. During `pnpm dev` and `pnpm preview`, log batches are appended to the ignored `logs/worldgen.log` file. The in-app viewer also retains up to 10,000 entries in browser memory. Static hosting without the Vite log collector still supports the in-memory viewer and copy action.

## Visual builder checks

Install the Playwright browser once with `pnpm exec playwright install chromium`, then run `pnpm test:visual`. The suite opens [`builder-lab.html`](builder-lab.html), builds every registered builder with a representative parameter set, and checks for renderable geometry without rewriting PNGs. To intentionally refresh four-angle builder evidence with parameter captions, run `pnpm test:visual:rewrite` and review its PNG changes. To inspect a builder manually, run `pnpm dev` and open `/builder-lab.html`, then edit the JSON parameters and select **Build Preview**. Use `pnpm test:visual:headed` to watch a non-rewriting run or `pnpm test:visual:ui` to debug a test interactively.

Run deterministic layout and clearance tests with `pnpm test:unit`. City generation builds gentle terrain first, then a seeded curved road hierarchy, river bridges, mixed-use building fronts, and streetscape details. City controls tune footprint, density, and road complexity; select **Small town** for a compact low-rise profile.

The Model Library loads lightweight previews as cards enter view. Builders that declare an on-demand preview policy show a **Load Preview** button, so complex city layers are built only when requested. The log viewer renders 100 entries at a time; **Show More Logs** reveals the next page, while **Copy All Logs** still copies the complete session.

## Editor controls

- Change the seed, season, forest density, house count, or trail count, then select **Regenerate**.
- Open **Model Library** to browse every registered builder, filter and search its output, and inspect or tune generated models with schema-driven controls and day, studio, night, or wireframe lighting.
- Click a visible scene object to inspect its type, properties, anchors, builder schema, and methods.
- Use the normalized door-opening slider to control a selected house in real time.
- Select **Copy Object** to deep-copy the selected hierarchy and its metadata, anchors, and method behavior.
- Select **Show Anchors** to display spatial helper polygons and volumes.
- Select **Flight Mode** or press `F` to fly. Use `W/A/S/D` to move, mouse movement to look around, `Space`/`Ctrl` or `E`/`Q` for vertical movement, `Shift` to boost, and `Esc` to leave flight.

## Source layout

```text
src/
  builders/             One schema-backed builder per folder
    city/               Streets, bridges, buildings, districts, and streetscape
    forest/
    grass/
    house/
    house-placement/
    interior-layout/
    landscape/
    table/
    trails/
    trees/conifer/
  core/
    builders/           Typed builder definitions, query DSL, and registry
    schema/             Runtime validation and inferred TypeScript schema DSL
    world/              WorldObject, metadata, anchors, and methods
  ui/                   Schema-driven object and builder inspectors
  viewport/             Three.js renderer, selection, flight, and anchor debug
  world/                Default world composition
tests/
  unit/                 Vitest coverage for deterministic city planning
```

## Adding a builder

1. Create a folder under `src/builders/` and declare its input with the shared `schema` API. Give every field an English label and description; use nested object and array schemas for structured input.
2. Derive the input type with `Infer<typeof YourInputSchema>`.
3. Export a `defineBuilder` definition with a stable ID, builder category, output object kind, input schema, and typed `build` function. The Model Library discovers registered definitions and derives its controls from the schema without per-builder UI wiring.
4. Create a `WorldObject` with an object-property schema. Add documented anchors and method schemas for placement surfaces or interactions.
5. Register the builder in `src/core/builders/register-default-builders.ts`. Resolve compatible builders through `BuildContext.registry` and `BuilderRegistry.find`/`resolve`. Describe builder references in schemas with `schema.builderReference({ builderType, outputType, description })` so the UI can offer compatible registered builders dynamically.

## Schema query examples

```ts
registry.find({ outputType: 'tree', inputs: { species: { equals: 'pine' } } });
registry.resolve({ builderType: 'landscape', outputType: 'landscape' });
registry.find({ inputs: { composition: { fields: { forest: { fields: { settings: { fields: {
  treeHeight: { allOf: [{ minimum: 8 }, { maximum: 14 }] },
  species: { anyOf: [{ equals: 'pine' }, { equals: 'birch' }] },
} } } } } } } } });
registry.find({ where: (definition) => definition.id.startsWith('studio.') });
```

The query DSL supports output and builder kinds, enum/number constraints, nested object fields, array member predicates, `allOf`/`anyOf`/`not` composition, and a typed callback for unusual selection rules. Builder inputs can also contain existing `WorldObject` instances, which are runtime-validated by the schema DSL. Anchor geometry is validated by a nested point/box/polygon/surface schema, and method arguments and results are validated at invocation time.

## Current builder catalog

| Builder                    | Output              | Purpose                                                                               |
| -------------------------- | ------------------- | ------------------------------------------------------------------------------------- |
| `landscape.terrain`        | Landscape           | Procedurally textured seasonal terrain, mountains, rivers, clearings, and height data |
| `world.landscape-composer` | Landscape           | Resolves profile-specific nested world builders                                       |
| `city.metropolis`          | City                | Composes a downtown, road network, varied districts, and streetscape                  |
| `city.roads`               | City roads          | Builds curved streets, sidewalks, lane marks, junctions, and river bridges            |
| `city.road-bridge`         | Bridge              | Builds a multilane city bridge with deck, rails, piers, and a roadway anchor          |
| `city.buildings`           | City buildings      | Places registered building archetypes on dry road frontage lots                       |
| `city.streetscape`         | City infrastructure | Places lamps, signs, planted medians, and street trees                                |
| `city.house`               | City building       | Builds a compact detached urban home                                                  |
| `city.apartments`          | City building       | Builds a residential apartment block                                                  |
| `city.office-tower`        | City building       | Builds a high-rise office tower                                                       |
| `city.skyscraper`          | City building       | Builds a stepped downtown tower with a crown and mast                                 |
| `city.business-center`     | City building       | Builds a mixed-use business center                                                    |
| `city.theater`             | City building       | Builds a civic theater with a columned entrance                                       |
| `city.civic-center`        | City building       | Builds a public hall with a civic tower                                               |
| `city.warehouse`           | City building       | Builds a low industrial warehouse                                                     |
| `trail.network`            | Trail               | Adds walkable routes before vegetation and house placement                            |
| `tree.conifer.procedural`  | Tree                | Builds a standalone parameterized tree model                                          |
| `forest.distribution`      | Forest              | Uses terrain height, slope, river, trail, and clearing information                    |
| `grass.biome-aware`        | Grass               | Adds meadow and forest-floor grass while respecting exclusion anchors                 |
| `house.cabin`              | House               | Builds a standalone house with an animated door and optional interior layout builder  |
| `placement.houses`         | House               | Places registered house-builder output at suitable landscape sites                    |
| `interior-layout.default`  | House               | Places registered furniture on the house interior anchor                              |
| `table.wooden`             | Table               | Builds a configurable table with a tabletop placement surface                         |

## Project conventions

Project-authored UI, identifiers, schema descriptions, docs, and code comments are English-only. TypeScript remains strict; input types are inferred from runtime schemas. The product name is `WorldGen`. The package manifest uses the lowercase npm package name `worldgen`, as required by npm package naming rules.
