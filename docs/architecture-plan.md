# WorldGen Architecture and Implementation Plan

## 1. Product goal

WorldGen is a deterministic, browser-based world generator and inspection editor. Its primary workflow is to describe procedural builders with discoverable schemas, compose those builders into a seeded world, and inspect or interact with the resulting objects in a Three.js viewport. Flying is an editor navigation mode, not the product's only purpose.

## 2. Design principles

1. **One declaration for type and runtime meaning.** A small project-owned schema DSL describes value kinds, validation, defaults, editor controls, English descriptions, nested schemas, and array members. TypeScript input types are inferred from those schema declarations.
2. **Composability.** Builder inputs can contain an existing object or a typed builder invocation. Builders can also locate a compatible implementation in the registry.
3. **Inspectable output.** Generated content is represented as `WorldObject` hierarchies with explicit object types, typed property schemas, anchors, methods, and provenance metadata.
4. **Determinism.** Seeded random sources are passed through the build context. The same seed and configuration produce the same world.
5. **Separate responsibilities.** Schema/registry infrastructure, builders, world composition, viewport rendering, and editor UI live in distinct modules.
6. **Visible structure is data.** Doors, windows, room surfaces, walkable ground, placement surfaces, paths, rivers, clearings, and mountain zones are represented by documented anchors, with optional colored debug geometry.

## 3. Core schema DSL

Implement a compact runtime schema library instead of duplicating a TypeScript interface and a UI schema for each builder. It provides typed primitives, enums, arrays, tuples, unions, optional/defaulted fields, and nested structures. Field metadata includes a stable name, English label/description, editor control hints, bounds, steps, and a recursively inspectable child schema. Schemas parse and validate runtime data; `Infer<typeof schema>` derives its compile-time shape.

The same schema vocabulary describes builder inputs, object properties, builder query constraints, anchor metadata, and method arguments and results. Method schemas define a parameter object and descriptions. Specialized runtime methods may expose a normalized numeric state (for example a door's open amount from 0 through 1) that the inspector can edit immediately.

## 4. Runtime objects and anchors

`WorldObject` extends `THREE.Group` and carries a stable ID, object kind, display name, description, property schema/data, provenance, anchors, and method instances. An anchor has a name, kind, English description, a Three.js transform, a schema-validated spatial representation (point, polygon/volume, or referenced visible geometry), and visibility/debug settings. Anchor representations can be rendered in a dedicated debug mode without changing the source model.

Deep-copying an object clones its Three.js hierarchy, anchor geometry, metadata, properties, and method definitions. Mutable method state and object IDs are independent in the copy; callbacks are deliberately preserved as behavior definitions, not serialized data.

## 5. Builders and registry

Each builder has its own folder and exports a schema-backed definition with a stable ID, builder category, output kind, description, and typed build function. A registry indexes definitions by ID, category, and output kind.

A query DSL supports composable constraints such as builder category, returned object kind, exact/range property checks, and recursive nested array/object predicates. A final typed predicate remains available for unusual requirements. Builder references resolve through the registry at runtime, keeping world composition open to alternate implementations.

## 6. Initial builder catalog

- **Landscape:** seeded terrain geometry, a procedural tiled surface texture, seasonal vertex/material palettes, an elevation query method, and typed mountain, clearing, river, and terrain-zone anchors. It excludes trees, rocks, and grass.
- **Trails:** adds elevated, high-contrast deterministic path geometry and trail anchors before vegetation is placed.
- **River boats:** resolves a standalone rowboat builder and distributes selectable boats along river centerlines at the generated water level.
- **Forest:** consumes an existing landscape, queries elevation and terrain anchors, rejects trails/river/building clearances, then adds tree instances and forest anchors.
- **Grass:** consumes the composed landscape, uses terrain, trail, river, and forest information to place meadow/forest grass regions.
- **House:** builds only the structure, including walls, roof, windows, door, and typed interior/surface/door/window anchors. The door exposes a normalized method.
- **House placement:** resolves a house builder from the registry, chooses suitable terrain from landscape anchors/elevation, and attaches houses to the landscape.
- **Furniture:** standalone table, chair, bed, and storage-cabinet builders expose typed properties and placement anchors.
- **Interior layout:** resolves table, chair, bed, and cabinet builders and arranges their objects using house interior/surface anchors. The house builder invokes a configurable layout builder by default.
- **World composition:** exposes nested optional builder configurations (trails, houses, forest, grass) and applies them in dependency order, allowing a different builder implementation to be selected through the registry.

## 7. Editor experience

The viewport is seeded from a configurable seed input. Regenerate rebuilds the whole object graph and resets selection. WASD plus mouse look, vertical keys, sprint, and escape provide flight navigation. Raycasting selects generated objects and opens a panel with their schemas, properties, anchors, methods, descriptions, and object actions. Normalized numeric methods render as sliders and update visible geometry in real time. A copy action deep-copies the selected object into the active scene. Anchor debug mode reveals helper polygons and points with distinct colors; invisible helpers stay hidden in normal mode.

The interface, builder descriptions, code comments, and docs use English exclusively. The project branding is `WorldGen`. Because npm package names must be lowercase, the manifest uses the canonical package name `worldgen`; the branded title/metadata remain `WorldGen`.

## 8. Planned implementation sequence

1. Add this plan and English-only contributor rules; rename the package to `worldgen` while using `WorldGen` as the product name.
2. Implement and type-check the schema DSL, common enums, runtime world objects, anchors, method descriptors, seeded build context, registry, and recursive builder query DSL.
3. Implement standalone builders (landscape, trails, forest, grass, house, table), followed by house placement and interior layout.
4. Implement the configurable, deterministic world composition pipeline. Keep landscape clear of vegetation unless the corresponding nested builders are requested.
5. Replace the prototype single-file scene with separated renderer, flight controller, raycast selection, anchor debug layer, inspector, and seed/regeneration controls.
6. Add deep-copy behavior and live normalized method controls; ensure a house's default layout is replaceable through a builder parameter.
7. Install/align dependencies with pnpm, run the production TypeScript/Vite build, and fix compiler errors. Document operational limits and the available controls.

## 9. Acceptance criteria

- `pnpm build` succeeds under strict TypeScript settings.
- Builders are discoverable from schemas and can be substituted by matching output type/configuration.
- A seed deterministically builds landscape, trails, houses with interiors, forest, and grass in a collision-aware order.
- The browser viewport remains explorable in flight mode; changing the seed regenerates the world.
- Selection reveals schema-backed descriptions, anchors, methods, and properties; a door slider opens/closes the door in real time.
- Anchor overlays can show otherwise invisible placement/portal regions.
- Deep copies preserve all object contracts while isolating mutable state.
- Project-authored UI, identifiers, comments, schema descriptions, and docs are English.

## City spatial contract

The selected road builder publishes the sole authoritative connected street plan and sampled profiles. Lot allocation reserves oriented envelopes against the complete road and river corridors and junctions. Rendering shares road cross-section geometry between ground routes and bridges. Building placement validates actual geometry and publishes occupied lot anchors; streetscape consumes those lots and the dry sidewalk profile. See [city layout rework](city-layout-rework.md) for the design and scope.

## Underground volume extension

Landscape composition may now resolve a cave network after trails and houses and before vegetation. The height-field vertex grid remains the surface elevation contract; the cave builder removes only indexed shaft cells and provides an independent sparse 3D air volume and inward-facing shell. Entrance and chamber anchors expose underground content to other builders, while a registered dungeon builder can furnish a chamber. Flight queries the same volume without changing height-only placement semantics. See [the cave builder design](../src/builders/caves/README.md).


## Resident landscape chunks

Terrestrial world generation is moving from a bounded composition to a coordinate-addressed resident window. The existing landscape composer is the tile materializer; global geography and canonical district boundary ports are shared independently of load order. Keep builder previews bounded and the orbital profile separate. See [the streaming contract](chunk-streaming.md) for implementation details and follow-up limitations.
