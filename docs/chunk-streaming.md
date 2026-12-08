# Incremental terrestrial world generation

The editor owns a stable streamed root and a bounded set of square landscape chunks (640 world units with the current profile defaults). The finite composer remains available for the builder lab. A chunk is generated only when requested by the camera's neighborhood; the scheduler advances one composition stage per frame, nearest first. The initial central chunk is built synchronously for a usable starting scene. In-progress chunks remain detached and are disposed if their request is cancelled. Moving or changing render distance discards obsolete queued work and disposes evicted geometry, textures and materials. Chunk keys use half-open integer coordinates, including negatives.

The build context carries a coordinate, not a mutable random generator shared across chunks. Local features use coordinate-derived seeds; terrain uses the original world seed and world coordinates. Compact mountain support and river planning halos make border samples independent of load order. Water strips use a shared datum, common centerline, and exact constant-X cross sections. Texture coordinates and edge normal stencils are global. River corridors currently extend east/west in each row; this is not a watershed simulation.

City districts use the existing city graph, buildings, streetscape and bridge builders. Each district adds four matching boundary road ports with shared carriageway widths, tangents and a common deck datum. The city footprint remains the size of the district core; frontage can grow along the connecting streets. The network is connected by these ports rather than generating a separate closed city with no connections at each boundary. Local trails and cave graphs remain bounded local features; their networks do not yet span chunks. Each complete house, cave or building belongs to one chunk. Editor copies remain attached to the world root; modifications to procedural chunk content are not persisted on eviction.

The render distance is the radius in chunks (0–2); radius 1 requests nine chunks. Radius 0 temporarily prefetches the next chunk when flight reaches an unloaded edge. Space remains a separate finite orbital scene. Ground queries and cave collision convert world coordinates to chunk-local coordinates. Flight is no longer clamped to the original square.

## Limitations and follow-up

- Individual builder stages still run synchronously (including city composition); expensive stages can stall a frame. Worker-based planning and mesh generation are not implemented.
- The existing chunk-size composition is relatively coarse; independent vegetation and cave placement may produce visual transitions. Long-range city connectivity is provided by boundary roads, not a unified global zoning or transport simulation.
- No floating-origin precision management, persistence for edits to unloaded objects, or geometry LOD yet.
- The connector environment cannot execute pnpm, Chromium, or the repository formatter. Run pnpm format, pnpm format:check, pnpm build, pnpm test:unit and pnpm test:visual locally before merging. Inspect neighboring city road seams, river bank geometry and cave entrance collision visually.
