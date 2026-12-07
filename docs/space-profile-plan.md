# Star Wars space profile

The editor supports a new orbital world recipe without generating a landscape, terrestrial fog, or sky dome. The root composition resolves four replaceable builders from the registry. All geometry and texture maps are generated from deterministic seeds, without external model or texture files.

- Starfield: camera-independent celestial sphere with distant stars and continuous dust.
- Endor: spherical forest moon with seeded terrain colors, relief, cloud layer and atmospheric limb.
- Death Star: displaced spherical hull, recessed dish and equatorial trench, panel maps and instanced mechanical details.
- Star Destroyer: layered wedge hull, bridge, hangar, turrets, engine cluster and instanced plates.
- Composition: independent inspectable objects, local semantic anchors, deliberately compressed cinematic distances, free flight, and profile-specific size controls.

The same registered builders are discoverable in the Model Library and Builder Lab. The infinite backdrop is excluded from finite-object framing. No external runtime dependencies are introduced.
