# Landscape streaming

The editor now materializes a coordinate-indexed window of terrestrial chunks rather than a finite complete map. The builder laboratory and orbital profile retain their original bounded composition contracts.

- Each chunk owns a landscape and its dependent objects. Its namespace and procedural seed derive only from the world seed and signed chunk coordinates. Unloading detaches and disposes the subtree; revisiting regenerates it.
- Nature chunks are 320 units wide; city tiles scale with the district footprint to fit the existing district planner. The view radius is live and is expressed in chunks (0, 1 or 2, respectively 1, 9 or 25 resident tiles).
- A global base-height function, common water datum, common river samples and halo, globally aligned texture coordinates and finite-difference normals remove terrain and river seams. Mountains use coordinate-owned compact radial features with a one-tile planning halo, so a mountain can span multiple chunks without generating its neighbors' meshes. Only local clearing terms fade before the edge.
- Every urban district has four canonical road ports, joined to its internal street graph. The road mesh reaches the actual boundary without a duplicated junction; the outer approach restores the shared height. Districts extend as new tiles are generated.
- Cave systems remain bounded to their owning tile; collision queries transform world coordinates to that tile's local space. Paths and individual settlements currently remain local. Rivers extend east/west in row-local bands rather than forming an arbitrary global drainage graph.
- Legacy builders are synchronous. Generation is paced across frame turns, but individual heavy tiles can still stall the main thread. A missing flight destination is generated on demand. No worker serialization, multilevel LOD, floating origin, persistent edit delta store or inter-tile cave graph is implemented. Manual copies and changes to procedural objects are lost when their tile unloads. Cross-boundary long objects need a future spatial ownership/overlap index.

## Verification

Added deterministic coordinate, window, river-halo and city-port unit tests, actual terrain and water seam assertions, resource-disposal and regeneration assertions, and a browser test for changing the resident window. Local pnpm, TypeScript build and Chromium execution are unavailable in the connector-only editing environment. Run the repository's full format, build, unit and visual commands before merging.

The standalone geography module was copied from the committed source (Git blob SHA verified), compiled with TypeScript 5.8.3 in strict mode, and passed a Node smoke test covering signed chunk coordinates, resident window sizes, 9,540 shared river samples, and 540 shared mountain features. This is not a full project build or browser test.
