# City Generation Implementation Plan

## Objective

Add city generation as a first-class WorldGen world profile. The generator must reuse the existing terrain builder, create a coherent multi-scale street network, place varied architecture by neighborhood and distance from downtown, include street-level details and river crossings, and remain deterministic, inspectable, registry-driven, and visually testable.

## Current architecture and constraints

- The application currently regenerates one `world.landscape-composer` scene from a seed and a small set of global sliders. `createDefaultWorldInput` configures the existing woodland and cottage composition.
- The landscape composer owns terrain and optional nested builders for trails, boats, houses, forest, and grass. City generation should be another nested composition layer rather than a second unrelated renderer.
- Builders are schema-first `WorldObject` producers, registered centrally, dynamically discoverable in the Model Library, and previewed through `src/builder-lab.ts`.
- Recent world logs show successful baseline generation with no active errors. The new feature therefore adds diagnostics for planning decisions, rejected lots, road crossings, and generated counts rather than modifying based on an existing failure.
- The project already has Playwright visual coverage. Add Vitest for pure layout algorithms; keep visual runs non-rewriting by default and generate only explicitly requested references.

## Proposed world profiles

Expose a profile selector in the world settings with four choices:

1. **Open meadow** — mostly clear terrain, a small number of trails, and no forest or building placement.
2. **Woodland retreat** — the current seeded landscape with trails, trees, grass, and a few cottages; preserve this as the default experience.
3. **Small town** — a gentler landscape with a compact curving street plan, mixed low-rise homes and civic buildings, and street furniture.
4. **City** — a low-relief terrain with optional rivers, downtown high-rises, commercial and civic districts, outer residential neighborhoods, multilane roads, sidewalks, markings, streetlights, signs, and grade-separated river crossings.

The profile selection remains separate from the seed and seasonal palette. City-only sliders expose city footprint, building density, and road complexity; existing wilderness controls remain useful for the retreat and town profiles.

## Builder architecture

Keep all city-specific builders under `src/builders/city/` and register each builder in the runtime registry. The city composition builder receives the generated landscape and selects nested builders by schema references, following the existing composer pattern.

### Core procedural planning module

Create a pure, deterministic city layout module with no Three.js rendering dependencies. It will:

- derive a downtown center and footprint from the seed and city settings;
- create a hierarchical road graph with a downtown street grid, curved radial boulevards, concentric connectors, neighborhood streets, and selected diagonal links;
- classify road hierarchy and widths, lane counts, sidewalks, and elevation treatment;
- mark roundabouts, major junctions, ramps, and bridge crossings as typed features;
- sample candidate frontage lots on both road sides, reject lots that collide with roads, river corridors, other lots, steep terrain, or world bounds, and tag each lot with its district and downtown distance;
- select architectural types and target heights with a downtown-to-edge gradient and seeded variety.

Expose small pure functions and typed plans so Vitest can test repeatability, connectedness, route curvature, river-clearance behavior, lot spacing, bounds, and the building-height gradient without rendering.

### Runtime builders

1. **City composition** (`city.metropolis`): receives the landscape, resolves and runs roads, architecture placement, and streetscape builders in dependency order, and attaches a selectable City object with district anchors and generated plan metadata.
2. **Street network** (`city.roads`): renders curved road surfaces, lane dividers and edge markings, curbs, sidewalks, roundabouts, ramps, and elevated crossing decks. It splits water intersections out of ground-level road segments and resolves a registered city bridge builder for each crossing.
3. **City bridge** (`city.road-bridge`): creates a road-width bridge deck, rail barriers, structural piers, and a walkable roadway anchor, oriented along the road crossing.
4. **Building placement** (`city.buildings`): consumes the landscape and street plan, chooses suitable frontage lots, and resolves architectural builders from the registry according to district, distance, density, and seed.
5. **Architectural builders**: separate schema-backed builders for detached homes, apartment buildings, offices, skyscrapers, business centers, theaters, and civic/industrial forms. Share geometry helpers while preserving distinct builder identities and parameter schemas. Use procedural windows, floor bands, roof equipment, entrances, and varied footprints to make façades legible at city scale.
6. **Streetscape** (`city.streetscape`): places modular street lamps, traffic signs, planted strips, street trees/planters, and street furniture along the generated graph while keeping intersections, sidewalks, and building lots clear.

Every generated building and major infrastructure group remains a selectable `WorldObject` with typed properties, meaningful anchors, and generation provenance. Logs report route, bridge, lot acceptance/rejection, district mix, and object counts with structured fields.

## Layering and river behavior

1. Build the landscape with mountains nearly disabled and low rolling/detail amplitudes. Keep optional rivers in the same terrain data model used by trails and bridges.
2. Generate and validate the road graph against terrain and river corridors.
3. Render ground roads in route segments. For each river intersection, end the ground-road mesh before water and place a registered road bridge whose deck covers the water with safe approaches on both banks.
4. Place buildings from dry, non-overlapping road frontage lots. Bias the center toward skyscrapers and offices, transition to apartments/businesses, then to houses and smaller civic/industrial buildings toward the city edge.
5. Add sidewalks and streetscape details after lots are reserved so lights, trees, signs, and lawns do not block buildings or road junctions.

## UI and world composition integration

- Add a typed profile enum and UI selector with clear descriptions. Keep existing regeneration, seed handling, flight, selection, logs, and model browsing working for every profile.
- Add city-size, density, and road-complexity controls and update their visibility when the selected profile changes.
- Configure `world.landscape-composer` with a nested city builder reference and settings. Existing profiles compose the current builders; the city profile disables incompatible wilderness placement and invokes city composition after the base landscape is ready.
- Add unit and Playwright coverage for profile selection, successful city regeneration, and selecting generated city objects.

## Visual and unit validation

- Add Vitest as a development dependency and a `pnpm test:unit` script. Tests exercise pure street graph, lot allocation, and density-gradient logic across multiple seeds, including deterministic replays and edge cases.
- Give each new builder a realistic Builder Lab preview fixture. For placement builders, synthesize the necessary landscape and/or street plan fixtures.
- Run unit tests, strict build/type checks, and the normal non-rewriting Playwright suite. Add city-profile browser checks that wait for completion, assert a populated city object hierarchy, and save one explicitly requested full-scene screenshot for visual inspection.
- Use targeted builder screenshot rewrites for new model references only; never rewrite unrelated PNGs. Open and inspect the resulting city and selected model screenshots before completion.

## Delivery sequence

1. Add this plan and a city-change entry to the project history.
2. Install Vitest, add test scripts/configuration, and implement pure seeded city planning plus unit tests.
3. Implement schema-backed city enums, schemas, world composer configuration, and registry-driven layer builders.
4. Build road/bridge meshes and the distinct architectural model builders.
5. Implement lot placement, downtown density/height falloff, streetscape details, and structured diagnostics.
6. Add the world profile selector and profile-specific settings to the GUI; preserve the existing Woodland Retreat defaults.
7. Add Builder Lab fixtures and Playwright profile coverage; generate only new city screenshots intentionally and inspect them.
8. Run the full unit, production build, visual, formatting, and diff checks; update this plan or history if implementation decisions change.

## Acceptance criteria

- A user can select Open Meadow, Woodland Retreat, Small Town, or City in the GUI and regenerate the selected profile from the current seed.
- City output is deterministic for the same seed and settings, varies across seeds, and has readable downtown-to-edge variety rather than repeated identical blocks.
- Streets form a connected, multi-scale, curved hierarchy with roads of different widths, multiple lanes, sidewalks, markings, roundabouts, ramps, and at least one complex interchange feature.
- Roads that meet generated rivers cross on visible bridges; the ground-level road mesh does not continue beneath the river surface.
- The city contains a mix of distinct residential, apartment, office, skyscraper, business, theater, and civic/industrial builders, with high-rise probability and height decreasing away from downtown.
- Streetlights, traffic signs, planted strips, and pedestrian-scale details appear beside roads without blocking intersections or building footprints.
- City layers and major objects are dynamically builder-resolved, schema-described, selectable in the viewport, logged, and represented in Builder Lab.
- Vitest, `pnpm build`, normal `pnpm test:visual`, formatting, and explicit screenshot review pass. No unrelated screenshot assets are rewritten.
